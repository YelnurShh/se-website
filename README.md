# Shakhar Yelnur — personal website

Personal website for KBTU Software Engineering, TSIS #01. A static, multi-page site in a light
"paper and ink" sketchbook style, available in Kazakh, Russian and English (switchable on every page).

- No frameworks, no build step, no runtime dependencies: plain HTML, CSS and JavaScript ES modules.
- Hosting: InfinityFree free subdomain over HTTPS (subdomain not chosen yet).
- Repository: https://github.com/YelnurShh/yelnur-website

## Run locally

Requires Node.js 20 or newer.

```sh
npm run serve          # http://127.0.0.1:8080/  (PORT=3000 npm run serve to change the port)
npm test               # node --test tests/*.test.mjs  (tests are added in iteration 2)
```

Opening the HTML files directly with `file://` shows the Kazakh text, but language switching needs
the server because the dictionaries are loaded with `fetch`.

## Structure

```
index.html  education.html  life.html  projects.html  plans.html  contact.html  404.html
assets/css/style.css        one stylesheet, custom properties, mobile-first
assets/js/main.js           entry module (loaded by every page)
assets/js/i18n.js           language switching (JSON dictionaries, localStorage, ?lang=)
assets/js/nav.js            current-page marker, mobile menu
assets/js/contact.js        form validation + GitHub issue URL builder
content/i18n/kk.json ru.json en.json   all visible text, same keys in every file
scripts/serve.mjs           local static server (node:http only)
.htaccess                   HTTPS redirect, UTF-8, caching, 404 page
docs/                       requirements, design, privacy, diagrams (not deployed)
```

## How languages work

Each translatable element has `data-i18n="section.key"` (text) or
`data-i18n-attr="aria-label:section.key; placeholder:section.key"` (attributes). The HTML already contains
the Kazakh text, so the page is readable even without JavaScript.

On load, `i18n.js` picks the language from `?lang=` → `localStorage["lang"]` → browser language → Kazakh,
fetches `content/i18n/<lang>.json` and fills every marked element with `textContent` (never `innerHTML`).
It also sets `<html lang>`, the page title and the meta description (`meta.<page>.*`, where `<page>` is
`<body data-page>`). If a dictionary fails to load, the Kazakh version is used and a short notice is shown.

## Contact form

The form (name — optional, topic, message) is validated in the browser. When it is valid, a new tab opens
`https://github.com/YelnurShh/yelnur-website/issues/new` with the title and body URL-encoded and
length-limited. The visitor reviews and submits the issue from their own GitHub account. The site stores
and sends nothing. GitHub issues are public — the form warns about that.

## Deploy (InfinityFree)

Upload these files to `htdocs/`: all `*.html`, `.htaccess`, `assets/`, `content/`.
Do not upload `docs/`, `tests/`, `scripts/`, `node_modules/`, `package.json` or Markdown files.
Then open the site with `http://` and check that it redirects to `https://`.

## License

MIT — see [LICENSE](LICENSE).
