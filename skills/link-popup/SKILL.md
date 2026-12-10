---
name: link-popup
description: Add the <link-popup> web component to a web page or app - hovering (on touch screens: tapping; optionally clicking) any http(s) url, also in plain text, <pre>, ACE editor or shadow DOM, shows a "Copy | Open link" popup above it. One dependency-free ES module (link-popup.ts / .js / .d.ts shipped with this skill), works with native ESM in the browser and with bundlers (Vite, webpack, esbuild), any framework. Use when urls on a page are not clickable or hard to copy (mobile), or the user mentions link-popup.
license: GPL-2.0-only
metadata:
  author: stopsopa
  version: "1.0.0"
  website: https://github.com/stopsopa/link-popup
  created: "2026-12-07 22:26:56"
---

# link-popup

`<link-popup>`: hover (on a touch screen: tap) over any `http(s)://` url on the page (plain text, `<pre>`, ACE editor,
content of web components)
shows a small native popover above it with **Copy** and **Open link**. One file, no dependencies, own css in a
shadow root. It never modifies the page: it only listens (capture phase) on the root it lives in.

Live demo: https://stopsopa.github.io/link-popup/

## Files of this skill

| file              | what                                                                  |
| ----------------- | --------------------------------------------------------------------- |
| `link-popup.ts`   | source (TypeScript, source of truth, full docs in its top comment)    |
| `link-popup.js`   | the same, transpiled ES module: what the browser loads                |
| `link-popup.d.ts` | types for `link-popup.js`                                             |

**Copy** the files into the project (recommended; never import them from the skill directory, loading it from a CDN is an option: "cdn mode" below). Which ones:

- plain html / no build step: `link-popup.js` (optionally `.d.ts` for editor hints)
- TypeScript project with a bundler: `link-popup.ts`
- JavaScript project with a bundler: `link-popup.js` + `link-popup.d.ts`

Do not edit the copied file; configure it from outside (below).

## Browser, native ESM

```html
<script type="module" src="/js/link-popup.js"></script>
```

That is all: importing the module defines `<link-popup>` and appends one instance at the end of `<body>`.
Configure it from any module:

```js
import linkPopup, { defaultFilter } from "/js/link-popup.js";

// called on hover and on click, for plain text urls and real <a href>: true = show, false = don't
linkPopup().filter = (context) => {
  const { eventType, url, element, anchor, pointerType, event, rect } = context;
  if (url.includes("localhost")) return false;
  if (anchor) {
    if (eventType !== "click") return false;
    event.preventDefault(); // real <a href>: show popup instead of navigating
    return true;
  }
  return defaultFilter(context); // the rest as without a filter: on hover (touch screen: on tap)
};
```

## cdn mode

If there is such a need, the library can be loaded straight from the demo page (https://stopsopa.github.io/link-popup/,
GitHub Pages of the repository). Treat it as a CDN:

```html
<script type="module" src="https://stopsopa.github.io/link-popup/skills/link-popup/link-popup.js"></script>
```

**Still recommended: copy `link-popup.js` delivered with this skill into the project** (above): no third party at
runtime, the version stays fixed, works offline. Use cdn mode only when the user asks for it or a quick test /
prototype has no place for files.

It always serves the latest version of the file. Configure it by importing the same url (same url = same module,
the element is defined only once):

```js
import linkPopup from "https://stopsopa.github.io/link-popup/skills/link-popup/link-popup.js";

linkPopup().filter = ({ eventType, anchor }) => eventType === "click" && anchor === null; // on click, not on hover
```

## Bundlers (Vite, webpack, esbuild, Rollup ...)

Put the copy in the sources (e.g. `src/lib/link-popup/`) and import it **once**, in the entry file of the app:

```ts
// src/main.ts
import linkPopup, { type LinkPopupFilter } from "./lib/link-popup/link-popup";

// popup on click instead of the default hover
const filter: LinkPopupFilter = ({ eventType, anchor }) => eventType === "click" && anchor === null;
linkPopup().filter = filter;
```

- Importing has side effects (defines the element, touches `document`). Keep the import, don't let it be
  tree-shaken: `import "./lib/link-popup/link-popup";` if nothing from it is used.
- SSR (Next.js, Remix, Nuxt ...): import only in the browser, e.g. `useEffect(() => { import("./lib/link-popup/link-popup"); }, [])`.
- React/Vue/...: no wrapper needed, it is framework agnostic.

## API

`linkPopup()` returns the instance of the document (creates it when missing), safe to call at any time.

`filter(context) => boolean`, `context`:

| field         | value                                                                       |
| ------------- | --------------------------------------------------------------------------- |
| `eventType`   | `"hover"` (mouse rests 150ms over the url) or `"click"`                     |
| `url`         | url under the pointer, or `href` of the `<a>`                               |
| `element`     | deepest element under the pointer (also inside open shadow roots)           |
| `anchor`      | real `<a href="http...">` under the pointer, `null` when the url is plain text |
| `pointerType` | `"mouse"`, `"touch"` or `"pen"`                                             |
| `event`       | original `click` (`pointermove` for hover)                                  |
| `rect`        | box of the url, viewport coordinates                                        |

- No filter (`null`, default): the exported `defaultFilter` is used: popup **only on hover**, for plain text urls only,
  real `<a>` navigate, nothing on click with a mouse. Touch screens have no hover, so there it is shown on tap.
  ```js
  function defaultFilter({ eventType, anchor, pointerType }) {
    if (anchor) return false;
    if (eventType === "hover") return true;
    return pointerType !== "mouse"; // click: only tap (touch, pen)
  }
  ```
- Filter defined: it replaces the default, called for all of them (hover and click, text and `<a>`), always check
  `eventType`. Extend the default with `defaultFilter(context) && ...`.
- On click only: `({ eventType, anchor }) => eventType === "click" && anchor === null`. Hover and click: `({ anchor }) => anchor === null`.
- Real `<a>` gets the popup only when the filter returns `true` for it, and still navigates unless the filter calls
  `event.preventDefault()` on its click.
- Popup shown on hover hides itself when the mouse leaves the url and the popup. Shown on click it stays.

```js
const popup = linkPopup();
popup.pattern = /https?:\/\/[^\s"'<>`]+/g; // regex for urls (default)
popup.joinSelector = ".ace_line_group"; // ACE wrap mode: visual lines = one line (default), "" = off
popup.setAttribute("target", "_blank"); // "Open link" opens a new tab (or <link-popup target="_blank"> in html)
popup.show("https://example.com", element.getBoundingClientRect()); // manual (canvas, virtual text ...)
popup.hide();

// after filter allowed it: cancelable, bubbles, composed, detail = filter's context
someElement.addEventListener("link-popup:show", (e) => e.preventDefault()); // not here
```

```css
link-popup::part(popup) { background-color: #333; }
link-popup::part(copy) {}
link-popup::part(open) {}
link-popup::part(highlight) { box-shadow: 0 0 0 2px #1a73e8; } /* box around the url, `display: none` = off */
```

While the popup is visible the url is highlighted with a box (`box-shadow`). It is an element of `<link-popup>`
drawn over the url (top layer, `pointer-events: none`), the page is not modified. One box per line of a wrapped url.
`popup.show(url, rect, pointerX?, eventType?, highlight?)`: `highlight` = boxes to mark, default `[rect]`, `[]` = none.

## Shadow DOM

- Open shadow root: nothing to do.
- Closed shadow root, or a component which wants its own `filter`: put `<link-popup></link-popup>` inside its
  shadow root. One instance per root; an inner instance handles clicks of its root, the document one skips them.

## Facts

- Not shown: CMD/CTRL+click, after a drag (text selection), while text is selected.
- Closes on: click outside, scroll, wheel, touchmove, resize, Escape.
- Trailing `.,;:!?` and an unpaired closing bracket are cut from the url.
- Not detected: urls inside `<input>` / `<textarea>`.
- Uses the native Popover API (top layer); older browsers fall back to `position: fixed` + big `z-index`.
