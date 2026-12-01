# Online Tools

Small tools that run in your browser. Static site: plain HTML, JavaScript and Tailwind (CDN). No backend, no database, no build step.

Live: https://beligh-hamdi.github.io/tools/

## Tools

| Tool | What it does |
|---|---|
| [Copy Paste Online](copy-paste-online/) | Paste text or code, get a shareable link and a short code. |

## Copy Paste Online

- The text is compressed (`CompressionStream`, deflate) and stored in the URL fragment (`#...`). The fragment is never sent to a server, so the long link is private.
- Code view with line numbers and syntax highlighting (JavaScript, Java, Python, HTML, CSS, JSON, SQL, Shell). The language is saved in the link.
- Open a code: paste a long code, a link, or a short code into the "Open a code" box.
- **Short codes** use [is.gd](https://is.gd): the code is the alias (`is.gd/abc123` gives `abc123`). is.gd stores the link, so the text is **not private** once shortened. The page asks permission the first time.
  - Short codes only work when the site is online. `localhost` links are rejected by is.gd, so locally you get the long link.
  - TinyURL is not used: its free endpoint is gone and its API needs a secret token.

## Project structure

```
index.html                 hub: search and list of tools
copy-paste-online/         the Copy Paste tool
css/style.css              code view and syntax colours (the rest is Tailwind)
js/tailwind.config.js      Tailwind theme (colours, fonts)
js/tools.js                list of tools shown on the hub
js/hub.js                  hub search and rendering
js/copy-paste.js           Copy Paste logic
js/icons.js                Heroicons as inline SVG (generated from img/icons/)
img/                       favicon and Heroicons SVG files
```

## Run locally

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

Then visit http://localhost:8000/. Internet is needed for the Tailwind CDN.

## Add a tool

1. Create `<id>/index.html` (copy `copy-paste-online/index.html` as a starting point).
2. Add an entry to `js/tools.js`:
   ```js
   { id: 'json-formatter', name: 'JSON Formatter', icon: 'code-bracket',
     description: 'Format and validate JSON.', tags: ['json', 'dev'] }
   ```
   `icon` is any name in `js/icons.js`.

## Add an icon

Download the SVG from [Heroicons](https://heroicons.com) (v2, outline) into `img/icons/`, then regenerate `js/icons.js` so it contains the new icon. Use it with `<i data-icon="name" class="size-4"></i>`.

## Deploy (GitHub Pages)

Push to GitHub, then **Settings → Pages → Deploy from a branch → `main` / `(root)`**. All paths are relative, so it works under `https://<user>.github.io/<repo>/`.

## Credits

Icons: [Heroicons](https://heroicons.com) by Tailwind Labs (MIT). Styling: [Tailwind CSS](https://tailwindcss.com).
