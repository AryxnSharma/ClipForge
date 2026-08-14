# Clipforge — Thumbnail Studio

A Vite + React project containing the Clipforge Thumbnail Studio UI and editing engine.

## Run locally

```bash
npm install
npm run dev
```

## Build for production

```bash
npm run build
npm run preview
```

### Structure

- `index.html` — Vite entry document
- `src/App.jsx` — Clipforge application shell / UI markup
- `src/app.js` — existing Clipforge editing engine and interactions
- `src/App.css` — existing Clipforge styling and responsive layout
- `src/main.jsx` — React entry point
- `public/` — public static assets

The UI, editing behavior, custom font import, Bloom effect, shape tools, project save/load, autosave, command palette, export, and mobile layout are preserved from the supplied Clipforge version.

> `node_modules/` is intentionally not included. Run `npm install` once after extracting the project.
