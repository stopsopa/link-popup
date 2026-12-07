/**
 * Local server of the demo page (the same files GitHub Pages publishes, see .github/workflows/pages.yml).
 *
 *   xx dev       node --watch server.ts  (+ transpile of the skill in watch mode)
 *   xx server    node server.ts
 *
 * Runs straight from .ts: native type stripping of node, nothing to compile.
 * Port: env var PORT, default 7712.
 */
import path from "node:path";
import express from "express";

const root = import.meta.dirname;

const port = Number(process.env.PORT || 7712);

const app = express();

// dev server: always the fresh file (link-popup.js is regenerated while you work)
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// not part of the published site
app.use(["/node_modules", "/__linked", "/.git"], (_req, res) => {
  res.status(404).end();
});

app.use(express.static(root, { etag: false, dotfiles: "ignore" }));

app.listen(port, "127.0.0.1", (error?: Error) => {
  if (error) {
    throw error;
  }

  console.log(`\n  demo: http://localhost:${port}/\n  root: ${path.relative(process.cwd(), root) || "."}\n`);
});
