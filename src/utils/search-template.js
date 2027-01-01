/**
 * Pagefind search results — custom template + click enhancement
 *
 * The template uses the official buildTemplateData() data flow (keeps meta/url structure consistent),
 * and falls back when a fragment lacks meta.title.
 *
 * Click: the whole row is clickable (including empty areas); middle-click opens in a new tab.
 */

function esc(str) {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function createResultTemplate(r, resultsEl) {
    // Use official buildTemplateData for a consistent data structure + sub-result filtering
    var opts = {
        showSubResults: !resultsEl.hideSubResults,
        maxSubResults: resultsEl.maxSubResults || 3,
        linkTarget: resultsEl.linkTarget,
        showImages: resultsEl.showImages,
    };
    var data = resultsEl.buildTemplateData
        ? resultsEl.buildTemplateData.call(resultsEl, r, opts)
        : null;

    var meta = (data && data.meta) || r.meta || {};
    // Some fragments have empty meta; fall back to anchors[0].text for the title
    var title = meta.title || (r.anchors && r.anchors[0] && r.anchors[0].text) || "";
    var url = (data && data.url) || r.url || meta.url || "";
    // Sub-results: prefer the officially filtered list, fall back to raw
    var subs = (data && data.sub_results) || (r.sub_results || []).slice(0, 6);

    // Sort by document position: sorting thinSubResults by locations.length is unstable for Chinese;
    // use each anchor's byte offset to keep sub-result order consistent with the article structure.
    if (subs.length > 1 && Array.isArray(r.anchors)) {
        var _anchorPos = {};
        for (var _ai = 0; _ai < r.anchors.length; _ai++) {
            var _a = r.anchors[_ai];
            _anchorPos[_a.id] = _a.location || _ai;
        }
        subs.sort(function (a, b) {
            function _id(u) {
                var h = u.lastIndexOf("#");
                return h >= 0 ? u.slice(h + 1) : "";
            }
            var aPos = _anchorPos[_id(a.url)] != null ? _anchorPos[_id(a.url)] : 1e9;
            var bPos = _anchorPos[_id(b.url)] != null ? _anchorPos[_id(b.url)] : 1e9;
            return aPos - bPos;
        });
    }

    var h = "";

    h += '<li class="custom-result-item" data-url="' + esc(url) + '">';

    // ── Main Title Row: Icon + Link ──
    h += '<div class="custom-header">';
    h += '  <span class="custom-icon">';
    h +=
        '    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" opacity="0.85">';
    h += '      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/>';
    h +=
        '      <path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
    h +=
        '      <path d="M16 13H8M16 17H8M10 9H8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>';
    h += "    </svg>";
    h += "  </span>";
    h += '  <a class="custom-link" href="' + esc(url) + '">' + esc(title) + "</a>";
    h += "</div>";

    // ── Main summary + sub-result tree (wrapper keeps the vertical line continuous) ──
    var hasExcerpt = !!((data && data.excerpt) || r.excerpt);
    if (hasExcerpt || subs.length > 0) {
        h += '<div class="custom-tree-body">';

        if (hasExcerpt) {
            h += '<p class="custom-excerpt">' + ((data && data.excerpt) || r.excerpt) + "</p>";
        }

        if (subs.length > 0) {
            h += '<div class="custom-tree">';
            for (var i = 0; i < subs.length; i++) {
                var s = subs[i];
                h += '<div class="custom-sub" data-url="' + esc(s.url) + '">';
                h += '  <span class="custom-branch"></span>';
                h +=
                    '  <a class="custom-sub-link" href="' +
                    esc(s.url) +
                    '">' +
                    esc(s.title) +
                    "</a>";
                if (s.excerpt) {
                    h += '<p class="custom-sub-excerpt">' + s.excerpt + "</p>";
                }
                h += "</div>";
            }
            h += "</div>";
        }

        h += "</div>";
    }

    h += "</li>";
    return h;
}

/** Apply the template to the current <pagefind-results> element */
function applyResultTemplate() {
    var resultsEl = document.querySelector("pagefind-results");
    if (!resultsEl) return;
    resultsEl.resultTemplate = function (r) {
        return createResultTemplate(r, resultsEl);
    };
}

customElements.whenDefined("pagefind-modal").then(applyResultTemplate);

// ── Click event delegation ──

function safeResultUrl(raw) {
    if (!raw) return "";
    try {
        var target = new URL(raw, window.location.href);
        if (target.protocol !== "http:" && target.protocol !== "https:") return "";
        if (target.origin !== window.location.origin) return "";
        return (target.pathname + target.search + target.hash).replace(/[<>]/g, "");
    } catch (e) {
        return "";
    }
}

function handleResultClick(e) {
    if (e.target.closest("a")) return;

    var sub = e.target.closest(".custom-sub");
    if (sub) {
        var subUrl = sub.getAttribute("data-url");
        var safeSubUrl = safeResultUrl(subUrl);
        if (safeSubUrl) window.location.href = safeSubUrl;
        return;
    }

    var item = e.target.closest(".custom-result-item");
    if (!item) return;
    var url = item.getAttribute("data-url");
    var safeUrl = safeResultUrl(url);
    if (safeUrl) window.location.href = safeUrl;
}

function handleResultAuxClick(e) {
    if (e.button !== 1) return;
    if (e.target.closest("a")) return;

    var sub = e.target.closest(".custom-sub");
    var item = e.target.closest(".custom-result-item");
    var url = (sub && sub.getAttribute("data-url")) || (item && item.getAttribute("data-url"));
    var safeUrl = safeResultUrl(url);
    if (safeUrl) {
        e.preventDefault();
        window.open(safeUrl, "_blank");
    }
}

document.addEventListener("click", handleResultClick);
document.addEventListener("auxclick", handleResultAuxClick);

export { applyResultTemplate };
