# link-popup

**👉 Demo: https://stopsopa.github.io/link-popup/**

`<link-popup>` web component: click any `http(s)://` url on the page, also in plain text, `<pre>`, an ACE editor or
shadow DOM, and get a small **Copy | Open link** popup above it. One ES module, no dependencies, any framework.

```html
<script type="module" src="/js/link-popup.js"></script>
```

It is also an agent skill which teaches your coding agent to add it to your project:
[\_skill/link-popup/](_skill/link-popup/) ([SKILL.md](_skill/link-popup/SKILL.md),
[link-popup.ts](_skill/link-popup/link-popup.ts) + generated `.js` and `.d.ts`).

# Install the skill

```sh
# in your project (asks for which agents)
npx skills add stopsopa/link-popup

# globally (all your projects), for Claude Code, no questions
npx skills add stopsopa/link-popup --skill link-popup --global --agent claude-code --yes

# later: get the newest version
npx skills update link-popup
```

Example prompt:

```
Use link-popup skill to make urls in our docs pages clickable: popup on click for plain text urls,
also for real links inside .comment elements, never for localhost urls.
```

# Development

Node 24+ (runs `.ts` directly, native type stripping), pnpm, [xx](https://github.com/stopsopa/xx).

```sh
pnpm install
xx dev         # http://localhost:7712/  node --watch server.ts + transpile of the skill in watch mode
xx transpile   # _skill/link-popup/link-popup.ts -> link-popup.js + link-popup.d.ts (commit both)
xx type        # typecheck
```

`_skill/link-popup/link-popup.ts` is the source of truth, the demo page loads the generated `.js` from there.
Push to `main` publishes the demo to GitHub Pages ([.github/workflows/pages.yml](.github/workflows/pages.yml)).

License: GPL-2.0-only
