/**
 * SitePlayer (M8-4 site-level floating player) · Runtime
 *
 * Contract see `docs/governance/26-m8-4-player-spec.md`. Only one difference from the spec, and it is data-driven:
 * **Both sources are live streams** (`live: true`, no duration, not seekable), therefore
 *  - No progress bar rendered (spec §4.3 progress bar contract does not hold for infinite streams; painting a bar stuck at 0 is a false state);
 *  - `ended` sub-state (S3b) never occurs, but handling code is retained; switching to an on-demand source activates it.
 *
 * Three hard requirements (each has a corresponding post-mortem):
 *  1. **Singleton lives on DOM / window**, not just module scope — swup `reloadScripts: true`
 *  re-runs the module on every page transition, resetting module-level `let instance` (spec §1.2).
 *  2. **Node sits outside `main`**, created by this script; persists across page transitions, playback continues uninterrupted.
 *  3. **Close = stop + revoke stream + unload** (clear `src`, `load()`, remove node), not CSS hide.
 */
import { radioStations, radioDefaultStation } from "~/config/radio";
import { radioArmedKey as ARMED_KEY, radioPersistMode } from "~/config/radio-flags";

const STATION_KEY = "dogeared-radio-station";
const VOLUME_KEY = "dogeared-radio-volume";

type State = "idle" | "expanded" | "error";

interface Station {
    id: string;
    name: string;
    detail: string;
    url: string;
    home: string;
    live: boolean;
}

/**
 * UI copy (M8-4 follow-up / DESIGN §5.7.1 prohibits clause 11 G1).
 *
 * Source of truth written by server per-page locale into `<script type="application/json" id="site-player-copy">`
 * (`BaseHead/SitePlayerCopy.astro` + `utils/player-copy.ts`). Here we **keep only one zh copy
 * Fallback** — scripts must still work when markup is missing (old artifacts, stripped by CSP/sanitization, unit test environments).
 * Why not import dictionary: this module is a lazy-loaded chunk; 10 dictionaries would blow the §7 4KB gz budget.
 */
interface Copy {
    player: string;
    play: string;
    pause: string;
    seek: string;
    volume: string;
    mute: string;
    unmute: string;
    close: string;
    collapse: string;
    expand: string;
    error: string;
    playing: string;
    paused: string;
    ended: string;
}

const FALLBACK_COPY: Copy = {
    player: "Radio player",
    play: "Play",
    pause: "Pause",
    seek: "Seek",
    volume: "Volume",
    mute: "Mute",
    unmute: "Unmute",
    close: "Close player",
    collapse: "Collapse player",
    expand: "Expand player",
    error: "The radio is unavailable right now",
    playing: "Playing",
    paused: "Paused",
    ended: "Playback ended",
};

interface Player {
    root: HTMLElement;
    liveBadge: HTMLElement;
    audio: HTMLAudioElement;
    live: HTMLElement;
    playButton: HTMLButtonElement;
    toggleButton: HTMLButtonElement;
    muteButton: HTMLButtonElement;
    closeButton: HTMLButtonElement;
    volumeWrap: HTMLElement;
    volumeLabel: HTMLElement;
    volumeInput: HTMLInputElement | null;
    titleEl: HTMLElement;
    artistEl: HTMLElement;
    station: Station;
    state: State;
    playing: boolean;
    volumeWritable: boolean;
    copy: Copy;
    /** Marker original text: compare with new page after transition; re-apply copy only when language actually changed (avoid pointless DOM writes) */
    copyRaw: string;
    onDocPlay: (event: Event) => void;
    onDocKeydown: (event: KeyboardEvent) => void;
    onRadioOpen: () => void;
    onRadioStation: (event: Event) => void;
    heightObserver: ResizeObserver | null;
}

interface PlayerWindow extends Window {
    __sitePlayer?: Player;
    __sitePlayerDebug?: { listeners: number; observers: number };
}

const w = window as PlayerWindow;

// `??=`: when swup re-runs this module, the same object is reused so the counter isn't reset to 0 causing false-green assertions.
const debug = (w.__sitePlayerDebug ??= { listeners: 0, observers: 0 });

const stationById = (id: string | null): Station | null => {
    const byId = id ? radioStations.find((station) => station.id === id) : undefined;
    if (byId) return byId;
    const byDefault = radioDefaultStation
        ? radioStations.find((station) => station.id === radioDefaultStation)
        : undefined;
    // No non-null assertions, no `as Station`: empty list should yield null, caller decides not to mount.
    return byDefault ?? radioStations[0] ?? null;
};

function read(storageKey: string): string | null {
    try {
        return localStorage.getItem(storageKey);
    } catch {
        return null;
    }
}

/**
 * Read server-rendered copy block on page (`BaseHead/SitePlayerCopy.astro`, placed inside `<head>`,
 * so swup page transition replaces it via HeadPlugin → language follows the page).
 *
 * Contract: missing block / bad JSON / missing key / empty string → per-key fallback to `FALLBACK_COPY`, never throw.
 * Per-key rather than whole-block replacement allows partially translated languages to work (missing keys fall back to the default,
 * same semantics as site-wide `t()` fallback chain). `raw` reserved for post-transition "did language actually change?" check.
 */
function readCopy(): { copy: Copy; raw: string } {
    const raw = document.getElementById("site-player-copy")?.textContent?.trim() ?? "";
    if (!raw) return { copy: FALLBACK_COPY, raw };
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return { copy: FALLBACK_COPY, raw };
    }
    if (!parsed || typeof parsed !== "object") return { copy: FALLBACK_COPY, raw };
    const source = parsed as Record<string, unknown>;
    const copy = { ...FALLBACK_COPY };
    for (const key of Object.keys(FALLBACK_COPY) as Array<keyof Copy>) {
        const value = source[key];
        if (typeof value === "string" && value.trim()) copy[key] = value;
    }
    return { copy, raw };
}

function write(storageKey: string, value: string | null): void {
    try {
        if (value === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, value);
    } catch {
        /* Private mode: playback works normally, just no persistence */
    }
}

/** Volume is read-only on iOS — use feature detection, not UA sniffing (spec §2.3). */
function volumeIsWritable(audio: HTMLAudioElement): boolean {
    try {
        const probe = audio.volume;
        audio.volume = 0.5;
        const readBack = audio.volume;
        audio.volume = probe;
        return Math.abs(readBack - 0.5) < 0.01;
    } catch {
        return false;
    }
}

/**
 * Inline icons. Return real DOM nodes instead of HTML strings — so call sites only use
 * `replaceChildren()`; `innerHTML` never appears anywhere in the file.
 */
function icon(path: string, size = 18): SVGSVGElement {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
    shape.setAttribute("d", path);
    // Outlined icons (close/volume) use stroke; filled icons (play/pause) use fill
    if (path.includes("M6.4") || path.includes("M4 9.5") || path.includes("M15.5")) {
        shape.setAttribute("fill", "none");
        shape.setAttribute("stroke", "currentColor");
        shape.setAttribute("stroke-width", "2");
        shape.setAttribute("stroke-linecap", "round");
    } else {
        shape.setAttribute("fill", "currentColor");
    }
    svg.append(shape);
    return svg;
}

const ICONS = {
    play: "M8 5.5v13l10-6.5-10-6.5Z",
    pause: "M8 5.5h3v13H8zM13 5.5h3v13h-3z",
    close: "M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6",
    volume: "M4 9.5h3L11 6v12L7 14.5H4zM15 9a4 4 0 0 1 0 6M17.8 6.2a8 8 0 0 1 0 11.6",
    mute: "M4 9.5h3L11 6v12L7 14.5H4zM15.5 9.5l5 5M20.5 9.5l-5 5",
} as const;

function build(
    station: Station,
    volumeWritable: boolean,
    loaded: { copy: Copy; raw: string },
): Player {
    const { copy } = loaded;
    const root = document.createElement("aside");
    root.className = "site-player";
    root.dataset.state = "idle";
    root.dataset.playing = "false";
    root.setAttribute("aria-label", copy.player);

    const audio = document.createElement("audio");
    audio.preload = "none";
    audio.hidden = true;

    const row = document.createElement("div");
    row.className = "site-player__row";

    const playButton = document.createElement("button");
    playButton.type = "button";
    playButton.className = "site-player__play";
    playButton.dataset.playerPlay = "";
    // Must have an accessible name on initial render: `setPlaying` was previously an svg-only button; axe flags a button-name violation
    playButton.setAttribute("aria-label", `${copy.play}: ${station.name}`);
    playButton.replaceChildren(icon(ICONS.play));

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "site-player__toggle";
    toggleButton.dataset.playerToggle = "";
    toggleButton.setAttribute("aria-expanded", "false");
    toggleButton.setAttribute("aria-controls", "site-player-extras");
    // `title` must be present on initial render: `syncToggleLabel` is only written on state changes; if the first frame is empty,
    // "the collapse button's hint text" does not exist at all before expansion (M8-4's later i18n assertion catches exactly this).
    toggleButton.title = copy.expand;

    const headline = document.createElement("span");
    headline.className = "site-player__headline";

    const titleEl = document.createElement("span");
    titleEl.className = "site-player__title";
    titleEl.dataset.playerTitle = "";

    const artistEl = document.createElement("span");
    artistEl.className = "site-player__artist";
    artistEl.dataset.playerArtist = "";

    // Live indicator: **a radio station property** (24/7 live stream), not player state,
    // So it only shows/hides with station switching, not with pause (paused LIVE!= off-air).
    // Place inline in the title row to avoid competing with three controls for the 280px card width (otherwise the title gets needlessly truncated).
    const liveBadge = document.createElement("span");
    liveBadge.className = "site-player__badge";
    liveBadge.dataset.playerBadge = "";
    liveBadge.textContent = "LIVE";

    headline.append(titleEl, liveBadge);
    toggleButton.append(headline, artistEl);

    const muteButton = document.createElement("button");
    muteButton.type = "button";
    muteButton.className = "site-player__icon-btn";
    muteButton.dataset.playerMute = "";
    muteButton.setAttribute("aria-pressed", "false");
    muteButton.replaceChildren(icon(ICONS.volume, 16));

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "site-player__icon-btn";
    closeButton.dataset.playerClose = "";
    closeButton.setAttribute("aria-label", copy.close);
    closeButton.replaceChildren(icon(ICONS.close, 16));

    row.append(playButton, toggleButton, muteButton, closeButton);

    const extras = document.createElement("div");
    extras.className = "site-player__extras";
    extras.id = "site-player-extras";
    extras.dataset.playerExtras = "";
    extras.hidden = true;

    const volumeWrap = document.createElement("label");
    volumeWrap.className = "site-player__volume";
    volumeWrap.hidden = !volumeWritable;

    const volumeLabel = document.createElement("span");
    volumeLabel.textContent = copy.volume;

    const volumeInput = document.createElement("input");
    volumeInput.type = "range";
    volumeInput.min = "0";
    volumeInput.max = "100";
    volumeInput.value = "72";
    volumeInput.dataset.playerVolume = "";
    volumeInput.setAttribute("aria-label", copy.volume);

    volumeWrap.append(volumeLabel, volumeInput);
    extras.append(volumeWrap);

    const live = document.createElement("p");
    live.className = "site-player__live sr-only";
    live.dataset.playerLive = "";
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    // Do not use hidden: it equals display:none, removes the node from the accessibility tree, and aria-live will not receive it.
    // Update; use existing.sr-only for visual hiding so the node remains in the accessibility tree.

    root.append(audio, row, extras, live);

    return {
        root,
        audio,
        live,
        playButton,
        toggleButton,
        muteButton,
        closeButton,
        volumeWrap,
        volumeLabel,
        volumeInput: volumeWritable ? volumeInput : null,
        titleEl,
        artistEl,
        liveBadge,
        station,
        state: "idle",
        playing: false,
        volumeWritable,
        copy,
        copyRaw: loaded.raw,
        onDocPlay: () => {},
        onDocKeydown: () => {},
        onRadioOpen: () => {},
        onRadioStation: () => {},
        heightObserver: null,
    };
}

/** ResizeObserver writes the real height to avoid hard-coding calculated values like 132 / 100 into the avoidance rules. */
function trackHeight(player: Player): ResizeObserver {
    const apply = () => {
        document.body.style.setProperty(
            "--site-player-block-size",
            `${Math.round(player.root.getBoundingClientRect().height)}px`,
        );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(player.root);
    debug.observers += 1;
    return observer;
}

/**
 * The collapse button's accessible name comes from visible text (station name + subtitle).
 * Extra state only goes into `title`. This satisfies axe's `label-content-name-mismatch`:
 * The name must contain visible text, otherwise screen readers and visuals describe different things.
 */
function syncToggleLabel(player: Player): void {
    const expanded = player.state === "expanded";
    player.toggleButton.title = expanded ? player.copy.collapse : player.copy.expand;
}

/**
 * Paste the entire copy onto the already existing node (used when changing page or locale).
 *
 * Only write "static copy" and two state-derived names; current state (idle/expanded/error, whether playing,
 * whether muted) is read from `player`, so re-pasting won't miswrite the "Paused" name as "Playing".
 */
function applyCopy(player: Player, loaded: { copy: Copy; raw: string }): void {
    player.copy = loaded.copy;
    player.copyRaw = loaded.raw;
    const { copy } = player;

    player.root.setAttribute("aria-label", copy.player);
    player.playButton.setAttribute(
        "aria-label",
        `${player.playing ? copy.pause : copy.play}: ${player.station.name}`,
    );
    player.closeButton.setAttribute("aria-label", copy.close);
    player.muteButton.setAttribute("aria-label", copy.mute);
    player.muteButton.title = player.audio.muted ? copy.unmute : copy.mute;
    player.volumeLabel.textContent = copy.volume;
    player.volumeInput?.setAttribute("aria-label", copy.volume);
    syncToggleLabel(player);
    // The error state's visible title is copy (not the station name), and must change with the language
    if (player.state === "error") player.titleEl.textContent = copy.error;
}

function mount(): void {
    if (w.__sitePlayer) return;
    // Empty dataset = site-wide no player rendering (valid state, see `~/config/radio` file header).
    // Must return here **before creating any nodes**: S0's "0 bytes / 0 nodes" is guaranteed by code,
    // Not backed by a "data is always non-empty" guarantee (D-0172).
    if (radioStations.length === 0) return;

    const station = stationById(read(STATION_KEY));
    if (!station) return;

    const probeAudio = document.createElement("audio");
    const volumeWritable = volumeIsWritable(probeAudio);

    const player = build(station, volumeWritable, readCopy());
    w.__sitePlayer = player;

    // Mounted outside #app (outside main); swup page swaps leave it untouched.
    const app = document.getElementById("app");
    if (app?.parentElement) app.parentElement.append(player.root);
    else document.body.append(player.root);

    bind(player);
    player.heightObserver = trackHeight(player);
    render(player);
}

function announce(player: Player, text: string): void {
    // R3/R4: announce state transitions only; do not rewrite identical text (repeated play events cause duplicate announcements).
    if (player.live.textContent === text) return;
    player.live.textContent = text;
}

function setState(player: Player, state: State): void {
    player.state = state;
    player.root.dataset.state = state;
    const expanded = state === "expanded";
    player.toggleButton.setAttribute("aria-expanded", String(expanded));
    const extras = player.root.querySelector<HTMLElement>("[data-player-extras]");
    if (extras) extras.hidden = !expanded;
    // Collapsed state does not render the volume slider (spec §2.3: "do not render").
    if (player.volumeWrap) player.volumeWrap.hidden = !expanded || !player.volumeWritable;
    syncToggleLabel(player);
}

function render(player: Player): void {
    const { station } = player;
    player.titleEl.textContent = station.name;
    player.artistEl.textContent = station.detail;
    player.liveBadge.hidden = !station.live;
    player.audio.src = station.url;
}

function setPlaying(player: Player, playing: boolean): void {
    player.playing = playing;
    player.root.dataset.playing = String(playing);
    // §4.2: Name flip, no aria-pressed
    player.playButton.removeAttribute("aria-pressed");
    player.playButton.setAttribute(
        "aria-label",
        `${playing ? player.copy.pause : player.copy.play}: ${player.station.name}`,
    );
    player.playButton.replaceChildren(icon(playing ? ICONS.pause : ICONS.play));
    if (playing) setState(player, "expanded");
}

function setBusy(player: Player, busy: boolean): void {
    if (busy) player.playButton.setAttribute("aria-busy", "true");
    else player.playButton.removeAttribute("aria-busy");
}

function setError(player: Player): void {
    setBusy(player, false);
    setPlaying(player, false);
    setState(player, "error");
    player.titleEl.textContent = player.copy.error;
    player.artistEl.textContent = player.station.name;
    player.toggleButton.setAttribute("aria-expanded", "false");
    player.muteButton.hidden = true;
    announce(player, `${player.copy.error}: ${player.station.name}`);
}

function arm(): void {
    if (radioPersistMode === "always") return;
    write(ARMED_KEY, "1");
}

function dispose(player: Player): void {
    player.audio.pause();
    player.audio.removeAttribute("src");
    player.audio.load();
    document.removeEventListener("play", player.onDocPlay, true);
    debug.listeners -= 1;
    document.removeEventListener("keydown", player.onDocKeydown);
    debug.listeners -= 1;
    window.removeEventListener("radio-open", player.onRadioOpen);
    debug.listeners -= 1;
    window.removeEventListener("radio-station", player.onRadioStation);
    debug.listeners -= 1;
    player.heightObserver?.disconnect();
    if (player.heightObserver) debug.observers -= 1;
    player.heightObserver = null;
    player.root.remove();
    document.body.style.removeProperty("--site-player-block-size");
    write(ARMED_KEY, null);
    w.__sitePlayer = undefined;
}

function bind(player: Player): void {
    const { audio } = player;

    const rawVolume = read(VOLUME_KEY);
    if (player.volumeWritable && rawVolume !== null) {
        const stored = Number(rawVolume);
        if (Number.isFinite(stored) && stored >= 0 && stored <= 1) {
            audio.volume = stored;
            if (player.volumeInput) player.volumeInput.value = String(Math.round(stored * 100));
        }
    }

    player.playButton.addEventListener("click", () => {
        if (player.state === "error") {
            // Retry: reassigning src runs load again
            player.muteButton.hidden = false;
            render(player);
            setState(player, "idle");
        }
        if (player.playing) {
            audio.pause();
            return;
        }
        arm();
        setBusy(player, true);
        void audio.play().catch(() => setError(player));
    });

    player.toggleButton.addEventListener("click", () => {
        if (player.state === "error") return;
        setState(player, player.state === "expanded" ? "idle" : "expanded");
    });

    player.muteButton.addEventListener("click", () => {
        const muted = !audio.muted;
        audio.muted = muted;
        // spec §4.2 A4: Mute key is a true toggle – label remains constant, aria-pressed toggles.
        // Renaming (Mute → Unmute) changes both screen-reader "Name" and "Pressed State",
        // and also violates A4's "same aria-label" criterion.
        player.muteButton.setAttribute("aria-pressed", String(muted));
        player.muteButton.title = muted ? player.copy.unmute : player.copy.mute;
        player.muteButton.replaceChildren(icon(muted ? ICONS.mute : ICONS.volume, 16));
    });
    player.muteButton.setAttribute("aria-label", player.copy.mute);

    player.closeButton.addEventListener("click", () => dispose(player));

    player.volumeInput?.addEventListener("input", () => {
        const value = Number(player.volumeInput?.value ?? "72") / 100;
        audio.volume = value;
        write(VOLUME_KEY, String(value));
    });

    audio.addEventListener("playing", () => {
        setBusy(player, false);
        setPlaying(player, true);
        announce(player, `${player.copy.playing}: ${player.station.name}`);
    });
    audio.addEventListener("waiting", () => setBusy(player, true));
    audio.addEventListener("pause", () => {
        setBusy(player, false);
        if (!audio.ended) setPlaying(player, false);
    });
    audio.addEventListener("ended", () => {
        setBusy(player, false);
        setPlaying(player, false);
        announce(player, player.copy.ended);
    });
    audio.addEventListener("error", () => setError(player));

    // Only one audio source site-wide (spec §6.2 item 12: must not play at the same time as the in-page player on /music/).
    // The in-page player (`music-player.ts`) is outside this component's control, so listen here for **any** other
    // Media element play event (capture, received across shadow/subtree); stops itself first.
    player.onDocPlay = (event) => {
        const target = event.target;
        if (!(target instanceof HTMLMediaElement)) return;
        if (target === audio) return;
        if (!player.playing) return;
        audio.pause();
        announce(player, player.copy.paused);
    };
    document.addEventListener("play", player.onDocPlay, true);
    debug.listeners += 1;

    player.onDocKeydown = (event) => {
        if (event.key !== "Escape") return;
        if (player.state !== "expanded") return;
        setState(player, "idle");
        player.toggleButton.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", player.onDocKeydown);
    debug.listeners += 1;

    // `/radio/` explicit invocation and station selection (page and player decoupled, communicating via events)
    player.onRadioOpen = () => {
        setState(player, "expanded");
        if (player.playing) return;
        arm();
        setBusy(player, true);
        void audio.play().catch(() => setError(player));
    };
    window.addEventListener("radio-open", player.onRadioOpen);
    debug.listeners += 1;

    player.onRadioStation = (event) => {
        const id = (event as CustomEvent<string>).detail;
        const next = radioStations.find((entry) => entry.id === id);
        if (!next || next.id === player.station.id) return;
        const wasPlaying = player.playing;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        player.station = next;
        player.muteButton.hidden = false;
        setState(player, "idle");
        render(player);
        setPlaying(player, false);
        write(STATION_KEY, next.id);
        if (!wasPlaying) return;
        arm();
        setBusy(player, true);
        void audio.play().catch(() => setError(player));
    };
    window.addEventListener("radio-station", player.onRadioStation);
    debug.listeners += 1;
}

/** Equivalent to armIfNeeded() in SitePlayerGate.astro:19-28. Both places must be updated together. */
function shouldMount(): boolean {
    if (radioPersistMode === "always") return true;
    if (read(ARMED_KEY) === "1") return true;
    // `/radio/` page includes a built-in activation button: This page must be mounted, otherwise the button will have no effect
    return Boolean(document.querySelector("[data-radio-open]"));
}

/** Site-level singleton: when swup re-runs the script, reuse the existing DOM node if one is already present. */
function boot(): void {
    if (w.__sitePlayer) {
        const player = w.__sitePlayer;
        // Why not in the component (`main`):
        // The only exception is **copy**: on cross-language page switches (/radio/ → /en/radio/), the page-provided
        // `site-player-copy` changes, so the player must switch language to match; otherwise the screen reader speaks Chinese on an English page.
        // Compare the literal markup, not `locale`: the language list is server-side; the script shouldn't pull another copy into the chunk.
        const loaded = readCopy();
        if (loaded.raw !== player.copyRaw) applyCopy(player, loaded);
        document.body.style.setProperty(
            "--site-player-block-size",
            `${Math.round(player.root.getBoundingClientRect().height)}px`,
        );
        return;
    }
    if (document.querySelector(".site-player")) return;
    if (!shouldMount()) return;
    mount();
}

boot();
document.addEventListener("astro:page-load", boot);

export {};
