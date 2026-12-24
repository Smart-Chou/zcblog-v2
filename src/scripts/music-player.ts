/**
 * Music page player (M2-8b) — the lazy-loaded half
 * ------------------------------------------------------------------
 * This module is **not above the fold**: the page script `import("./music-player")` only on the first "Preview" click,
 * So when opening `/music/` there is no player code, no `<audio>`, and no audio requests
 *
 * Three hard constraints (matching 14 §6 "zero requests when closed"):
 *  1. All DOM in the module is created only after click: in closed state `document.querySelector("audio")` = null
 * 2. `<audio>` only created when the entry **actually contains an http(s) source**; `preload="none"`, once the source arrives, `play()`
 *  — request triggered by user gesture, not by page load
 *  3. On close: `pause()` + remove `src` + `load()`, cut buffer and subsequent requests together, then remove from DOM
 *
 * Copy is not hard-coded in this module: language is decided by the page; module reads from mount point's `data-copy-*`
 * (close / playing / no preview source / load failed / external link copy). This keeps the player language-agnostic,
 * and avoids stuffing an i18n dictionary into the lazy chunk
 *
 * Page remains readable without JS: list, external links, descriptions are SSR; player is progressive enhancement
 */

export interface PlayerTrack {
    id: string;
    title: string;
    artist: string;
    /** http(s) preview source; empty string = this entry has no source; panel shows only description + external link */
    audio: string;
    /** External link (usually Douban entry); pass empty string if none */
    href: string;
}

interface PlayerCopy {
    close: string;
    now: string;
    noSource: string;
    error: string;
    external: string;
}

interface PlayerInstance {
    mount: HTMLElement;
    trigger: HTMLElement | null;
    body: HTMLElement;
    audio: HTMLAudioElement | null;
    audioWrap: HTMLElement | null;
    notice: HTMLParagraphElement;
    closeButton: HTMLButtonElement;
    close: () => void;
}

let instance: PlayerInstance | null = null;

/** Read copy from mount point's data-copy-*; fall back to English on missing fields, no throw */
function readCopy(mount: HTMLElement): PlayerCopy {
    const data = mount.dataset;
    return {
        close: data.copyClose || "Close player",
        now: data.copyNow || "Now playing",
        noSource: data.copyNoSource || "No preview source for this entry.",
        error: data.copyError || "The audio source failed to load.",
        external: data.copyExternal || "Open the release page",
    };
}

function buildBody(copy: PlayerCopy): {
    body: HTMLElement;
    title: HTMLElement;
    notice: HTMLParagraphElement;
    closeButton: HTMLButtonElement;
} {
    const body = document.createElement("div");
    body.className = "music-player__body";
    body.dataset.musicPlayerBody = "";
    body.tabIndex = -1;

    const head = document.createElement("div");
    head.className = "music-player__head";

    const label = document.createElement("span");
    label.className = "music-player__label";
    label.textContent = copy.now;

    const title = document.createElement("strong");
    title.className = "music-player__title";
    title.dataset.musicNowTitle = "";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "music-player__close";
    closeButton.dataset.musicPlayerClose = "";
    closeButton.textContent = copy.close;
    closeButton.setAttribute("aria-label", copy.close);

    head.append(label, title, closeButton);

    const notice = document.createElement("p");
    notice.className = "music-player__notice";
    notice.dataset.musicPlayerNotice = "";
    notice.hidden = true;

    body.append(head, notice);
    return { body, title, notice, closeButton };
}

function teardownAudio(target: PlayerInstance): void {
    if (!target.audio) return;
    try {
        target.audio.pause();
        // Revoke source then load(): pause alone may let browser finish queued range requests,
        // so closed state would not be "0 requests"
        target.audio.removeAttribute("src");
        target.audio.load();
    } catch {
        // load() may throw in some browsers when element is already detached from DOM; ignore
    }
    target.audioWrap?.remove();
    target.audio = null;
    target.audioWrap = null;
}

function create(mount: HTMLElement, copy: PlayerCopy): PlayerInstance {
    const { body, notice, closeButton } = buildBody(copy);

    const self: PlayerInstance = {
        mount,
        trigger: null,
        body,
        audio: null,
        audioWrap: null,
        notice,
        closeButton,
        close: () => closePlayer(self, copy),
    };

    closeButton.addEventListener("click", () => self.close());
    body.addEventListener("keydown", (event) => {
        if ((event as KeyboardEvent).key === "Escape") {
            event.preventDefault();
            self.close();
        }
    });

    mount.append(body);
    return self;
}

/** Attach "current entry" to panel: create <audio> only if source exists; no source → description + external link only */
function show(target: PlayerInstance, track: PlayerTrack, copy: PlayerCopy): void {
    const title = target.body.querySelector<HTMLElement>("[data-music-now-title]");
    if (title) title.textContent = track.artist ? `${track.title} · ${track.artist}` : track.title;

    target.mount.dataset.musicPlayerId = track.id;
    target.notice.hidden = true;
    target.notice.textContent = "";
    target.notice.removeAttribute("data-music-player-link");

    teardownAudio(target);

    if (!track.audio) {
        // No source: do not create <audio>, do not request; just explain why it cannot play and where to listen
        target.mount.dataset.musicPlayerState = "no-source";
        target.notice.hidden = false;
        target.notice.dataset.musicPlayerNotice = "no-source";
        target.notice.textContent = copy.noSource;
        if (track.href) {
            const link = document.createElement("a");
            link.className = "music-player__link";
            link.href = track.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = copy.external;
            target.notice.append(" ", link);
        }
        return;
    }

    const wrap = document.createElement("div");
    wrap.className = "music-player__audio";
    wrap.dataset.musicPlayerAudio = "";

    const audio = document.createElement("audio");
    audio.controls = true;
    // preload="metadata" + explicit load(): request triggered by "open entry" user action,
    // not by page load; with "none" play() rejected by autoplay policy would not even fetch metadata,
    // looks like the player never connected
    audio.preload = "metadata";
    audio.className = "music-player__element";
    audio.dataset.musicAudioElement = "";
    audio.setAttribute("aria-label", track.title);
    audio.addEventListener("error", () => {
        target.mount.dataset.musicPlayerState = "error";
        target.notice.hidden = false;
        target.notice.dataset.musicPlayerNotice = "error";
        target.notice.textContent = copy.error;
    });

    wrap.append(audio);
    target.body.append(wrap);
    target.audio = audio;
    target.audioWrap = wrap;

    target.mount.dataset.musicPlayerState = "open";
    audio.src = track.audio;
    audio.load();
    // Click is a gesture: here play() counts as "user requested playback"; page load never reaches this
    void audio.play().catch(() => {
        // Autoplay rejected by policy / source undecodable: state delegated to error event; panel does not pretend to play
        if (target.mount.dataset.musicPlayerState === "open") {
            target.mount.dataset.musicPlayerState = "error";
            target.notice.hidden = false;
            target.notice.dataset.musicPlayerNotice = "error";
            target.notice.textContent = copy.error;
        }
    });
}

function closePlayer(target: PlayerInstance, _copy: PlayerCopy): void {
    teardownAudio(target);
    target.body.remove();

    const { mount } = target;
    mount.dataset.musicPlayerState = "closed";
    delete mount.dataset.musicPlayerId;
    const idle = mount.querySelector<HTMLElement>("[data-music-player-idle]");
    if (idle) idle.hidden = false;

    if (target.trigger && target.trigger.isConnected) target.trigger.focus();
    if (instance === target) instance = null;
}

/**
 * Page script entry point: called when a "Preview" button is clicked
 *
 * Same mount point reuses same instance (change entry = change source, not rebuild panel); after page transition old mount point is detached
 * then discard directly — module does not re-run on swup transition; module-level singleton must self-check liveness
 */
export function openTrack(mount: HTMLElement, trigger: HTMLElement, track: PlayerTrack): void {
    if (typeof document === "undefined" || !mount.isConnected) return;

    const copy = readCopy(mount);
    if (!instance || instance.mount !== mount || !instance.mount.isConnected) {
        instance?.close();
        instance = create(mount, copy);
    }

    instance.trigger = trigger;
    const idle = mount.querySelector<HTMLElement>("[data-music-player-idle]");
    if (idle) idle.hidden = true;

    show(instance, track, copy);
    instance.closeButton.focus();
}
