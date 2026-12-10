// Playground of the demo page (index.html). Plain ES module, loaded by the browser as it is (no build step).
// The component is loaded from the skill itself: skills/link-popup/link-popup.js is generated
// from skills/link-popup/link-popup.ts (xx transpile), the source of truth.
import linkPopup, { defaultFilter } from "../skills/link-popup/link-popup.js";
import vanillaTabs from "./vanilla-tabs.esm.js";
import { show as showToast } from "./toast.js";
import { createQueryParams } from "./queryparams/core/queryParams.js";
import { createLocationStore } from "./queryparams/core/locationStore.js";

// tabs of the page. Which one is open is kept in the url (?t=...), see "State in the url" at the end of the file
const tabs = /** @type {HTMLElement} */ (document.querySelector("[data-vanilla-tabs]"));

const panels = Array.from(tabs.querySelectorAll(":scope > [data-tabs] > div"));

// names of the tabs in the url: id of the panel without "tab-" (try, esm, filter, bundlers, install)
const TAB_NAMES = panels.map((panel) => panel.id.replace(/^tab-/, ""));

vanillaTabs.autoenable();

// The real source of defaultFilter (not a copy which could go stale), shown in the "Default" mode below.
// Generated link-popup.js is indented with 4 spaces, the snippets on the page with 2
const DEFAULT_FILTER_SOURCE = defaultFilter
  .toString()
  .split("\n")
  .map((line) => line.replace(/^( {4})+/, (indent) => " ".repeat(indent.length / 2)))
  .join("\n");

/**
 * Modes of the "When to show the popup" radio group.
 * `filter` is what gets assigned to linkPopup().filter, `code` is the same function shown on the page.
 * `samples`: what happens in the blocks on the right, by their data-kind (see SAMPLE_STATE below):
 *   text - plain text urls, anchor - real <a href>, localhost - plain text block with a localhost url in it
 *
 * @typedef {[state: "on" | "off" | "partial", badge: string]} SampleState
 * @type {Record<string, {
 *   filter: import("../skills/link-popup/link-popup.js").LinkPopupFilter | null,
 *   code: string,
 *   samples: { text: SampleState, anchor: SampleState, localhost: SampleState },
 * }>}
 */
const MODES = {
  default: {
    filter: null,
    code: `// no filter (default):
// - mouse rests 150ms over a url in plain text: popup, it hides itself when the mouse leaves
// - touch screen (no hover there): popup on tap
// - real <a href>: left alone, normal navigation, no popup
// - click with a mouse: nothing
linkPopup().filter = null;

// This is the function used then. It is built in link-popup.js (exported as defaultFilter),
// shown here only to read - no need to assign it to .filter
${DEFAULT_FILTER_SOURCE}`,
    samples: {
      text: ["on", "popup on hover (touch screen: on tap)"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["on", "popup on hover (touch screen: on tap)"],
    },
  },
  click: {
    filter: ({ eventType, anchor }) => eventType === "click" && anchor === null,
    code: `// plain text urls: popup on click instead of hover.
// It stays until click outside, scroll, Escape ...
linkPopup().filter = ({ eventType, anchor }) => {
  return eventType === "click" && anchor === null; // eventType is "click" or "hover"
};`,
    samples: {
      text: ["on", "popup on click"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["on", "popup on click"],
    },
  },
  hover: {
    filter: ({ anchor }) => anchor === null,
    code: `// plain text urls: popup on hover (mouse rests 150ms) and on click.
// Popup shown on hover hides itself when the mouse leaves the url and the popup,
// click on the url "pins" it: then it stays until click outside, scroll, Escape ...
linkPopup().filter = ({ eventType, anchor }) => {
  return anchor === null; // for both: "click" and "hover"
};`,
    samples: {
      text: ["on", "popup on hover and click"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["on", "popup on hover and click"],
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
    code: `// special case: popup on click also for real <a href="http..."> INSTEAD of navigation.
// A real link is touched only when the filter returns true for it (context.anchor is that <a>),
// and it still navigates unless the filter calls event.preventDefault() on its click.
linkPopup().filter = ({ eventType, anchor, event }) => {
  if (eventType === "hover") {
    return false; // nothing on hover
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
  localhost: {
    filter: (context) => defaultFilter(context) && !/localhost|127\.0\.0\.1/.test(context.url),
    code: `import linkPopup, { defaultFilter } from "/js/link-popup.js";

// the default behaviour, but skip some urls
linkPopup().filter = (context) => {
  return defaultFilter(context) && !/localhost|127\\.0\\.0\\.1/.test(context.url);
};`,
    samples: {
      text: ["on", "popup on hover (touch screen: on tap)"],
      anchor: ["off", "navigates, no popup"],
      localhost: ["partial", "popup on hover, except the localhost url"],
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
      return ["on", "own instance: popup on hover (touch screen: on tap)"];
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

form.addEventListener("submit", (e) => e.preventDefault());

/*
 * State in the url: open tab, radio and checkboxes of the playground - reload and a shared link restore them.
 *   ?t=install&m=click&b=1&l=1&h=1   (defaults are never written: the plain url is the first tab, no filter ...)
 * The url is the state: controls only write to it, render() puts it on the page.
 */
const store = createLocationStore(
  createQueryParams(
    {
      tab: {
        default: TAB_NAMES[0],
        key: "t",
        // back button of the browser returns to the previous tab
        history: "push",
        encode: (value) => value,
        decode: (value) => (TAB_NAMES.includes(value) ? value : TAB_NAMES[0]),
      },
      mode: {
        default: "default",
        key: "m",
        encode: (value) => value,
        decode: (value) => (Object.hasOwn(MODES, value) ? value : "default"),
      },
      blank: {
        default: false,
        key: "b",
        encode: (value) => (value ? "1" : "0"),
        decode: (value) => value === "1",
      },
      look: {
        default: false,
        key: "l",
        encode: (value) => (value ? "1" : "0"),
        decode: (value) => value === "1",
      },
      highlight: {
        default: false,
        key: "h",
        encode: (value) => (value ? "1" : "0"),
        decode: (value) => value === "1",
      },
    },
    undefined,
    { onError: console.warn },
  ),
);

/** url -> page: controls, popup options, open tab */
function render() {
  const params = store.getParams();

  const radio = /** @type {HTMLInputElement | null} */ (form.querySelector(`input[name="mode"][value="${params.mode}"]`));

  if (radio) {
    radio.checked = true;
  }

  form.elements.namedItem("blank").checked = params.blank;
  form.elements.namedItem("look").checked = params.look;
  form.elements.namedItem("highlight").checked = params.highlight;

  apply();

  const index = TAB_NAMES.indexOf(params.tab);

  if (!panels[index].classList.contains("active")) {
    vanillaTabs.activeByIndex(tabs, index);
  }
}

// controls -> url (one change of the url for the whole form)
form.addEventListener("change", () => {
  const data = new FormData(form);

  store.setParams({
    mode: String(data.get("mode")),
    blank: data.has("blank"),
    look: data.has("look"),
    highlight: data.has("highlight"),
  });
});

// tab picked by the user -> url. The initial activation (previousIndex -1) is not a choice of the user
document.addEventListener("vanilla-tabs:change", (e) => {
  if (e.detail.parent === tabs && e.detail.previousIndex !== -1) {
    store.setParam("tab", TAB_NAMES[e.detail.index]);
  }
});

// links to a tab elsewhere on the page: <a href="?t=install" data-tab="install">
document.addEventListener("click", (e) => {
  const link = /** @type {Element} */ (e.target).closest?.("a[data-tab]");

  if (link instanceof HTMLAnchorElement && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    store.setParam("tab", link.dataset.tab || TAB_NAMES[0]);
  }
});

// "Install the agent skill" tab: install command in a read-only input, the whole text selected on focus / click
document.addEventListener("focusin", (e) => {
  const input = /** @type {Element} */ (e.target);
  if (input instanceof HTMLInputElement && input.matches(".skill-list input")) input.select();
});

// copy button next to the command: "copied" tooltip above the pressed button
// (one tooltip for all buttons, anchored to the pressed one through showPopover({ source }))
const copied = /** @type {HTMLElement} */ (document.getElementById("skill-copied"));
/** @type {ReturnType<typeof setTimeout> | undefined} */
let hideCopied;
document.addEventListener("click", async (e) => {
  const button = /** @type {Element} */ (e.target).closest?.(".skill-list button.copy");
  if (!(button instanceof HTMLButtonElement)) return;
  await navigator.clipboard.writeText(button.dataset.copy || "");
  clearTimeout(hideCopied);
  copied.hidePopover(); // shown at another button: show again, anchored to this one
  // @ts-ignore - { source } of showPopover(): Chrome 135+, not in every TS DOM lib yet
  copied.showPopover({ source: button });
  hideCopied = setTimeout(() => copied.hidePopover(), 1200);
});

// "Install globally (-g)" checkbox: adds / removes -g at the end of every "npx skills add ..." of the tab
// (the editor, the inputs and what their copy buttons copy)
const SKILL_CMD = "npx skills add stopsopa/link-popup";
/** @param {string} text @param {boolean} global */
const withGlobal = (text, global) =>
  text
    .split("\n")
    .map((line) => {
      if (!line.includes(SKILL_CMD)) return line;
      const bare = line.replace(/ -g\s*$/, "");
      return global ? bare + " -g" : bare;
    })
    .join("\n");
document.getElementById("skill-global")?.addEventListener("change", (e) => {
  const global = /** @type {HTMLInputElement} */ (e.target).checked;
  const editor = /** @type {any} */ (document.getElementById("skill-install"));
  if (editor) editor.value = withGlobal(editor.value || "", global);
  document.querySelectorAll("input[data-skill-cmd]").forEach((node) => {
    const input = /** @type {HTMLInputElement} */ (node);
    input.value = withGlobal(input.value, global);
    input.size = input.value.length;
    const button = /** @type {HTMLButtonElement | null} */ (input.nextElementSibling);
    if (button?.dataset.copy) button.dataset.copy = withGlobal(button.dataset.copy, global);
  });
});

store.subscribe(render); // also browser back / forward

render();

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
      <p>Closed shadow root with its own &lt;link-popup&gt;: https://github.com/stopsopa/link-popup/tree/main/skills/link-popup</p>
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
