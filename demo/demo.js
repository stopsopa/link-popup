// Playground of the demo page (index.html). Plain ES module, loaded by the browser as it is (no build step).
// The component is loaded from the skill itself: _skill/link-popup/link-popup.js is generated
// from _skill/link-popup/link-popup.ts (xx transpile), the source of truth.
import linkPopup from "../_skill/link-popup/link-popup.js";
import vanillaTabs from "./vanilla-tabs.esm.js";
import { show as showToast } from "./toast.js";

// tabs of the page: the hash of the url names the open tab, so every tab can be linked to and reload keeps it:
// #try, #esm, #filter, #bundlers, #install = id of the panel without "tab-".
// The hash never equals an id on purpose: the browser would scroll to that element and hide the header.
const tabs = /** @type {HTMLElement} */ (document.querySelector("[data-vanilla-tabs]"));

const panels = Array.from(tabs.querySelectorAll(":scope > [data-tabs] > div"));

const hashOf = (/** @type {Element} */ panel) => `#${panel.id.replace(/^tab-/, "")}`;

/** opens the tab named by the hash (when there is such tab) */
function openFromHash() {
  const index = panels.findIndex((panel) => hashOf(panel) === location.hash);

  if (index !== -1) {
    vanillaTabs.activeByIndex(tabs, index);
  }
}

// only changes made by the user: the initial tab leaves the url alone
document.addEventListener("vanilla-tabs:change", (e) => {
  if (e.detail.parent === tabs && e.detail.previousIndex !== -1) {
    history.replaceState(null, "", hashOf(e.detail.tab));
  }
});

vanillaTabs.autoenable();

openFromHash();

// links to tabs elsewhere on the page (e.g. "Install the skill" in the header)
window.addEventListener("hashchange", openFromHash);

/**
 * Modes of the "When to show the popup" radio group.
 * `filter` is what gets assigned to linkPopup().filter, `code` is the same function shown on the page.
 * `samples`: what happens in the blocks on the right, by their data-kind (see SAMPLE_STATE below):
 *   text - plain text urls, anchor - real <a href>, localhost - plain text block with a localhost url in it
 *
 * @typedef {[state: "on" | "off" | "partial", badge: string]} SampleState
 * @type {Record<string, {
 *   filter: import("../_skill/link-popup/link-popup.js").LinkPopupFilter | null,
 *   code: string,
 *   samples: { text: SampleState, anchor: SampleState, localhost: SampleState },
 * }>}
 */
const MODES = {
  default: {
    filter: null,
    code: `// no filter (default):
// - click on a url in plain text: popup
// - click on a real <a href>: normal navigation, no popup
// - hover: nothing
linkPopup().filter = null;`,
    samples: {
      text: ["on", "popup on click"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["on", "popup on click"],
    },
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
    samples: {
      text: ["on", "popup on click"],
      anchor: ["on", "popup instead of navigation"],
      localhost: ["on", "popup on click"],
    },
  },
  hover: {
    filter: ({ anchor }) => anchor === null,
    code: `// plain text urls: popup on hover (mouse rests 150ms) and on click.
// Popup shown on hover hides itself when the mouse leaves the url and the popup.
linkPopup().filter = ({ eventType, anchor }) => {
  return anchor === null; // eventType is "click" or "hover"
};`,
    samples: {
      text: ["on", "popup on hover and click"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["on", "popup on hover and click"],
    },
  },
  localhost: {
    filter: ({ eventType, url, anchor }) => eventType === "click" && anchor === null && !/localhost|127\.0\.0\.1/.test(url),
    code: `// skip some urls
linkPopup().filter = ({ eventType, url, anchor }) => {
  return eventType === "click" && anchor === null && !/localhost|127\\.0\\.0\\.1/.test(url);
};`,
    samples: {
      text: ["on", "popup on click"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["partial", "popup on click, except the localhost url"],
    },
  },
};

const popup = linkPopup();

const form = /** @type {HTMLFormElement} */ (document.getElementById("controls"));
const activeFilter = /** @type {any} */ (document.getElementById("active-filter"));

// "Custom look of the popup" and "Custom highlight of the url" checkboxes: css of the ticked ones is both shown
// on the page (one editor) and applied (one source, they can't differ).
// The popup and the box around the url live in a shadow root, ::part() is the way to style them from outside
const CUSTOM_LOOK_CSS = `link-popup::part(popup) {
  background-color: #1a73e8;
  border-radius: 18px;
  padding: 8px 14px;
  box-shadow: 0 4px 14px rgb(0 0 0 / 25%);
}

/* the "Copy" button and the "Open link" link */
link-popup::part(copy),
link-popup::part(open) {
  font-weight: 600;
}`;

const CUSTOM_HIGHLIGHT_CSS = `/* box around the url the popup belongs to (one per line of a wrapped url) */
link-popup::part(highlight) {
  border-radius: 6px;
  background-color: rgb(249 171 0 / 15%);
  box-shadow:
    0 0 0 2px #f9ab00,
    0 0 0 6px rgb(249 171 0 / 25%);
}

/* or no box at all:
link-popup::part(highlight) {
  display: none;
}
*/`;

const customLook = /** @type {HTMLElement} */ (document.getElementById("custom-look"));
const customLookCss = /** @type {any} */ (document.getElementById("custom-look-css"));

const customLookStyle = document.createElement("style");

// blocks on the right: each gets a badge, filled for the current mode by apply()
const samples = Array.from(document.querySelectorAll(".samples .sample[data-kind]"));

for (const sample of samples) {
  const badge = document.createElement("span");
  badge.className = "state";
  sample.querySelector(".label")?.append(badge);
}

/** @returns {SampleState} */
function sampleState(/** @type {typeof MODES[string]} */ mode, /** @type {string | undefined} */ kind) {
  switch (kind) {
    case "anchor":
      return mode.samples.anchor;
    case "text-localhost":
      return mode.samples.localhost;
    case "own":
      // closed shadow root has its own <link-popup> with default rules - the mode doesn't apply there
      return ["on", "own instance: popup on click"];
    default:
      return mode.samples.text;
  }
}

function apply() {
  const data = new FormData(form);

  const mode = MODES[String(data.get("mode"))] || MODES.default;

  popup.filter = mode.filter;

  for (const sample of samples) {
    const [state, text] = sampleState(mode, /** @type {HTMLElement} */ (sample).dataset.kind);

    sample.setAttribute("data-state", state);

    const badge = sample.querySelector(".state");

    if (badge) {
      badge.textContent = text;
    }
  }

  // <ace-editor>: assigning .value is safe at any time, also before the editor is initialized
  activeFilter.value = mode.code;

  if (data.get("blank")) {
    popup.setAttribute("target", "_blank");
  } else {
    popup.removeAttribute("target");
  }

  // css of the ticked checkboxes, the editor is visible when at least one is ticked
  const css = [data.get("look") ? CUSTOM_LOOK_CSS : "", data.get("highlight") ? CUSTOM_HIGHLIGHT_CSS : ""]
    .filter(Boolean)
    .join("\n\n");

  customLook.hidden = css === "";

  customLookCss.value = css;

  customLookStyle.textContent = css;

  if (css) {
    document.head.append(customLookStyle);
  } else {
    customLookStyle.remove();
  }
}

form.addEventListener("change", apply);

form.addEventListener("submit", (e) => e.preventDefault());

apply();

// every popup about to be shown (after filter allowed it) - also from the closed shadow root below
document.addEventListener("link-popup:show", (e) => {
  const { eventType, url, anchor, element } = e.detail;

  // built from DOM nodes and textContent: the url comes from the page, never insert it as html
  const title = document.createElement("div");
  title.className = "event-toast-title";
  title.textContent = "link-popup:show";

  const details = document.createElement("pre");
  details.className = "event-toast";
  details.textContent = [
    `eventType : ${eventType}`,
    `url       : ${url}`,
    `anchor    : ${anchor ? "<a> (real link)" : "null (plain text)"}`,
    `element   : <${element.tagName.toLowerCase()}${element.className ? ` class="${element.className}"` : ""}>`,
  ].join("\n");

  const message = document.createElement("div");
  message.append(title, details);

  // one toast, updated in place by every next event (key), in the top right corner of the viewport
  showToast({
    key: "link-popup-show",
    message,
    intent: "primary",
    position: "top-right",
    timeout: 6000,
  });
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
