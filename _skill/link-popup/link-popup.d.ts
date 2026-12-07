/**
 * <link-popup> - "Copy | Open link" popup shown above any http(s) url the user clicks on the page.
 *
 * Why it exists: urls written as plain text (in a paragraph, in ACE editor, in <pre>, inside other
 * web components) are not clickable, and on mobile they are hard to select and copy.
 * This single self contained module (no dependencies, own css in shadow root) fixes that for the whole page.
 * It never touches the DOM it works on - it only listens (capture phase) on the root it lives in.
 *
 * How it works:
 *  1. importing the module defines <link-popup> and appends one instance at the end of <body>
 *  2. on click it finds the text node under the pointer, joins it with neighbour text nodes
 *     (url can be split into many <span>s, e.g. by syntax highlighter) and looks for the url under the pointer
 *  3. clicked real <a href="http..."> is a candidate too (ignored by default, see filter below)
 *  4. `filter` decides if popup should be shown, then cancelable "link-popup:show" event is dispatched
 *  5. popup (native popover, top layer) is positioned above the clicked url, below when there is no space
 *  6. the url the popup belongs to is highlighted with a box (box-shadow) for as long as the popup is visible.
 *     The box is an element of this component drawn over the url (top layer, pointer-events: none),
 *     so also here nothing is changed in the DOM of the page. Style it with link-popup::part(highlight)
 *
 * Usage:
 *
 *   <script type="module" src="/js/link-popup.js"></script>
 *      // that is all - every plain text url on the page shows popup on click
 *
 *   import linkPopup from "/js/link-popup.js";
 *
 *   linkPopup().filter = ({ url, element, anchor, event, rect }) => {
 *     if (anchor) {
 *       event.preventDefault(); // stop navigation of real <a> and show popup instead
 *       return true;
 *     }
 *     return !element.closest(".no-link-popup"); // false - don't show, true - show
 *   };
 *
 *   document.addEventListener("link-popup:show", (e) => {
 *     if (e.detail.url.includes("localhost")) e.preventDefault(); // don't show
 *   });
 *
 *   // hover: filter is called also when mouse rests over the url (eventType: "click" | "hover").
 *   // Without filter there is no popup on hover. Popup shown on hover hides itself when mouse leaves.
 *   linkPopup().filter = ({ eventType, anchor }) => {
 *     if (eventType === "hover") {
 *       return anchor === null; // show on hover for plain text urls
 *     }
 *     return false; // nothing on click
 *   };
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
export type LinkPopupRect = {
    left: number;
    top: number;
    right: number;
    bottom: number;
};
export type LinkPopupEventType = "click" | "hover";
export type LinkPopupContext = {
    eventType: LinkPopupEventType;
    url: string;
    element: Element;
    anchor: HTMLAnchorElement | null;
    event: MouseEvent;
    rect: LinkPopupRect;
};
export type LinkPopupFilter = (context: LinkPopupContext) => boolean;
export declare class LinkPopup extends HTMLElement {
    private _filter;
    private _pattern;
    private _joinSelector;
    private popup;
    private highlights;
    private copyEl;
    private openEl;
    private usePopover;
    private root;
    private connection;
    private opened;
    private timer;
    private down;
    private url;
    private mode;
    private rect;
    private hoverTimer;
    private leaveTimer;
    constructor();
    /**
     * Decides if popup should be shown for found url: return true - show, false - don't.
     * Called for every clicked plain text url and for every clicked <a href="http...">.
     * Not defined (null): show for plain text urls, don't show for real <a> (they just navigate).
     * To show popup instead of navigation of <a>: call context.event.preventDefault() and return true.
     *
     * It is called also when mouse rests over the url - then context.eventType is "hover" (otherwise "click").
     * Not defined (null): no popup on hover (and no search for urls on mouse move at all).
     * Popup shown on hover hides automatically when mouse leaves the url and the popup.
     */
    get filter(): LinkPopupFilter | null;
    set filter(value: LinkPopupFilter | null);
    get pattern(): RegExp;
    set pattern(value: RegExp);
    /**
     * css selector of an element which visual lines should be treated as one line of text.
     * Default ".ace_line_group" (ACE editor in wrap mode), empty string switches it off.
     */
    get joinSelector(): string;
    set joinSelector(value: string);
    connectedCallback(): void;
    disconnectedCallback(): void;
    private upgradeProperty;
    private onPointerDown;
    /**
     * "hover" = mouse rests for HOVER_DELAY over the same place. Searching for url on every mouse move
     * would be expensive, and popups jumping out while the mouse just travels over the page would be annoying.
     */
    private onPointerMove;
    private isOverUrl;
    private onClick;
    /**
     * Common part for click and hover: find url under the pointer, ask filter, dispatch event, show popup.
     */
    private detect;
    /**
     * Finds url rendered exactly under the pointer:
     *  1. find text node under the pointer
     *  2. join it with neighbour text nodes of the same line/block (up to the first whitespace in both directions)
     *  3. for each url in joined text build Range and check if one of its boxes is under the pointer
     */
    private findUrlAt;
    /**
     * Collects text nodes which together form one piece of text around the clicked text node.
     * Url can't contain whitespace, so collecting in each direction stops on the first node with whitespace,
     * on <br> and on the border of the block (or of the element matching joinSelector).
     */
    private collectRun;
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
    show(url: string, rect: LinkPopupRect, pointerX?: number, eventType?: LinkPopupEventType, highlight?: LinkPopupRect[]): void;
    hide(): void;
    private copy;
}
/**
 * Returns <link-popup> of the document (creates it at the end of <body> when there is none yet).
 *
 *   linkPopup().filter = ({ url }) => !url.includes("localhost");
 */
export declare function linkPopup(): LinkPopup;
export default linkPopup;
declare global {
    interface HTMLElementTagNameMap {
        "link-popup": LinkPopup;
    }
    interface GlobalEventHandlersEventMap {
        "link-popup:show": CustomEvent<LinkPopupContext>;
    }
}
