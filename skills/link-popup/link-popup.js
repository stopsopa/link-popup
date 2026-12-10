/**
 * <link-popup> - "Copy | Open link" popup shown above any http(s) url the user hovers (or taps) on the page.
 *
 * Why it exists: urls written as plain text (in a paragraph, in ACE editor, in <pre>, inside other
 * web components) are not clickable, and on mobile they are hard to select and copy.
 * This single self contained module (no dependencies, own css in shadow root) fixes that for the whole page.
 * It never touches the DOM it works on - it only listens (capture phase) on the root it lives in.
 *
 * How it works:
 *  1. importing the module defines <link-popup> and appends one instance at the end of <body>
 *  2. when the mouse rests over a place (hover) or on click, it finds the text node under the pointer,
 *     joins it with neighbour text nodes (url can be split into many <span>s, e.g. by syntax highlighter)
 *     and looks for the url under the pointer
 *  3. real <a href="http..."> under the pointer is a candidate too (ignored by default, see filter below)
 *  4. `filter` decides if popup should be shown (default: defaultFilter below - on hover, on touch screen on tap),
 *     then cancelable "link-popup:show" event is dispatched
 *  5. popup (native popover, top layer) is positioned above the clicked url, below when there is no space
 *  6. the url the popup belongs to is highlighted with a box (box-shadow) for as long as the popup is visible.
 *     The box is an element of this component drawn over the url (top layer, pointer-events: none),
 *     so also here nothing is changed in the DOM of the page. Style it with link-popup::part(highlight)
 *
 * Usage:
 *
 *   <script type="module" src="/js/link-popup.js"></script>
 *      // that is all - every plain text url on the page shows popup on hover (on touch screen: on tap)
 *
 *   import linkPopup, { defaultFilter } from "/js/link-popup.js";
 *
 *   // filter is called for every url found under the pointer: on hover and on click (eventType: "hover" | "click")
 *   linkPopup().filter = (context) => {
 *     if (context.element.closest(".no-link-popup")) {
 *       return false; // false - don't show, true - show
 *     }
 *     return defaultFilter(context); // the rest as it was
 *   };
 *
 *   // popup on click instead of hover, also for real <a> (instead of navigation)
 *   linkPopup().filter = ({ eventType, anchor, event }) => {
 *     if (eventType === "hover") {
 *       return false;
 *     }
 *     if (anchor) {
 *       event.preventDefault(); // stop navigation of real <a> and show popup instead
 *     }
 *     return true;
 *   };
 *
 *   document.addEventListener("link-popup:show", (e) => {
 *     if (e.detail.url.includes("localhost")) e.preventDefault(); // don't show
 *   });
 *
 *   // Popup shown on hover hides itself when mouse leaves the url and the popup.
 *   // Popup shown on click stays until click outside, scroll, Escape ...
 *
 *   linkPopup().show("https://example.com", element.getBoundingClientRect()); // show manually
 *   linkPopup().hide();
 *
 *   link-popup::part(highlight) { box-shadow: 0 0 0 2px red; }  // css: look of the box around the url
 *   link-popup::part(highlight) { display: none; }              // css: no box at all
 *
 *   <link-popup target="_blank"></link-popup> // "Open link" opens new tab
 *
 * Inside other web components: see README.md next to this file.
 */
/**
 * Used when no filter is defined (filter = null).
 * Exported to build own filter on top of it: (context) => defaultFilter(context) && ...
 */
export function defaultFilter({ eventType, anchor, pointerType }) {
    if (anchor) {
        return false; // real <a href> already works as a link - leave it alone
    }
    if (eventType === "hover") {
        return true; // mouse rests over a url in plain text
    }
    return pointerType !== "mouse"; // click: only tap (touch, pen) - there is no hover without a mouse
}
const TAG = "link-popup";
// marks root (document or shadow root) which already has its own <link-popup>
const OWNER = Symbol.for("link-popup:owner");
const DEFAULT_PATTERN = /https?:\/\/[^\s"'<>`]+/g;
/**
 * ACE editor in wrap mode renders one logical line as a group of visual lines.
 * Text of all visual lines of such group is joined, to not cut a long url in the place where it wraps.
 */
const DEFAULT_JOIN_SELECTOR = ".ace_line_group";
// px
const TOLERANCE = 1;
const GAP = 6;
const MARGIN = 4;
const DRAG = 5;
// how much the box highlighting the url is bigger than the text of the url: [horizontally, vertically]
const HIGHLIGHT_PAD = [2, 1];
// ms - how long mouse has to rest over the url to count as "hover"
const HOVER_DELAY = 150;
// ms - how long popup shown on hover stays after mouse left the url and the popup
const HOVER_HIDE_DELAY = 250;
// look of the popup (including icons) is taken from the original js/mobileLinks.js + css/main.css
const CSS = `
:host {
  display: contents;
}
.popup {
  position: fixed;
  inset: auto;
  top: 0;
  left: 0;
  margin: 0;
  border: 0;
  overflow: visible;
  width: max-content;
  box-sizing: border-box;
  z-index: 2147483647;
  background-color: black;
  color: white;
  padding: 10px;
  border-radius: 5px;
  font-size: 14px;
  line-height: 1.15;
  white-space: nowrap;
  cursor: pointer;
  a {
    color: white;
    text-decoration: none;
    background-image: url(data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTRweCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2aWV3Qm94PSIwIDAgMTQgMTQiIHZlcnNpb249IjEuMSIgaGVpZ2h0PSIxNHB4IiBmaWxsPSJmZmZmZmYiPgogPGcgZmlsbC1ydWxlPSJldmVub2RkIiBmaWxsPSJub25lIj4KICA8cG9seWdvbiBwb2ludHM9IjAgMCAxNCAwIDE0IDE0IDAgMTQiLz4KICA8cGF0aCBkPSJtMyAxMXYtOGg0di0xaC0wLjU3OTItMy4zMDk3Yy0wLjYxMzkgMC0xLjExMTEgMC40OTcyLTEuMTExMSAxLjExMTF2MC40MjY3IDcuMzUxMmMwIDAuNjE0IDAuNDk3MiAxLjExMSAxLjExMTEgMS4xMTFoNy43Nzc5YzAuNjE0IDAgMS4xMTEtMC40OTcgMS4xMTEtMS4xMTF2LTMuODg5aC0xdjRoLTh6bTUuMy04aDEuODk1bC01LjE5NSA1LjI1MjIgMC43NDc4IDAuNzQ3OCA1LjI1MjItNS4ydjEuOWwxLTAuMDAwNXYtMy42OTk1aC0zLjY5OTVsLTAuMDAwNSAxeiIgZmlsbD0iI2ZmZmZmZiIvPgogPC9nPgo8L3N2Zz4KCg==);
    background-position: left center;
    background-repeat: no-repeat;
    padding-left: 20px;
    &:hover {
      text-decoration: underline;
    }
  }
  span {
    height: 16px;
    background-size: 1024px;
    background-image: url("data:image/svg+xml;base64,IDxzdmcgeG1sbnM9J2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJyBmaWxsPSdub25lJyB2aWV3Qm94PScwIDAgMTUyNCAxNTI0JyBzdHJva2Utd2lkdGg9JzEuNScgc3Ryb2tlPSd3aGl0ZScgY2xhc3M9J3NpemUtNic+PHBhdGggc3Ryb2tlLWxpbmVjYXA9J3JvdW5kJyBzdHJva2UtbGluZWpvaW49J3JvdW5kJyBkPSdNMTUuNjY2IDMuODg4QTIuMjUgMi4yNSAwIDAgMCAxMy41IDIuMjVoLTNjLTEuMDMgMC0xLjkuNjkzLTIuMTY2IDEuNjM4bTcuMzMyIDBjLjA1NS4xOTQuMDg0LjQuMDg0LjYxMnYwYS43NS43NSAwIDAgMS0uNzUuNzVIOWEuNzUuNzUgMCAwIDEtLjc1LS43NXYwYzAtLjIxMi4wMy0uNDE4LjA4NC0uNjEybTcuMzMyIDBjLjY0Ni4wNDkgMS4yODguMTEgMS45MjcuMTg0IDEuMS4xMjggMS45MDcgMS4wNzcgMS45MDcgMi4xODVWMTkuNWEyLjI1IDIuMjUgMCAwIDEtMi4yNSAyLjI1SDYuNzVBMi4yNSAyLjI1IDAgMCAxIDQuNSAxOS41VjYuMjU3YzAtMS4xMDguODA2LTIuMDU3IDEuOTA3LTIuMTg1YTQ4LjIwOCA0OC4yMDggMCAwIDEgMS45MjctLjE4NCcgLz48L3N2Zz4=");
    background-repeat: no-repeat;
    display: inline-block;
    padding-left: 20px;
    border-right: 1px white solid;
    padding-right: 12px;
    margin-right: 10px;
    &:hover {
      text-decoration: underline;
    }
  }
}
/* layer over the whole viewport for boxes highlighting the url, transparent for the mouse */
.highlights {
  position: fixed;
  inset: 0;
  width: auto;
  height: auto;
  margin: 0;
  border: 0;
  padding: 0;
  overflow: visible;
  background: transparent;
  pointer-events: none;
  z-index: 2147483646;
}
.highlight {
  position: absolute;
  box-sizing: border-box;
  border-radius: 3px;
  box-shadow: 0 0 0 2px rgb(26 115 232 / 90%);
}
`;
const HTML = `
<style>${CSS}</style>
<div class="highlights" aria-hidden="true" hidden></div>
<div class="popup" part="popup" data-testid="link-popup" hidden>
  <span class="copy" part="copy" role="button" tabindex="0" data-testid="link-popup-copy">Copy</span>
  <a class="open" part="open" rel="noopener noreferrer" data-testid="link-popup-open">Open link</a>
</div>
`;
function contains(rect, x, y) {
    return (x >= rect.left - TOLERANCE &&
        x <= rect.right + TOLERANCE &&
        y >= rect.top - TOLERANCE &&
        y <= rect.bottom + TOLERANCE);
}
// from many boxes (text wrapped to many lines has one box per line) pick the one under the pointer
function pickRect(rects, x, y) {
    for (let i = 0; i < rects.length; i += 1) {
        if (contains(rects[i], x, y)) {
            return rects[i];
        }
    }
    return null;
}
/**
 * Boxes of the text between two positions in the list of text nodes.
 * Asked node by node on purpose: Range spanning many nodes returns also boxes of whole elements
 * it contains (e.g. full width of a line of ACE editor), and these are not the text of the url.
 */
function textRects(nodes, startNode, startOffset, endNode, endOffset, range) {
    const rects = [];
    let inside = false;
    for (const node of nodes) {
        if (node === startNode) {
            inside = true;
        }
        if (inside) {
            range.setStart(node, node === startNode ? startOffset : 0);
            range.setEnd(node, node === endNode ? endOffset : node.data.length);
            rects.push(...Array.from(range.getClientRects()));
        }
        if (node === endNode) {
            break;
        }
    }
    return rects;
}
/**
 * Joins boxes lying in the same line of text into one box.
 * Url split into many <span>s has many boxes - highlighted should be the url, not each piece of it.
 * Url wrapped to many lines ends with one box per line.
 */
function mergeLines(rects) {
    const lines = [];
    for (const rect of Array.from(rects)) {
        const height = rect.bottom - rect.top;
        if (rect.right - rect.left <= 0 || height <= 0) {
            continue;
        }
        // the same line = boxes overlap vertically by more than half of the lower one
        const line = lines.find((l) => {
            const overlap = Math.min(l.bottom, rect.bottom) - Math.max(l.top, rect.top);
            return overlap > Math.min(l.bottom - l.top, height) / 2;
        });
        if (line) {
            line.left = Math.min(line.left, rect.left);
            line.top = Math.min(line.top, rect.top);
            line.right = Math.max(line.right, rect.right);
            line.bottom = Math.max(line.bottom, rect.bottom);
        }
        else {
            lines.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
        }
    }
    return lines;
}
/**
 * Cuts boxes to what is really visible: part of the url can be scrolled out of an ancestor
 * with "overflow: hidden | auto | scroll" (long line in <pre> or in ACE editor). Boxes highlighting the url
 * are drawn in the top layer, where nothing clips them, so without this they would stick out of that ancestor.
 */
function clipRects(rects, from) {
    let result = rects;
    let current = from;
    while (current && result.length > 0) {
        // overflow of <body> and <html> belongs to the viewport
        if (current instanceof Element && current !== document.body && current !== document.documentElement) {
            const style = getComputedStyle(current);
            const clipX = style.overflowX !== "visible";
            const clipY = style.overflowY !== "visible";
            // overflow doesn't apply to inline elements
            if ((clipX || clipY) && style.display !== "inline" && style.display !== "contents") {
                const box = current.getBoundingClientRect();
                const left = box.left + current.clientLeft;
                const top = box.top + current.clientTop;
                const right = left + current.clientWidth;
                const bottom = top + current.clientHeight;
                result = result
                    .map((rect) => ({
                    left: clipX ? Math.max(rect.left, left) : rect.left,
                    top: clipY ? Math.max(rect.top, top) : rect.top,
                    right: clipX ? Math.min(rect.right, right) : rect.right,
                    bottom: clipY ? Math.min(rect.bottom, bottom) : rect.bottom,
                }))
                    .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
            }
            // ancestors of fixed element don't clip it
            if (style.position === "fixed") {
                break;
            }
        }
        // up the tree as it is rendered: through <slot> and out of the shadow root
        current = current.assignedSlot || current.parentNode || current.host || null;
    }
    return result;
}
/**
 * Finds text node rendered under the pointer, searching down from the clicked element.
 * Subtrees which box doesn't contain the pointer are skipped, so it is cheap even when <body> was clicked.
 * Going down (instead of checking only own text of the clicked element) is needed
 * for elements with "pointer-events: none" (layers of ACE editor) - these are never the target of click.
 */
function hitTextNode(element, x, y, range) {
    const children = Array.from(element.childNodes);
    for (const child of children) {
        if (child.nodeType === Node.TEXT_NODE) {
            const text = child;
            if (/\S/.test(text.data)) {
                range.selectNodeContents(text);
                if (pickRect(range.getClientRects(), x, y)) {
                    return text;
                }
            }
        }
        else if (child.nodeType === Node.ELEMENT_NODE) {
            const el = child;
            if (contains(el.getBoundingClientRect(), x, y)) {
                const found = hitTextNode(el, x, y, range);
                if (found) {
                    return found;
                }
            }
        }
    }
    return null;
}
// nearest ancestor which is not inline - text of two different blocks is never joined into one url
function blockOf(node) {
    let current = node.parentNode;
    while (current instanceof Element) {
        const display = getComputedStyle(current).display;
        if (display !== "inline" && display !== "contents") {
            return current;
        }
        current = current.parentNode;
    }
    // ShadowRoot or Document
    return current ?? node;
}
/**
 * Removes characters which most likely are not part of the url but of the sentence around it:
 *   "see https://example.com/a." -> https://example.com/a
 *   "(https://example.com/a)"    -> https://example.com/a
 *   "https://example.com/a_(b)"  -> https://example.com/a_(b)   (bracket has its pair - stays)
 */
function trimUrl(url) {
    const pairs = { ")": "(", "]": "[", "}": "{" };
    let previous;
    do {
        previous = url;
        url = url.replace(/[.,;:!?]+$/, "");
        const open = pairs[url.slice(-1)];
        if (open && !url.includes(open)) {
            url = url.slice(0, -1);
        }
    } while (url !== previous);
    return url;
}
// translates offset in joined text of all nodes to [node, offset in that node]
function locate(nodes, offset, isEnd) {
    let position = 0;
    for (const node of nodes) {
        const length = node.data.length;
        if (isEnd ? offset <= position + length : offset < position + length) {
            return [node, offset - position];
        }
        position += length;
    }
    const last = nodes[nodes.length - 1];
    return [last, last.data.length];
}
async function writeClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        return;
    }
    // not secure context (plain http) - old way
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
}
export class LinkPopup extends HTMLElement {
    _filter = null;
    _pattern = DEFAULT_PATTERN;
    _joinSelector = DEFAULT_JOIN_SELECTOR;
    popup;
    highlights;
    copyEl;
    openEl;
    usePopover;
    root = null;
    connection = null;
    opened = null;
    timer;
    down = null;
    url = "";
    // what opened the popup and the box of the url it belongs to
    mode = "click";
    rect = null;
    hoverTimer;
    leaveTimer;
    constructor() {
        super();
        const shadow = this.attachShadow({ mode: "open" });
        shadow.innerHTML = HTML;
        this.popup = shadow.querySelector(".popup");
        this.highlights = shadow.querySelector(".highlights");
        this.copyEl = shadow.querySelector(".copy");
        this.openEl = shadow.querySelector(".open");
        // native popover renders in the top layer - above everything, no z-index needed.
        // Old browsers: fallback to [hidden] + position: fixed + big z-index
        this.usePopover = typeof this.popup.showPopover === "function";
        if (this.usePopover) {
            this.popup.setAttribute("popover", "manual");
            this.popup.removeAttribute("hidden");
            this.highlights.setAttribute("popover", "manual");
            this.highlights.removeAttribute("hidden");
        }
        this.copyEl.addEventListener("click", () => this.copy());
        this.copyEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                this.copy();
            }
        });
        this.openEl.addEventListener("click", () => this.hide());
    }
    /**
     * Decides if popup should be shown for found url: return true - show, false - don't.
     * Called for every plain text url and for every <a href="http..."> when mouse rests over it
     * (context.eventType is "hover") and when it is clicked (context.eventType is "click").
     *
     * Not defined (null): defaultFilter is used - popup only on hover and only for plain text urls,
     * real <a> are left alone (they just navigate). No hover on touch screen, so there popup is shown on tap.
     *
     * To show popup instead of navigation of <a>: call context.event.preventDefault() on "click" and return true.
     * Popup shown on hover hides automatically when mouse leaves the url and the popup.
     */
    get filter() {
        return this._filter;
    }
    set filter(value) {
        this._filter = typeof value === "function" ? value : null;
    }
    // regex used to find urls in text, default: /https?:\/\/[^\s"'<>`]+/g
    get pattern() {
        return this._pattern;
    }
    set pattern(value) {
        this._pattern = value.global ? value : new RegExp(value.source, value.flags + "g");
    }
    /**
     * css selector of an element which visual lines should be treated as one line of text.
     * Default ".ace_line_group" (ACE editor in wrap mode), empty string switches it off.
     */
    get joinSelector() {
        return this._joinSelector;
    }
    set joinSelector(value) {
        this._joinSelector = typeof value === "string" ? value : "";
    }
    connectedCallback() {
        this.upgradeProperty("filter");
        this.upgradeProperty("pattern");
        this.upgradeProperty("joinSelector");
        const root = this.getRootNode();
        const owner = root[OWNER];
        if (owner && owner !== this && owner.isConnected) {
            // one instance per root is enough - second one stays passive
            return;
        }
        root[OWNER] = this;
        this.root = root;
        this.connection = new AbortController();
        const options = { capture: true, signal: this.connection.signal };
        // capture phase: works even when page (or framework) stops propagation of the click
        root.addEventListener("pointerdown", (e) => this.onPointerDown(e), options);
        root.addEventListener("click", (e) => this.onClick(e), options);
        root.addEventListener("pointermove", (e) => this.onPointerMove(e), { ...options, passive: true });
    }
    disconnectedCallback() {
        this.hide();
        clearTimeout(this.hoverTimer);
        this.connection?.abort();
        this.connection = null;
        if (this.root && this.root[OWNER] === this) {
            delete this.root[OWNER];
        }
        this.root = null;
    }
    // property assigned before the element was upgraded would shadow the setter - reassign it through the setter
    upgradeProperty(name) {
        if (Object.prototype.hasOwnProperty.call(this, name)) {
            const value = this[name];
            delete this[name];
            this[name] = value;
        }
    }
    onPointerDown(event) {
        this.down = { x: event.clientX, y: event.clientY, pointerType: event.pointerType };
    }
    /**
     * "hover" = mouse rests for HOVER_DELAY over the same place. Searching for url on every mouse move
     * would be expensive, and popups jumping out while the mouse just travels over the page would be annoying.
     */
    onPointerMove(event) {
        clearTimeout(this.hoverTimer);
        // only real mouse can hover, and moving with pressed button is drag (selecting text)
        if (event.pointerType !== "mouse" || event.buttons !== 0) {
            return;
        }
        // composedPath() is available only during dispatch of the event - keep it for later
        const path = event.composedPath();
        this.hoverTimer = setTimeout(() => this.detect(event, path, "hover"), HOVER_DELAY);
    }
    // true when point is over the url the opened popup belongs to (pad - extra px around)
    isOverUrl(x, y, pad = TOLERANCE) {
        const rect = this.rect;
        return (rect !== null && x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad);
    }
    onClick(event) {
        const path = event.composedPath();
        if (path.includes(this)) {
            // click inside of the popup
            return;
        }
        const x = event.clientX;
        const y = event.clientY;
        // popup shown on hover stays when its own url is clicked
        if (!(this.mode === "hover" && this.isOverUrl(x, y))) {
            this.hide();
        }
        // CMD/CTRL + click is "open in new tab" (also in ACE editor) - don't get in the way
        if (event.metaKey || event.ctrlKey) {
            return;
        }
        // end of drag (selecting text with mouse) is not a click on the link
        if (this.down && Math.hypot(x - this.down.x, y - this.down.y) > DRAG) {
            return;
        }
        this.detect(event, path, "click");
    }
    /**
     * Common part for click and hover: find url under the pointer, ask filter, dispatch event, show popup.
     */
    detect(event, path, eventType) {
        if (path.includes(this)) {
            // pointer over the popup
            return;
        }
        // event inside of a shadow root which has own <link-popup> - leave it to that one
        for (const node of path) {
            if (node === this.root) {
                break;
            }
            const owner = node[OWNER];
            if (owner && owner !== this) {
                return;
            }
        }
        const x = event.clientX;
        const y = event.clientY;
        const selection = document.getSelection();
        if (selection && !selection.isCollapsed && selection.toString().trim() !== "") {
            return;
        }
        const element = path[0];
        if (!(element instanceof Element)) {
            return;
        }
        const anchor = path.find((node) => node instanceof HTMLAnchorElement && /^https?:\/\//i.test(node.href)) || null;
        let found;
        if (anchor) {
            found = {
                url: anchor.href,
                rect: pickRect(anchor.getClientRects(), x, y) || anchor.getBoundingClientRect(),
                highlight: clipRects(mergeLines(anchor.getClientRects()), anchor),
            };
        }
        else {
            found = this.findUrlAt(element, x, y);
        }
        if (!found) {
            return;
        }
        // mouse still over the url which already has its popup - nothing to do
        if (eventType === "hover" && this.opened && this.url === found.url && this.isOverUrl(x, y)) {
            return;
        }
        const context = {
            eventType,
            url: found.url,
            element,
            anchor,
            // click is not a pointer event in every browser - then take it from pointerdown of that click
            pointerType: event.pointerType || this.down?.pointerType || "mouse",
            event,
            rect: found.rect,
        };
        const allowed = Boolean((this._filter || defaultFilter)(context));
        if (!allowed) {
            return;
        }
        const notCancelled = element.dispatchEvent(new CustomEvent("link-popup:show", {
            detail: context,
            bubbles: true,
            composed: true,
            cancelable: true,
        }));
        if (notCancelled) {
            this.show(found.url, found.rect, x, eventType, found.highlight);
        }
    }
    /**
     * Finds url rendered exactly under the pointer:
     *  1. find text node under the pointer
     *  2. join it with neighbour text nodes of the same line/block (up to the first whitespace in both directions)
     *  3. for each url in joined text build Range and check if one of its boxes is under the pointer
     */
    findUrlAt(element, x, y) {
        const range = document.createRange();
        const hit = hitTextNode(element, x, y, range);
        if (!hit) {
            return null;
        }
        const nodes = this.collectRun(hit);
        const text = nodes.map((node) => node.data).join("");
        for (const match of text.matchAll(this._pattern)) {
            const url = trimUrl(match[0]);
            if (!url) {
                continue;
            }
            const start = match.index ?? 0;
            const [startNode, startOffset] = locate(nodes, start, false);
            const [endNode, endOffset] = locate(nodes, start + url.length, true);
            range.setStart(startNode, startOffset);
            range.setEnd(endNode, endOffset);
            const rect = pickRect(range.getClientRects(), x, y);
            if (rect) {
                const rects = textRects(nodes, startNode, startOffset, endNode, endOffset, range);
                return { url, rect, highlight: clipRects(mergeLines(rects), startNode) };
            }
        }
        return null;
    }
    /**
     * Collects text nodes which together form one piece of text around the clicked text node.
     * Url can't contain whitespace, so collecting in each direction stops on the first node with whitespace,
     * on <br> and on the border of the block (or of the element matching joinSelector).
     */
    collectRun(hit) {
        const join = this._joinSelector && hit.parentElement ? hit.parentElement.closest(this._joinSelector) : null;
        const block = join || blockOf(hit);
        /**
         * ACE in wrap mode indents continuation of the wrapped line with a text node of non breaking spaces
         * (first child of the visual line). It is not part of the content, so it can't break the url.
         */
        const isWrapIndent = (node) => join !== null && !/\S/.test(node.data) && !node.previousSibling && node.parentElement?.parentElement === join;
        const nodes = [hit];
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        const collect = (step, add) => {
            walker.currentNode = hit;
            for (let node = step(); node; node = step()) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    if (node.tagName === "BR") {
                        break;
                    }
                    continue;
                }
                const text = node;
                if (isWrapIndent(text)) {
                    continue;
                }
                if (join === null && blockOf(text) !== block) {
                    break;
                }
                add(text);
                if (/\s/.test(text.data)) {
                    break;
                }
            }
        };
        collect(() => walker.previousNode(), (node) => nodes.unshift(node));
        collect(() => walker.nextNode(), (node) => nodes.push(node));
        return nodes;
    }
    /**
     * Shows popup for given url above given box (viewport coordinates), below when there is no space above.
     * Horizontally centered on pointerX (default: center of the box), always kept inside of the viewport.
     * Public - can be used for custom integrations, where url can't be found in the DOM.
     *
     * eventType "click" (default): popup stays until click outside, scroll, Escape ...
     * eventType "hover": additionally popup hides itself when mouse leaves the box and the popup.
     *
     * highlight: boxes (viewport coordinates) to highlight for as long as popup is visible, default: the given box.
     * Url wrapped to many lines has one box per line. Empty array - nothing is highlighted.
     */
    show(url, rect, pointerX, eventType = "click", highlight = [rect]) {
        this.hide();
        this.url = url;
        this.rect = rect;
        this.mode = eventType;
        this.openEl.setAttribute("href", url);
        const target = this.getAttribute("target");
        if (target) {
            this.openEl.setAttribute("target", target);
        }
        else {
            this.openEl.removeAttribute("target");
        }
        this.copyEl.textContent = "Copy";
        const [padX, padY] = HIGHLIGHT_PAD;
        this.highlights.replaceChildren(...highlight.map((box) => {
            const element = document.createElement("div");
            element.className = "highlight";
            element.setAttribute("part", "highlight");
            element.style.left = `${box.left - padX}px`;
            element.style.top = `${box.top - padY}px`;
            element.style.width = `${box.right - box.left + 2 * padX}px`;
            element.style.height = `${box.bottom - box.top + 2 * padY}px`;
            return element;
        }));
        // order matters: shown later = higher in the top layer, popup has to be above the boxes
        if (this.usePopover) {
            this.highlights.showPopover();
            this.popup.showPopover();
        }
        else {
            this.highlights.hidden = false;
            this.popup.hidden = false;
        }
        const width = this.popup.offsetWidth;
        const height = this.popup.offsetHeight;
        const center = typeof pointerX === "number" ? pointerX : (rect.left + rect.right) / 2;
        const maxLeft = document.documentElement.clientWidth - width - MARGIN;
        const left = Math.max(MARGIN, Math.min(center - width / 2, maxLeft));
        let top = rect.top - height - GAP;
        if (top < MARGIN) {
            top = rect.bottom + GAP;
        }
        this.popup.style.left = `${Math.round(left)}px`;
        this.popup.style.top = `${Math.round(top)}px`;
        // popup is positioned once, so anything what moves the content under it just closes it
        this.opened = new AbortController();
        const signal = this.opened.signal;
        const hide = () => this.hide();
        window.addEventListener("scroll", hide, { capture: true, passive: true, signal });
        // ACE editor scrolls without native scroll event
        window.addEventListener("wheel", hide, { capture: true, passive: true, signal });
        window.addEventListener("touchmove", hide, { capture: true, passive: true, signal });
        window.addEventListener("resize", hide, { signal });
        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                this.hide();
            }
        }, { capture: true, signal });
        // click anywhere outside (instance living in a shadow root doesn't see clicks outside of its root)
        window.addEventListener("click", (e) => {
            const onOwnUrl = this.mode === "hover" && this.isOverUrl(e.clientX, e.clientY);
            if (!e.composedPath().includes(this) && !onOwnUrl) {
                this.hide();
            }
        }, { capture: true, signal });
        /**
         * Automatic hide of popup shown on hover: mouse has to stay over the url, over the popup
         * or in the gap between them. After leaving, there is HOVER_HIDE_DELAY to come back.
         */
        if (eventType === "hover") {
            window.addEventListener("pointermove", (e) => {
                const inside = e.composedPath().includes(this) || this.isOverUrl(e.clientX, e.clientY, GAP + 2);
                if (inside) {
                    clearTimeout(this.leaveTimer);
                    this.leaveTimer = undefined;
                }
                else if (this.leaveTimer === undefined) {
                    this.leaveTimer = setTimeout(() => this.hide(), HOVER_HIDE_DELAY);
                }
            }, { capture: true, passive: true, signal });
        }
    }
    hide() {
        clearTimeout(this.timer);
        clearTimeout(this.leaveTimer);
        this.leaveTimer = undefined;
        if (!this.opened) {
            return;
        }
        this.opened.abort();
        this.opened = null;
        this.rect = null;
        for (const element of [this.popup, this.highlights]) {
            if (this.usePopover) {
                try {
                    element.hidePopover();
                }
                catch (e) {
                    // already hidden or disconnected
                }
            }
            else {
                element.hidden = true;
            }
        }
        this.highlights.replaceChildren();
    }
    async copy() {
        try {
            await writeClipboard(this.url);
        }
        catch (e) {
            console.error("link-popup: can't copy to clipboard", e);
            return;
        }
        this.copyEl.textContent = "Copied";
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.hide(), 1000);
    }
}
if (!customElements.get(TAG)) {
    customElements.define(TAG, LinkPopup);
}
/**
 * Returns <link-popup> of the document (creates it at the end of <body> when there is none yet).
 *
 *   linkPopup().filter = (context) => defaultFilter(context) && !context.url.includes("localhost");
 */
export function linkPopup() {
    let element = document.querySelector(TAG);
    if (!element) {
        element = document.createElement(TAG);
        document.body.appendChild(element);
    }
    return element;
}
export default linkPopup;
// loading the module is enough to have it working on the page
if (document.body) {
    linkPopup();
}
else {
    document.addEventListener("DOMContentLoaded", () => linkPopup(), { once: true });
}
