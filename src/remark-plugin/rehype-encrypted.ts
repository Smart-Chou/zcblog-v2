/**
 * rehype-encrypted — convert marked encrypted containers to EncryptedContent HTML
 *
 * Must be used with remark-encrypted.
 * remark-encrypted converts:::encrypted{password="xxx" hint="yyy"} to
 * <div class="encrypted-container-wrapper" data-password="...">, this plugin at rehype
 * stage encrypts after rendering its children to HTML.
 *
 * M7-5b (visual / a11y wrap-up): unlock entry changed from "inline form card in body" to
 * "gate card + native `<dialog>`" —
 *
 *  · Semantics: `<dialog>` provides role=dialog / top-layer modal / Esc close / focus return;
 *  here additionally hard-code `role="dialog" aria-modal="true"` and `aria-labelledby`,
 *  and add Tab loop trap (some browsers don't auto-loop in modal state);
 *  · Closed state 0 requests: script inlined in HTML, no extra chunk / fetch before unlock;
 *  · Focus: user opens → input; failure → error toast (role=alert) and stay in input;
 *  manual unlock success → close dialog, focus decrypted content block (tabindex="-1");
 *  cache auto-unlock → no focus move; Esc/close key → return to trigger button;
 *  · Styles from `src/styles/pages/encrypted.css` (read at build and inlined once with first encrypted block,
 *  so content pages need no `MarkdownLayout` change and don't depend on global stylesheet inclusion);
 *  · **Algorithm and key format untouched**: PBKDF2-SHA256 / AES-GCM / 100k iterations / same blob layout.
 *
 * Test uses `buildEncryptedFixture()` to get same markers + CSS + script, no real password.
 */
import { readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { toHtml } from "hast-util-to-html";
import { encryptContent, VERSION_V2 } from "../utils/encrypt";
import { visit } from "unist-util-visit";

/**
 * rehype stage cannot access post frontmatter.lang, so zh/en plugin copy inlined into
 * each encrypted block script, browser selects by `<html lang>`; other template languages fall back to existing
 * `contentLocaleOf()` semantics to Chinese.
 */
type PluginMessages = {
    encrypted: Record<string, string>;
    taskListFallback: string;
};

function readPluginMessages(locale: "zh" | "en"): PluginMessages {
    const file = join(process.cwd(), "src/data/i18n", `${locale}.json`);
    return JSON.parse(readFileSync(file, "utf8")).plugin as PluginMessages;
}

const PLUGIN_COPY = { zh: readPluginMessages("zh"), en: readPluginMessages("en") } as const;
const PLUGIN_COPY_JSON = JSON.stringify(PLUGIN_COPY).replace(/</g, "\\u003c");
const DEFAULT_COPY = PLUGIN_COPY.zh.encrypted;

function formatHint(template: string, hint: string): string {
    return template.replace("{hint}", hint);
}

function childrenToHtml(nodes: any) {
    return toHtml({ type: "root", children: nodes || [] });
}

/**
 * Unlock dialog styles (read at build; missing file must not silently become unstyled).
 * Use cwd instead of `import.meta.url`: astro.config gets bundled by Vite into temp file,
 * then `import.meta.url` points to temp dir, relative paths break.
 */
const ENCRYPTED_CSS = readFileSync(
    join(process.cwd(), "src/styles/pages/encrypted.css"),
    "utf8",
).trim();

const CLOSE_ICON =
    '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5 5 15M5 5l10 10"></path></svg>';

export type RehypeEncryptedOptions = {
    /** Content root, used to fold CI absolute paths into publishable relative identifiers. */
    contentRoot?: string;
};

const DEFAULT_CONTENT_ROOT = process.env.CONTENT_ARTICLE_BASE || "src/content/article";

/**
 * Post-level AAD identifier: path relative to content root (no extension, forward slashes).
 *
 * Cannot use `file.path` raw: that's CI absolute path, writing into public HTML would leak username,
 * Build output changes on a different machine, and the AAD changes with it. Also cannot use any password derivative: the `sha256(password)` of
 * A prefix makes offline dictionary attacks zero-cost; with the same value sitewide, ciphertext can be moved between posts.
 */
export function articleIdentifier(filePath: string, contentRoot = DEFAULT_CONTENT_ROOT): string {
    const cwd = process.cwd();
    const root = resolve(cwd, contentRoot);
    const absolute = isAbsolute(filePath) ? filePath : resolve(cwd, filePath);
    const posix = (value: string) =>
        value
            .split(/[\\/]/)
            .join("/")
            .replace(/\.(md|mdx)$/i, "");
    const within = (base: string) => {
        const rel = relative(base, absolute);
        return rel.startsWith("..") || isAbsolute(rel) ? "" : posix(rel);
    };

    /* Outside the content root (e.g., src/content/pages/*.md), fall back to a repo-root-relative path; outside the repo, still use the filename,
       No branch will carry absolute paths from the build machine into artifacts. */
    return within(root) || within(cwd) || posix(basename(absolute));
}

export function rehypeEncrypted(options: RehypeEncryptedOptions = {}) {
    const contentRoot = options.contentRoot || DEFAULT_CONTENT_ROOT;

    return (tree: any, file: any) => {
        let styleInjected = false;

        visit(tree, "element", (node, index, parent) => {
            if (!parent || index === undefined) return;

            /* At the remark stage, h() writes `class` (string) rather than `className` (array),
               Both places must recognize it, otherwise encryption silently fails and plaintext goes into the artifact alongside the password. */
            const cls = node.properties?.className ?? node.properties?.class;
            const classList = Array.isArray(cls)
                ? cls
                : typeof cls === "string"
                  ? cls.split(/\s+/).filter(Boolean)
                  : [];
            if (!classList.includes("encrypted-container-wrapper")) return;

            /*
             * hastscript converts data-* attributes to camelCase (dataPassword), while writing directly to
             * properties preserves hyphens (data-password). Both must be read,
             * otherwise the password is always empty — encryption is skipped and plaintext goes into the artifact with the password.
             */
            const props = node.properties || {};
            const password = String(props["data-password"] ?? props.dataPassword ?? "");
            const hint = String(props["data-hint"] ?? props.dataHint ?? "");

            /*
             * Build must fail when no password is provided. Old behavior was `return` — silently skip encryption,
             * plaintext body goes into the artifact unchanged, while the author thinks it is encrypted. This is far more dangerous than an error.
             */
            if (!password) {
                throw new Error(
                    "[rehype-encrypted] Encrypted block found but password unknown:" +
                        'Specify in:::encrypted{password="..."} or set ENCRYPTION_PASSWORD env var',
                );
            }

            const innerHtml = childrenToHtml(node.children || []);

            /*
             * AAD must be a post-level identifier: a site-wide constant (old version used password hash prefix) allows ciphertext to be moved between posts,
             * and prints the `sha256(password)` prefix into public HTML, making offline dictionary attacks zero-cost.
             * When the source file path cannot be obtained, the identifier cannot be determined; the build must fail and must not fall back to a site-wide constant.
             */
            const slug = file?.path ? articleIdentifier(file.path, contentRoot) : "";
            if (!slug) {
                throw new Error(
                    "[rehype-encrypted] Cannot determine post for encrypted block: vfile.path unavailable at rehype stage," +
                        "cannot generate post-level AAD",
                );
            }

            const encryptedData = encryptContent(innerHtml, password, slug);

            const uid = "ec-" + Math.random().toString(36).slice(2, 8);

            parent.children[index] = buildEncryptedBlock(encryptedData, slug, hint, uid);

            // Styles are inlined once per first encrypted block on the page (per-tree marker: multi-page builds cannot inject only on the first page)
            if (!styleInjected) {
                styleInjected = true;
                (tree.children as any[]).unshift({
                    type: "element",
                    tagName: "style",
                    properties: { "data-encrypted-styles": "" },
                    children: [{ type: "text", value: ENCRYPTED_CSS }],
                });
            }
        });
    };
}

/** One encrypted block = gate card + unlock dialog + decryption target + inline script */
function buildEncryptedBlock(encryptedData: string, slug: string, hint: string, uid: string) {
    return {
        type: "element",
        tagName: "div",
        properties: {
            id: `encrypted-container-${uid}`,
            className: ["enc-block"],
            "data-encrypted": encryptedData,
            "data-slug": slug,
            "data-version": VERSION_V2,
        },
        children: [buildGate(hint, uid), buildDialog(hint, uid), buildOutput(uid), scriptNode(uid)],
    };
}

function buildGate(hint: string, uid: string) {
    const children: any[] = [
        i18nEl("p", ["enc-gate__badge"], "badge", DEFAULT_COPY.badge),
        i18nEl("h2", ["enc-gate__title"], "title", DEFAULT_COPY.title),
        i18nEl("p", ["enc-gate__desc"], "desc", DEFAULT_COPY.desc),
    ];

    if (hint) children.push(i18nHintEl("gate", hint));

    children.push({
        type: "element",
        tagName: "button",
        properties: {
            id: `encrypted-open-${uid}`,
            type: "button",
            className: ["enc-gate__open"],
            "aria-haspopup": "dialog",
            "aria-controls": `encrypted-dialog-${uid}`,
            "data-enc-i18n": "open",
        },
        children: [txt(DEFAULT_COPY.open)],
    });

    return {
        type: "element",
        tagName: "div",
        properties: { id: `encrypted-gate-${uid}`, className: ["enc-gate"] },
        children,
    };
}

function buildDialog(hint: string, uid: string) {
    const descId = `encrypted-dialog-desc-${uid}`;
    const titleId = `encrypted-dialog-title-${uid}`;
    const errorId = `password-error-${uid}`;

    const inner: any[] = [
        i18nEl("h2", ["enc-dialog__title"], "dialogTitle", DEFAULT_COPY.dialogTitle, titleId),
        {
            type: "element",
            tagName: "button",
            properties: {
                id: `encrypted-close-${uid}`,
                type: "button",
                className: ["enc-dialog__close"],
                "data-encrypted-close": "",
            },
            children: [
                { type: "raw", value: CLOSE_ICON },
                // Accessible name comes from this visually hidden text: "Close"; no aria-label, to avoid
                // axe label-content-name-mismatch (icon aria-hidden leaves no readable text)
                i18nEl("span", ["enc-dialog__close-text"], "close", DEFAULT_COPY.close),
            ],
        },
        i18nEl("p", ["enc-dialog__desc"], "dialogDesc", DEFAULT_COPY.dialogDesc, descId),
        hint ? i18nHintEl("dialog", hint) : null,
        {
            type: "element",
            tagName: "form",
            properties: {
                id: `password-form-${uid}`,
                className: ["enc-dialog__form"],
                novalidate: true,
            },
            children: [
                {
                    type: "element",
                    tagName: "label",
                    properties: {
                        for: `password-input-${uid}`,
                        className: ["enc-dialog__label"],
                        "data-enc-i18n": "passwordLabel",
                    },
                    children: [txt(DEFAULT_COPY.passwordLabel)],
                },
                {
                    type: "element",
                    tagName: "input",
                    properties: {
                        id: `password-input-${uid}`,
                        type: "password",
                        name: "password",
                        placeholder: DEFAULT_COPY.passwordPlaceholder,
                        autocomplete: "current-password",
                        autocapitalize: "off",
                        spellcheck: false,
                        required: true,
                        className: ["enc-dialog__input"],
                        "data-enc-i18n-placeholder": "passwordPlaceholder",
                    },
                    children: [],
                },
                {
                    type: "element",
                    tagName: "p",
                    properties: {
                        id: errorId,
                        className: ["enc-dialog__error"],
                        role: "alert",
                        hidden: "",
                    },
                    children: [],
                },
                {
                    type: "element",
                    tagName: "button",
                    properties: {
                        type: "submit",
                        className: ["enc-dialog__submit"],
                        "data-enc-i18n": "unlock",
                    },
                    children: [txt(DEFAULT_COPY.unlock)],
                },
            ],
        },
    ].filter(Boolean);

    return {
        type: "element",
        tagName: "dialog",
        properties: {
            id: `encrypted-dialog-${uid}`,
            className: ["enc-dialog"],
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": titleId,
            "aria-describedby": descId,
        },
        children: [
            {
                type: "element",
                tagName: "div",
                properties: { className: ["enc-dialog__panel"] },
                children: inner,
            },
        ],
    };
}

function buildOutput(uid: string) {
    return {
        type: "element",
        tagName: "div",
        properties: {
            id: `decrypted-content-${uid}`,
            className: ["enc-content"],
            tabindex: "-1",
            hidden: "",
        },
        children: [],
    };
}

function scriptNode(uid: string) {
    return { type: "raw", value: `<script>${buildScript(uid)}</script>` };
}

/**
 * Unlock UI state machine (inline classic script — content pages need no extra chunk, hence no "close-state request").
 * Decryption: PBKDF2-SHA256 → AES-GCM, blob = salt(16)|iv(12)|tag(16)|ct.
 * Parameters dispatched by data-version (since 2026-11-16):
 *  v2 → 310k iterations + slug as AAD (new content)
 *  v1 → 100k iterations, no AAD (legacy content, kept only for compatibility)
 */
function buildScript(uid: string): string {
    return `(function(){
var id="${uid}";
var c=document.getElementById("encrypted-container-"+id);if(!c)return;
var pack=(document.documentElement.lang||"").toLowerCase().indexOf("en")===0?${PLUGIN_COPY_JSON}.en:${PLUGIN_COPY_JSON}.zh;
var copy=pack.encrypted;
var tx=c.querySelectorAll("[data-enc-i18n]");
for(var n=0;n<tx.length;n++){var key=tx[n].getAttribute("data-enc-i18n"),val=copy[key];if(typeof val!=="string")continue;if(key==="hint"){var hv=tx[n].getAttribute("data-enc-hint")||"";val=val.split("{hint}").join(hv)}tx[n].textContent=val}
var ps=c.querySelectorAll("[data-enc-i18n-placeholder]");
for(var p=0;p<ps.length;p++){var pk=ps[p].getAttribute("data-enc-i18n-placeholder"),pv=copy[pk];if(typeof pv==="string")ps[p].setAttribute("placeholder",pv)}
var d=c.getAttribute("data-encrypted"),s=c.getAttribute("data-slug");
var ver=c.getAttribute("data-version")||"2";
var gate=document.getElementById("encrypted-gate-"+id);
var dlg=document.getElementById("encrypted-dialog-"+id);
var openBtn=document.getElementById("encrypted-open-"+id);
var closeBtn=document.getElementById("encrypted-close-"+id);
var f=document.getElementById("password-form-"+id);
var i=document.getElementById("password-input-"+id);
var e=document.getElementById("password-error-"+id);
var t=document.getElementById("decrypted-content-"+id);
if(!d||!gate||!dlg||!openBtn||!f||!i||!e||!t)return;
/* Cache key unrelated to post: site-wide ENCRYPTION_PASSWORD shared, cached value is this password.
   Key per slug would force per-post re-entry. AAD still uses s (post-level); the two must not mix. */
var ck="pw:"+location.host;
function b64toBuf(b){var a=atob(b),u=new Uint8Array(a.length);for(var k=0;k<a.length;k++)u[k]=a.charCodeAt(k);return u}
async function dec(pwd){
var r=b64toBuf(d),salt=r.slice(0,16),iv=r.slice(16,28),tag=r.slice(28,44),ct=r.slice(44);
var buf=new Uint8Array(ct.length+16);buf.set(ct);buf.set(tag,ct.length);
var enc=new TextEncoder();
/* v2 uses 310k iterations + slug as AAD; v1 uses legacy 100k with no AAD.
   Both params written into data-version at build time to avoid client guesswork. */
var it=ver==="1"?100000:310000;
var km=await crypto.subtle.importKey("raw",enc.encode(pwd),"PBKDF2",false,["deriveBits","deriveKey"]);
var key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:it,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["decrypt"]);
var gp={name:"AES-GCM",iv:iv};
if(ver!=="1")gp.additionalData=enc.encode(s);
return new TextDecoder().decode(await crypto.subtle.decrypt(gp,key,buf));
}
function cacheGet(){try{return sessionStorage.getItem(ck)}catch(err){return null}}
function cacheSet(v){try{sessionStorage.setItem(ck,v)}catch(err){}}
function cacheDel(){try{sessionStorage.removeItem(ck)}catch(err){}}
function hydrate(){
var st=t.querySelectorAll("script");
for(var j=0;j<st.length;j++){var sc=st[j],ns=document.createElement("script");
for(var k=0;k<sc.attributes.length;k++)ns.setAttribute(sc.attributes[k].name,sc.attributes[k].value);
ns.textContent=sc.textContent;sc.parentNode.replaceChild(ns,sc)}
}
function unlock(html,focus){
t.innerHTML=html;t.hidden=false;gate.hidden=true;
hydrate();
if(dlg.open)dlg.close();
if(focus)t.focus();
}
function fail(msg){
e.textContent=msg;e.hidden=false;i.setAttribute("aria-invalid","true");
i.focus();i.select();
}
function reset(){
e.hidden=true;e.textContent="";i.removeAttribute("aria-invalid");
}
openBtn.addEventListener("click",function(){reset();if(typeof dlg.showModal==="function"){dlg.showModal()}else{dlg.setAttribute("open","")}i.focus()});
closeBtn.addEventListener("click",function(){dlg.close();openBtn.focus()});
dlg.addEventListener("click",function(ev){if(ev.target===dlg)dlg.close()});
dlg.addEventListener("close",function(){reset()});
dlg.addEventListener("keydown",function(ev){
if(ev.key!=="Tab")return;
var nodes=dlg.querySelectorAll('button:not([disabled]),input:not([disabled]),[href],select,textarea,[tabindex]:not([tabindex="-1"])');
var list=[];for(var n=0;n<nodes.length;n++){if(nodes[n].offsetParent!==null)list.push(nodes[n])}
if(!list.length)return;
var first=list[0],last=list[list.length-1];
if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus()}
else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus()}
});
i.addEventListener("input",function(){if(!e.hidden)reset()});
f.addEventListener("submit",function(ev){
ev.preventDefault();
var pwd=i.value.trim();
if(!pwd){fail(copy.emptyError);return}
reset();
var btn=f.querySelector('button[type="submit"]');
if(btn)btn.disabled=true;
dec(pwd).then(function(html){cacheSet(pwd);if(btn)btn.disabled=false;unlock(html,true)})
.catch(function(){if(btn)btn.disabled=false;fail(copy.wrongError)});
});
var cached=cacheGet();
if(cached){dec(cached).then(function(html){unlock(html,false)}).catch(function(){cacheDel()})}
})();`;
}

// ---------------------------------------------------------------------------
// Test fixtures: same markers / styles / scripts as production, for e2e injection into real pages (no real passwords)
// ---------------------------------------------------------------------------

export function buildEncryptedFixture(opts: {
    encryptedData: string;
    context: string;
    hint?: string;
    uid?: string;
}): { html: string; css: string; script: string } {
    const uid = opts.uid || "fx1";
    const block = buildEncryptedBlock(opts.encryptedData, opts.context, opts.hint || "", uid);
    // Fixtures return the script separately: when injecting via innerHTML <script> does not execute; caller explicitly rebuilds it
    const children = (block.children as any[]).slice(0, 3);
    return {
        html: toHtml({ type: "root", children: [{ ...block, children }] } as any, {
            // CLOSE_ICON is a raw node: without this flag it would be escaped to text (production pipeline already enables it)
            allowDangerousHtml: true,
        }),
        css: ENCRYPTED_CSS,
        script: buildScript(uid),
    };
}

function el(tag: any, cls: any, children: any, id?: any) {
    const props: Record<string, any> = { className: cls };
    if (id) props.id = id;
    return { type: "element", tagName: tag, properties: props, children };
}

function i18nEl(tag: any, cls: any, key: string, value: string, id?: any) {
    const node = el(tag, cls, [txt(value)], id);
    node.properties["data-enc-i18n"] = key;
    return node;
}

function i18nHintEl(scope: "gate" | "dialog", hint: string) {
    return {
        type: "element",
        tagName: "p",
        properties: {
            className: [`enc-${scope}__hint`],
            "data-enc-i18n": "hint",
            "data-enc-hint": hint,
        },
        children: [txt(formatHint(DEFAULT_COPY.hint, hint))],
    };
}

function txt(value: any) {
    return { type: "text", value };
}
