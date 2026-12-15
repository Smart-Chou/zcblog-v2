/**
 * rehype-encrypted — 将标记的加密容器转为 EncryptedContent HTML
 *
 * 需要配合 remark-encrypted 使用。
 * remark-encrypted 将 :::encrypted{password="xxx" hint="yyy"} 转为
 * <div class="encrypted-container-wrapper" data-password="...">，本插件在 rehype
 * 阶段将其子节点渲染为 HTML 后加密。
 *
 * M7-5b（视觉 / a11y 收口）：解锁入口从「正文里直接摊开的表单卡」改成
 * 「门禁卡 + 原生 `<dialog>`」——
 *
 *  · 语义：`<dialog>` 自带 role=dialog / 顶层模态 / Esc 关闭 / 焦点归还；
 *    这里额外写死 `role="dialog" aria-modal="true"` 与 `aria-labelledby`，
 *    并补 Tab 循环陷阱（部分浏览器模态态不自动循环）；
 *  · 关闭态 0 请求：脚本内联在 HTML 里，未解锁时没有任何额外 chunk / fetch；
 *  · 焦点：用户打开 → 输入框；失败 → 错误提示（role=alert）并留在输入框；
 *    手动解锁成功 → 关闭 dialog、聚焦解密后的内容块（tabindex="-1"）；
 *    缓存自动解锁 → 不移动焦点；Esc/关闭键 → 回触发按钮；
 *  · 样式来自 `src/styles/pages/encrypted.css`（构建期读入并随第一个加密块内联一次，
 *    这样内容页不需要改 `MarkdownLayout` 也不依赖全局样式表是否引入）；
 *  · **算法与密钥格式一行不动**：PBKDF2-SHA256 / AES-GCM / 100k 迭代 / 同一 blob 布局。
 *
 * 测试用 `buildEncryptedFixture()` 拿到同一套标记 + CSS + 脚本，不写真密码。
 */
import { readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { toHtml } from "hast-util-to-html";
import { encryptContent, VERSION_V2 } from "../utils/encrypt";
import { visit } from "unist-util-visit";

/**
 * rehype 阶段拿不到文章 frontmatter.lang，因此把 zh/en 的 plugin 文案内联进
 * 每个加密块的脚本，浏览器按 `<html lang>` 选择；其余模板语言按既有
 * `contentLocaleOf()` 语义回退中文。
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
 * 解锁 dialog 的样式（构建期读入；缺文件不该静默变成无样式）。
 * 用 cwd 而不是 `import.meta.url`：astro.config 会被 Vite 打包成临时文件，
 * 那时 `import.meta.url` 指向临时目录，相对路径会失效。
 */
const ENCRYPTED_CSS = readFileSync(
    join(process.cwd(), "src/styles/pages/encrypted.css"),
    "utf8",
).trim();

const CLOSE_ICON =
    '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5 5 15M5 5l10 10"></path></svg>';

export type RehypeEncryptedOptions = {
    /** 内容根，用来把构建机的绝对路径折成可发布的相对标识。 */
    contentRoot?: string;
};

const DEFAULT_CONTENT_ROOT = process.env.CONTENT_ARTICLE_BASE || "src/content/article";

/**
 * 文章级 AAD 标识：相对内容根的路径（无扩展名、正斜杠）。
 *
 * 不能用 `file.path` 原文：那是构建机的绝对路径，写进公开 HTML 会连用户名一起发布，
 * 换一台机器构建还会变，AAD 跟着变。也不能用密码的任何派生值：`sha256(密码)` 的
 * 前缀会让离线字典攻击零成本，而且全站同值，密文可在文章间搬运。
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

    /* 内容根之外（例如 src/content/pages/*.md）退回仓库根相对路径；仓库外仍取文件名，
       任何分支都不会把构建机的绝对路径带进产物。 */
    return within(root) || within(cwd) || posix(basename(absolute));
}

export function rehypeEncrypted(options: RehypeEncryptedOptions = {}) {
    const contentRoot = options.contentRoot || DEFAULT_CONTENT_ROOT;

    return (tree: any, file: any) => {
        let styleInjected = false;

        visit(tree, "element", (node, index, parent) => {
            if (!parent || index === undefined) return;

            /* remark 阶段的 h() 会写 `class`（字符串）而非 `className`（数组），
               两处都要认，否则加密静默失效、明文与密码一起进产物。 */
            const cls = node.properties?.className ?? node.properties?.class;
            const classList = Array.isArray(cls)
                ? cls
                : typeof cls === "string"
                  ? cls.split(/\s+/).filter(Boolean)
                  : [];
            if (!classList.includes("encrypted-container-wrapper")) return;

            /*
             * hastscript 会把 data-* 属性转成驼峰（dataPassword），而直接写
             * properties 的路径保留连字符（data-password）。两种都要读，
             * 否则密码恒为空 —— 加密被跳过，明文与密码一起进产物。
             */
            const props = node.properties || {};
            const password = String(props["data-password"] ?? props.dataPassword ?? "");
            const hint = String(props["data-hint"] ?? props.dataHint ?? "");

            /*
             * 没有密码时必须让构建失败。旧行为是 `return` —— 静默跳过加密，
             * 明文正文原样进产物，而作者以为它已加密。这比报错危险得多。
             */
            if (!password) {
                throw new Error(
                    "[rehype-encrypted] 遇到 encrypted 区块但无法确定密码：" +
                        '请在 :::encrypted{password="..."} 里写明，或设置 ENCRYPTION_PASSWORD 环境变量',
                );
            }

            const innerHtml = childrenToHtml(node.children || []);

            /*
             * AAD 必须是文章级标识：全站同值（旧版是密码哈希前缀）会让密文可以在文章间
             * 搬运，还把 `sha256(密码)` 的前缀印进公开 HTML，离线字典攻击变成零成本。
             * 拿不到源文件路径时无从确定标识，构建必须失败，不能退回全站同值。
             */
            const slug = file?.path ? articleIdentifier(file.path, contentRoot) : "";
            if (!slug) {
                throw new Error(
                    "[rehype-encrypted] 无法确定加密块所属文章：rehype 阶段没有拿到 vfile.path，" +
                        "不能生成文章级 AAD",
                );
            }

            const encryptedData = encryptContent(innerHtml, password, slug);

            const uid = "ec-" + Math.random().toString(36).slice(2, 8);

            parent.children[index] = buildEncryptedBlock(encryptedData, slug, hint, uid);

            // 样式随本页第一个加密块内联一次（per-tree 标记：多页构建不能只注入第一页）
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

/** 一个加密块 = 门禁卡 + 解锁 dialog + 解密落点 + 内联脚本 */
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
                // 可读名来自这段视觉隐藏文本：「关闭」；不写 aria-label，避免
                // axe label-content-name-mismatch（图标 aria-hidden 后无可读文本）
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
 * 解锁 UI 状态机（内联经典脚本 —— 内容页不需要额外 chunk，也就没有「关闭态请求」）。
 * 解密：PBKDF2-SHA256 → AES-GCM，blob = salt(16)|iv(12)|tag(16)|ct。
 * 参数按 data-version 分派（2026-11-16 起）：
 *   v2 → 310k 迭代 + slug 作 AAD（新内容）
 *   v1 → 100k 迭代、无 AAD（历史内容，仅为兼容保留）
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
/* 缓存键与文章无关：全站共用一个 ENCRYPTION_PASSWORD，缓存的就是这个口令。
   键跟 slug 走会让用户逐篇重输。AAD 仍然用 s（文章级），两者不可混用。 */
var ck="pw:"+location.host;
function b64toBuf(b){var a=atob(b),u=new Uint8Array(a.length);for(var k=0;k<a.length;k++)u[k]=a.charCodeAt(k);return u}
async function dec(pwd){
var r=b64toBuf(d),salt=r.slice(0,16),iv=r.slice(16,28),tag=r.slice(28,44),ct=r.slice(44);
var buf=new Uint8Array(ct.length+16);buf.set(ct);buf.set(tag,ct.length);
var enc=new TextEncoder();
/* v2 用 310k 迭代 + slug 作 AAD；v1 用历史的 100k 且无 AAD。
   两个参数都在构建期写进 data-version，避免客户端猜错。 */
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
// 测试夹具：与生产同一套标记 / 样式 / 脚本，供 e2e 注入真实页面（不写真密码）
// ---------------------------------------------------------------------------

export function buildEncryptedFixture(opts: {
    encryptedData: string;
    context: string;
    hint?: string;
    uid?: string;
}): { html: string; css: string; script: string } {
    const uid = opts.uid || "fx1";
    const block = buildEncryptedBlock(opts.encryptedData, opts.context, opts.hint || "", uid);
    // 夹具把脚本单独返回：注入用 innerHTML 时 <script> 不会执行，由调用方显式重建
    const children = (block.children as any[]).slice(0, 3);
    return {
        html: toHtml({ type: "root", children: [{ ...block, children }] } as any, {
            // CLOSE_ICON 是 raw 节点：不开这个开关会被转义成文本（生产管线本来就开）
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
