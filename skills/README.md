# link-popup

`<link-popup>` web component: click on any `http(s)://` url on the page (plain text, `<pre>`, ACE editor, content of
other web components) shows a small popup above it with **Copy** and **Open link**.

Self contained: one file, no dependencies, own css in shadow root. It doesn't modify the DOM it works on and doesn't
add listeners to it - it only listens (capture phase) on the root it lives in. So it is framework agnostic
(works with React, Vue, plain html ...).

## Files

| file            | purpose                                                         |
| --------------- | --------------------------------------------------------------- |
| `link-popup.ts` | source                                                          |
| `link-popup.js` | transpiled ESM, this one is loaded by the browser (generated)   |
| `README.md`     | this file                                                       |

To use in another project copy `link-popup.ts` (and transpile it there) or the generated `link-popup.js`.


## Setup

```html
<script type="module" src="/js/mobileLinks/link-popup.js"></script>
```

That is all. The module defines `<link-popup>` and appends one instance at the end of `<body>`.
Or from another module: `import "/js/mobileLinks/link-popup.js";`

## Deciding when to show: `filter`

```js
import linkPopup from "/js/mobileLinks/link-popup.js";

linkPopup().filter = ({ eventType, url, element, anchor, event, rect }) => {
  return true; // show popup
  return false; // don't show
};
```

| field     | value                                                                     |
| --------- | ------------------------------------------------------------------------- |
| `eventType` | `"click"` or `"hover"` (see "Hover" below)                              |
| `url`     | url found under the pointer (or `href` of the clicked `<a>`)              |
| `element` | deepest clicked element (also inside open shadow roots)                   |
| `anchor`  | clicked real `<a href="http...">`, `null` when url was found in text      |
| `event`   | original click event                                                      |
| `rect`    | box of the clicked url, viewport coordinates                              |

- `filter` not defined: popup is shown for urls in plain text, not shown for real `<a>` (they just navigate).
- `filter` defined: it is called for both. To show the popup **instead of** navigation of `<a>`:

  ```js
  linkPopup().filter = ({ anchor, event }) => {
    if (anchor) {
      event.preventDefault(); // stop navigation
    }
    return true;
  };
  ```

`linkPopup()` returns the instance of the document (creates it when missing), so it can be called at any moment.

### Hover

The same `filter` is called also when the mouse rests (150ms) over a url, then `eventType` is `"hover"`
and `event` is the `pointermove` event.

```js
linkPopup().filter = ({ eventType, anchor }) => {
  if (eventType === "hover") {
    return anchor === null; // show on hover for plain text urls
  }
  return false; // nothing on click
};
```

- `filter` not defined: no popup on hover (and no search for urls on mouse move at all).
- Popup shown on hover hides automatically when the mouse leaves the url and the popup
  (250ms to come back, moving from the url to the popup is safe).
- Clicking the hovered url doesn't close its popup. If `filter` allows `"click"` too, the click "pins" it:
  from then it stays until click outside, scroll, Escape ...
- Only real mouse hovers (no touch), not while a button is pressed (selecting text).
- `popup.show(url, rect, pointerX, "hover")` - manual show with automatic hide.

### Event (alternative to `filter`)

After `filter` allowed it, cancelable `link-popup:show` event is dispatched on the clicked element
(`bubbles`, `composed`, `detail` is the same object as the argument of `filter`). `preventDefault()` = don't show.
Good for a component which wants to switch the popup off only for itself:

```js
myElement.addEventListener("link-popup:show", (e) => e.preventDefault());
```

## Other options

```js
const popup = linkPopup();

popup.pattern = /https?:\/\/[^\s"'<>`]+/g; // regex used to find urls (this is the default)
popup.joinSelector = ".ace_line_group"; // see "ACE editor" (this is the default), "" to switch off
popup.show("https://example.com", element.getBoundingClientRect()); // show manually
popup.hide();
```

`show(url, rect, pointerX?, eventType?, highlight?)` - `highlight` is the list of boxes to highlight
(see "Highlight of the url"), default `[rect]`, `[]` for none.

```html
<!-- "Open link" opens new tab -->
<link-popup target="_blank"></link-popup>
```

If the page has its own `<link-popup>` in html the module doesn't append another one.

Trailing `. , ; : ! ?` and a closing bracket without its pair are cut from the found url
(`(see https://example.com/a).` -> `https://example.com/a`).

Popup closes on: click outside, scroll, wheel, touchmove, resize, Escape.
Popup is not shown: with CMD/CTRL pressed, after drag (selecting text), when some text is selected.

## Highlight of the url

For as long as the popup is visible, the url it belongs to is marked with a box (`box-shadow`).

The DOM of the page is not modified for that too: the box is an element of `<link-popup>` itself (in its shadow root),
drawn over the url in the top layer with `pointer-events: none`. Its position comes from the `Range` of the found url,
so it works everywhere the popup does (ACE editor, open and closed shadow roots, real `<a>`).

- url split into many `<span>`s gets one box, url wrapped to many lines gets one box per line
- part of the url scrolled out of an `overflow: hidden | auto | scroll` ancestor is not highlighted
- the box doesn't follow the text: it disappears together with the popup (scroll, resize, click outside ...)

## Styling

```css
link-popup::part(popup) {
  background-color: #333;
}
link-popup::part(copy) {
}
link-popup::part(open) {
}
/* box around the url, one element per line of the url */
link-popup::part(highlight) {
  border-radius: 6px;
  box-shadow: 0 0 0 2px #1a73e8;
}
/* or switch it off */
link-popup::part(highlight) {
  display: none;
}
```

A `<link-popup>` living inside of a shadow root is styled by the css of that shadow root.

## Inside other web components

| case                                 | what to do                                              |
| ------------------------------------ | ------------------------------------------------------- |
| component without shadow root        | nothing                                                 |
| shadow root `mode: "open"`           | nothing                                                 |
| shadow root `mode: "closed"`         | put `<link-popup>` inside of that shadow root           |
| component wants own `filter`/options | put `<link-popup>` inside of its shadow root (any mode) |

Why: the instance from `<body>` listens on `document` and reads the real target from `event.composedPath()`,
which includes the content of open shadow roots. Closed shadow roots are hidden from it - only code living inside
can see them. An instance of `<link-popup>` always watches the root it lives in (`getRootNode()`).

```js
import "/js/mobileLinks/link-popup.js";

class MyEditor extends HTMLElement {
  constructor() {
    super();

    const shadow = this.attachShadow({ mode: "closed" });

    shadow.innerHTML = `
      <div class="editor"></div>
      <link-popup></link-popup>
    `;

    // optional - own rules only for this component
    shadow.querySelector("link-popup").filter = ({ url }) => !url.includes("localhost");
  }
}
```

Rules:

- one instance per root, a second one in the same root stays passive
- click inside of a shadow root which has its own `<link-popup>` is handled only by that inner instance
  (instance from `<body>` skips it), so there is never a double popup
- popup is rendered in the top layer (native popover), so it is not clipped by `overflow: hidden` of the host

## ACE editor

Works without any ACE specific code on the page: ACE renders visible lines as normal text in the DOM
(also inside of a web component wrapping ACE - see the table above).

In wrap mode ACE renders one logical line as `.ace_line_group` with many visual lines inside. `joinSelector`
(default `.ace_line_group`) tells the component to treat such group as one line, so a long url
wrapped to many visual lines is found whole.

For renderers where the url is not in the DOM at all (canvas, virtual text) find the url yourself and call
`linkPopup().show(url, rect)`.

## Limitations

- urls inside `<input>` / `<textarea>` are not detected (no text nodes there)
- an element containing the url, which is smaller than its overflowing text **and** has `pointer-events: none`,
  can be missed
- without native Popover API (old browsers) popup falls back to `position: fixed` with big `z-index`
