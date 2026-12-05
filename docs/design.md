# Software design (T3)

Style: light "paper and ink" sketchbook — off-white paper background, dark ink text, thin hand-drawn-looking
lines, one accent colour (ink blue). Minimal, smart, modern. No dark theme, no single-page timeline,
no build step (twin rule).

## 1. Sitemap

```
/ (index.html)  Home
├── education.html   Education + completed subjects
├── life.html        Hobbies, achievement, extracurricular
├── projects.html    Projects / evidence of skills
├── plans.html       Future study and career plans
├── contact.html     Contact form, GitHub link, privacy statement
└── 404.html         Not found (not in navigation)

content/i18n/kk.json  content/i18n/ru.json  content/i18n/en.json   (text for every page)
```

Every page links to every other main page through the header navigation (1 click).

## 2. Low-fidelity wireframes

### Desktop (≥ 768 px)

```
+--------------------------------------------------------------------+
| [Skip to content]                                                  |
| Shakhar Yelnur      Home Education Life Projects Plans Contact     |
|                                               [ ҚАЗ | РУС | ENG ]  |
|~~~~~~~~~~~~~~~~~~~~~~~~~~ (ink line) ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
|                                                                    |
|   Page title (h1)                         +---------------------+  |
|   Short lead paragraph                    |  sketch note card   |  |
|                                           |  (key facts)        |  |
|   +------------------+  +------------------+---------------------+ |
|   | card / section   |  | card / section   |  | card / section   | |
|   | h2 + text        |  | h2 + text        |  | h2 + text        | |
|   +------------------+  +------------------+  +------------------+ |
|                                                                    |
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
| © Shakhar Yelnur · GitHub · Privacy                                |
+--------------------------------------------------------------------+
```

Contact page main area (desktop):

```
|   Contact (h1)                                                     |
|   +-------------------------------+   +--------------------------+ |
|   | Name (optional) [___________] |   | GitHub: YelnurShh  ->    | |
|   | Topic    [__________________] |   | Privacy statement text   | |
|   | Message  [__________________] |   |                          | |
|   |          [__________________] |   |                          | |
|   | ! Do not write personal data  |   +--------------------------+ |
|   | [ Send via GitHub ]           |                                |
|   | (error text under field)      |                                |
|   +-------------------------------+                                |
```

### Mobile (< 768 px)

```
+-----------------------------+
| Shakhar Yelnur   [ENG v][≡] |
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
| Page title (h1)             |
| Lead paragraph              |
| +-------------------------+ |
| | card / section          | |
| +-------------------------+ |
| +-------------------------+ |
| | card / section          | |
| +-------------------------+ |
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
| GitHub · Privacy            |
+-----------------------------+

Menu open ([≡] pressed):
+-----------------------------+
| Shakhar Yelnur   [ENG v][×] |
| > Home                      |
| > Education                 |
| > Life                      |
| > Projects                  |
| > Plans                     |
| > Contact                   |
| [ ҚАЗ | РУС | ENG ]         |
+-----------------------------+
```

Cards stack in one column; form fields take full width.

## 3. Architecture

Static multi-page site, no server logic, no build step. The browser loads plain files from InfinityFree.

```
Browser
  ├─ page.html  (semantic HTML, English text inside as fallback, data-i18n keys)
  ├─ assets/css/style.css   (custom properties, layout, sketch style)
  └─ assets/js/main.js (ES module, entry)
        ├─ assets/js/i18n.js       load JSON, apply text, remember language
        │      └─ fetch content/i18n/{lang}.json
        ├─ assets/js/nav.js        mobile menu toggle, current-page marker
        └─ assets/js/contact.js    form validation + GitHub issue URL builder
```

### Folder structure

```
site/
  index.html education.html life.html projects.html plans.html contact.html 404.html
  .htaccess            (force HTTPS, ErrorDocument 404)
  assets/css/style.css
  assets/js/main.js assets/js/i18n.js assets/js/nav.js assets/js/contact.js
  content/i18n/kk.json content/i18n/ru.json content/i18n/en.json
  scripts/serve.mjs           (local static server)
  tests/*.test.mjs            (node --test: unit and static tests)
  tests/e2e/site.e2e.mjs      (Playwright + node:test, Google Chrome and Playwright Chromium)
  docs/  README.md  AGENTS.md
```

## 4. Page and component structure

Every page uses the same skeleton:

```
<html lang="en">
  <head> meta charset UTF-8, viewport, CSP meta, <title> and <meta name="description"> (English text;
         replaced from meta.<page>.title / meta.<page>.description), assets/css/style.css,
         <script type="module" src="assets/js/main.js"> </head>
  <body data-page="<page>">
    <a class="skip-link" href="#main">          (component: SkipLink)
    <header> site name + <nav> + language switcher   (components: SiteHeader, MainNav, LangSwitcher, MenuButton)
    <p id="i18n-notice" hidden>                  (notice when a dictionary cannot be loaded)
    <main id="main"> h1 + sections/cards         (components: PageIntro, Card)
    <footer> GitHub link + privacy link          (component: SiteFooter)
```

| Page | Main content (sections) |
|------|-------------------------|
| Home | Intro (name, KBTU, Information Systems), short links to the other sections |
| Education | KBTU + major; previous school; completed subjects (3 cards) |
| Life | Hobbies; Achievement (Inofest); Extracurricular |
| Projects | Astana Motors websites (text card, no link/logo) ; GitHub profile link |
| Plans | Master's degree abroad; career growth |
| Contact | ContactForm, GitHub link, privacy statement |
| 404 | Message + link to Home |

Header, navigation and footer are copied into each HTML file (no templating, because there is no build step).
A unit test compares the header and footer markup of all pages. `404.html` is served at any URL, so its local
URLs are root-absolute (`/assets/…`, `/index.html`, …) instead of relative, and it has no `<base>` element.

## 5. Navigation

- Header nav with six links on every page; current page gets `aria-current="page"` (set by `nav.js` from `data-page`).
- Below 768 px the nav is hidden behind a menu button (`aria-expanded`, `aria-controls`); Esc closes it.
- Skip link as the first focusable element. Footer repeats GitHub and privacy links.
- Plain `<a href>` links, so navigation also works without JavaScript.

## 6. Language-switching mechanism

1. HTML contains English text and `data-i18n="section.key"` attributes (and `data-i18n-attr` for attributes such as `aria-label` and `placeholder`).
2. On load, `i18n.js` picks the language in this order: `?lang=` in URL → `localStorage["lang"]` → `en` (iteration 3: English is the default for every new visitor; the browser language is no longer used).
3. It fetches `content/i18n/{lang}.json`, replaces each element's `textContent` (never `innerHTML`), updates `<title>` and meta description (`meta.<page>.*`, `<page>` = `<body data-page>`) and `<html lang>`.
4. The switcher (three `<button>`s with `aria-pressed`) calls the same function, saves the choice in `localStorage` and in `?lang=` (`history.replaceState`), adds `?lang=` to internal `.html` links and updates text without reload.
5. Validation messages in `contact.js` are read from the same dictionary.
5a. Iteration 4 (D-06): `lang-boot.js` in `<head>` reads `?lang=` / the stored choice before the first paint and hides the body for Kazakh or Russian until step 3 is done (3 s failsafe), so the English fallback never flashes.
6. If the dictionary cannot be loaded, the English dictionary is used (if that fails too, the English text from the HTML stays) and a small notice is shown (graceful failure, AC-05). A missing key leaves the element's current text unchanged.
7. A unit test checks that `kk.json`, `ru.json` and `en.json` have exactly the same keys and no empty values.

## 7. Storage approach

- Content: static JSON files in `content/i18n/` (one per language), versioned in Git.
- Visitor state: only the language code in `localStorage` (wrapped in try/catch; works without it).
- The site itself sets no cookies (the free host may set a technical security cookie, see `privacy-ethics.md`), no database, no server storage. Contact messages are stored by GitHub (issues), not by the site.
- Backup: GitHub repository https://github.com/YelnurShh/se-website plus a tagged release archive.

## 8. Design decisions and trade-offs

**DD-01 — Runtime JSON dictionaries instead of three copies of every page.**
- Pros: one HTML structure, content separate from presentation, easy key-parity test, switch without reload, different from brother's approach.
- Cons: needs JavaScript; brief flash of Kazakh before a Russian or English dictionary loads; search engines mainly see Kazakh.
- Mitigation: English fallback in HTML, so every page is readable without JavaScript.

**DD-02 — Multi-page static site without a build step.**
- Pros: works on InfinityFree free plan, each page has its own URL and title, simple to deploy by FTP, easy to explain at the demo.
- Cons: header/footer duplicated in seven files; a change must be made in every file.
- Mitigation: test that compares nav/footer markup across pages.

**DD-03 — Contact form that prepares a GitHub issue instead of e-mail.**
- Pros: no server, no e-mail address exposed, no stored visitor data, no spam relay.
- Cons: visitor needs a GitHub account; issues are public.
- Mitigation: clear warning in the form and privacy statement; GitHub profile link as alternative.

**DD-04 — No CSS framework, system fonts.**
- Pros: small page weight (NFR-06), no third-party requests (NFR-04), full control of the sketchbook look.
- Cons: more CSS written by hand.

## 9. Reused components and licenses

| Component | Where | License |
|-----------|-------|---------|
| Runtime code / CSS / icons / fonts | — | **None reused.** All HTML, CSS, JS and inline SVG are written for this project. |
| Node.js built-in test runner | dev only (tests) | MIT (Node.js) |
| Playwright | dev only (browser tests; accessibility checks are written with Playwright, no axe), not deployed | Apache-2.0 |
| Google Chrome | local browser for tests | Proprietary, not distributed |

Dev tools are not shipped to the hosting server.

## 10. Diagrams

- `docs/diagrams/use-case.puml` — use cases of visitor, owner and GitHub.
- `docs/diagrams/sequence-language-switch.puml` — sequence for switching language and contact form.
- `docs/diagrams/components.puml` — component diagram of pages, modules and data files.
