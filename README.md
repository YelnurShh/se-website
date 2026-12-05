# Shakhar Yelnur — personal website

Personal website for KBTU Software Engineering, TSIS #01. A static, multi-page site in a light
"paper and ink" sketchbook style, available in Kazakh, Russian and English (switchable on every page).

- No frameworks, no build step, no runtime dependencies: plain HTML, CSS and JavaScript ES modules.
- Hosting: InfinityFree free subdomain over HTTPS: https://sh-yelnur.infinityfreeapp.com/
- Repository: https://github.com/YelnurShh/se-website

## Run locally

Requires Node.js 20 or newer.

```sh
npm run serve          # http://127.0.0.1:8080/  (PORT=3000 npm run serve to change the port)
npm test               # unit + static tests: node --test tests/*.test.mjs
npm run test:e2e       # browser tests (Playwright; starts scripts/serve.mjs itself)
```

The browser tests need Playwright, which is not a dependency of this repository (`package.json` has none).
The test script loads it like this:

- if the environment variable `PLAYWRIGHT_MODULE` is set, from that file (path or `file:` URL of a Playwright
  `index.mjs`), for example
  `PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs npm run test:e2e`;
- otherwise with a normal `import('playwright')`, so a Playwright package that Node can resolve (for example
  installed globally or in a parent folder) is used.

No local path is stored in the repository. Other variables (`BASE_URL`, `BROWSERS`, `SHOT_DIR`,
`CHROMIUM_EXECUTABLE`) are described at the top of `tests/e2e/site.e2e.mjs` and in `docs/testing.md`.

Opening the HTML files directly with `file://` shows the English text, but language switching needs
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
tests/                      unit + static tests (*.test.mjs), browser tests (e2e/site.e2e.mjs)
.htaccess                   HTTPS redirect, UTF-8, caching, 404 page
docs/                       requirements, design, privacy, diagrams (not deployed)
```

## How languages work

Each translatable element has `data-i18n="section.key"` (text) or
`data-i18n-attr="aria-label:section.key; placeholder:section.key"` (attributes). The HTML already contains
the English text, so the page is readable even without JavaScript.

On load, `i18n.js` picks the language from `?lang=` → `localStorage["lang"]` → English (the default for every
new visitor, whatever the browser language; owner decision after the review of the deployed site),
fetches `content/i18n/<lang>.json` and fills every marked element with `textContent` (never `innerHTML`).
`assets/js/lang-boot.js` (a tiny classic script in `<head>`) hides the page until a chosen Kazakh or Russian
language has been applied, so the English text never flashes on page change (3 s failsafe).
It also sets `<html lang>`, the page title and the meta description (`meta.<page>.*`, where `<page>` is
`<body data-page>`). If a dictionary fails to load, the Kazakh version is used and a short notice is shown.

## Contact form

The form (name — optional, topic, message) is validated in the browser. When it is valid, a new tab opens
`https://github.com/YelnurShh/se-website/issues/new` with the title and body URL-encoded and
length-limited. The visitor reviews and submits the issue from their own GitHub account. The site stores
and sends nothing. GitHub issues are public — the form warns about that.

## Deploy (InfinityFree)

Upload these files to `htdocs/`: all `*.html`, `.htaccess`, `assets/`, `content/`.
Do not upload `docs/`, `tests/`, `scripts/`, `node_modules/`, `package.json` or Markdown files.
Then open the site with `http://` and check that it redirects to `https://`.

Deployed-site tests: `BASE_URL=https://sh-yelnur.infinityfreeapp.com/ npm run test:e2e`. The free host answers a new
visitor with a JavaScript check page that sets a technical `__test` cookie; the test suite passes this check once per
browser and then reuses the cookie. Use `BROWSERS=chrome` or `BROWSERS=chromium` to test one browser at a time,
because the host may refuse connections for a while after many requests.

## License

MIT — see [LICENSE](LICENSE).
