// Playground of the demo page (index.html). Plain ES module, loaded by the browser as it is (no build step).
// The component is loaded from the skill itself: _skill/link-popup/link-popup.js is generated
// from _skill/link-popup/link-popup.ts (xx transpile), the source of truth.
import linkPopup from "../_skill/link-popup/link-popup.js";

/**
 * Modes of the "When to show the popup" radio group.
 * `filter` is what gets assigned to linkPopup().filter, `code` is the same function shown on the page.
 *
 * @type {Record<string, { filter: import("../_skill/link-popup/link-popup.js").LinkPopupFilter | null, code: string }>}
 */
const MODES = {
  default: {
    filter: null,
    code: `// no filter (default):
// - click on a url in plain text: popup
// - click on a real <a href>: normal navigation, no popup
// - hover: nothing
linkPopup().filter = null;`,
  },
  anchors: {
    filter: ({ eventType, anchor, event }) => {
      if (eventType === "hover") {
        return false;
      }
      if (anchor) {
        event.preventDefault(); // stop navigation of the real <a>
      }
      return true;
    },
    code: `// popup also for real <a href="http..."> instead of navigation
linkPopup().filter = ({ eventType, anchor, event }) => {
  if (eventType === "hover") {
    return false; // with a filter defined it is called on hover too
  }
  if (anchor) {
    event.preventDefault(); // stop navigation of the real <a>
  }
  return true;
};`,
  },
  hover: {
    filter: ({ anchor }) => anchor === null,
    code: `// plain text urls: popup on hover (mouse rests 150ms) and on click.
// Popup shown on hover hides itself when the mouse leaves the url and the popup.
linkPopup().filter = ({ eventType, anchor }) => {
  return anchor === null; // eventType is "click" or "hover"
};`,
  },
  localhost: {
    filter: ({ eventType, url, anchor }) => eventType === "click" && anchor === null && !/localhost|127\.0\.0\.1/.test(url),
    code: `// skip some urls
linkPopup().filter = ({ eventType, url, anchor }) => {
  return eventType === "click" && anchor === null && !/localhost|127\\.0\\.0\\.1/.test(url);
};`,
  },
};

const popup = linkPopup();

const form = /** @type {HTMLFormElement} */ (document.getElementById("controls"));
const activeFilter = /** @type {any} */ (document.getElementById("active-filter"));
const log = /** @type {HTMLElement} */ (document.getElementById("log"));

function apply() {
  const data = new FormData(form);

  const mode = MODES[String(data.get("mode"))] || MODES.default;

  popup.filter = mode.filter;

  // <ace-editor>: assigning .value is safe at any time, also before the editor is initialized
  activeFilter.value = mode.code;

  if (data.get("blank")) {
    popup.setAttribute("target", "_blank");
  } else {
    popup.removeAttribute("target");
  }

  document.documentElement.classList.toggle("custom-look", Boolean(data.get("look")));
}

form.addEventListener("change", apply);

form.addEventListener("submit", (e) => e.preventDefault());

apply();

// every popup about to be shown (after filter allowed it) - also from the closed shadow root below
document.addEventListener("link-popup:show", (e) => {
  const { eventType, url, anchor, element } = e.detail;

  log.textContent = [
    `eventType : ${eventType}`,
    `url       : ${url}`,
    `anchor    : ${anchor ? "<a> (real link)" : "null (plain text)"}`,
    `element   : <${element.tagName.toLowerCase()}${element.className ? ` class="${element.className}"` : ""}>`,
  ].join("\n");
});

// content of a CLOSED shadow root is invisible to the <link-popup> of the document,
// so the component carries its own instance inside (it uses the default rules, not the mode chosen above)
class ClosedCard extends HTMLElement {
  constructor() {
    super();

    const shadow = this.attachShadow({ mode: "closed" });

    shadow.innerHTML = `
      <style>
        p { margin: 0; }
        em { color: #5f6368; font-style: normal; font-size: 13px; }
      </style>
      <p>Closed shadow root with its own &lt;link-popup&gt;: https://github.com/stopsopa/link-popup/tree/main/_skill/link-popup</p>
      <em>(it has its own instance, so the mode chosen on the left doesn't apply here)</em>
      <link-popup></link-popup>
    `;
  }
}

// OPEN shadow root: nothing to do, the <link-popup> of the document sees inside through event.composedPath()
class OpenCard extends HTMLElement {
  constructor() {
    super();

    const shadow = this.attachShadow({ mode: "open" });

    shadow.innerHTML = `<p style="margin:0">Open shadow root, no extra setup: https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM</p>`;
  }
}

customElements.define("closed-card", ClosedCard);
customElements.define("open-card", OpenCard);
