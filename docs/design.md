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

i18n/en.json  i18n/kk.json  i18n/ru.json   (text for every page)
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
|   | Subject  [__________________] |   | GitHub: YelnurShh  ->    | |
|   | Message  [__________________] |   | Privacy statement text   | |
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
  ├─ css/style.css   (custom properties, layout, sketch style)
  └─ js/main.js (ES module, entry)
        ├─ js/i18n.js       load JSON, apply text, remember language
        ├─ js/nav.js        mobile menu toggle, current-page marker
        └─ js/contact.js    form validation + GitHub issue URL builder
               └─ fetch i18n/{lang}.json
```

### Folder structure

```
site/
  index.html education.html life.html projects.html plans.html contact.html 404.html
  .htaccess            (force HTTPS, ErrorDocument 404)
  css/style.css
  js/main.js js/i18n.js js/nav.js js/contact.js
  i18n/en.json i18n/kk.json i18n/ru.json
  tests/unit/*.test.js        (node --test)
  tests/e2e/*.spec.js         (Playwright, Google Chrome)
  docs/  README.md  AGENTS.md
```

## 4. Page and component structure

Every page uses the same skeleton:

```
<html lang="en">
  <head> meta charset UTF-8, viewport, <title data-i18n="meta.<page>.title">,
         <meta name="description" data-i18n-attr="content:meta.<page>.description">, CSP meta, style.css </head>
  <body data-page="<page>">
    <a class="skip-link" href="#main">          (component: SkipLink)
    <header> site name + <nav> + language switcher   (components: SiteHeader, MainNav, LangSwitcher, MenuButton)
    <main id="main"> h1 + sections/cards         (components: PageIntro, Card)
    <footer> GitHub link + privacy link          (component: SiteFooter)
    <script type="module" src="js/main.js">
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
A unit test checks that the navigation is identical on all pages.

## 5. Navigation

- Header nav with six links on every page; current page gets `aria-current="page"` (set by `nav.js` from `data-page`).
- Below 768 px the nav is hidden behind a menu button (`aria-expanded`, `aria-controls`); Esc closes it.
- Skip link as the first focusable element. Footer repeats GitHub and privacy links.
- Plain `<a href>` links, so navigation also works without JavaScript.

## 6. Language-switching mechanism

1. HTML contains English text and `data-i18n="section.key"` attributes (and `data-i18n-attr` for `alt`, `content`, `aria-label`, `placeholder`).
2. On load, `i18n.js` picks the language in this order: `?lang=` in URL → `localStorage["lang"]` → `navigator.language` (kk/ru) → `en`.
3. It fetches `i18n/{lang}.json`, replaces each element's `textContent` (never `innerHTML`), updates `<title>`, meta description and `<html lang>`.
4. The switcher (three `<button>`s with `aria-pressed`) calls the same function, saves the choice in `localStorage` and updates text without reload.
5. Validation messages in `contact.js` are read from the same dictionary.
6. If fetch fails or a key is missing, the English text from the HTML stays and a small notice is shown (graceful failure, AC-05).
7. A unit test checks that `en.json`, `kk.json` and `ru.json` have exactly the same keys and no empty values.

## 7. Storage approach

- Content: static JSON files in `i18n/` (one per language), versioned in Git.
- Visitor state: only the language code in `localStorage` (wrapped in try/catch; works without it).
- No cookies, no database, no server storage. Contact messages are stored by GitHub (issues), not by the site.
- Backup: GitHub repository https://github.com/YelnurShh/yelnur-website plus a tagged release archive.

## 8. Design decisions and trade-offs

**DD-01 — Runtime JSON dictionaries instead of three copies of every page.**
- Pros: one HTML structure, content separate from presentation, easy key-parity test, switch without reload, different from brother's approach.
- Cons: needs JavaScript; brief flash of English before the dictionary loads; search engines mainly see English.
- Mitigation: English fallback in HTML; hide body text for max ~200 ms only when a non-English language is stored.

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
| Playwright | dev only (browser tests), not deployed | Apache-2.0 |
| @axe-core/playwright (if used for AC-08) | dev only, not deployed | MPL-2.0 |
| Google Chrome | local browser for tests | Proprietary, not distributed |

Dev tools are not shipped to the hosting server.

## 10. Diagrams

- `docs/diagrams/use-case.puml` — use cases of visitor, owner and GitHub.
- `docs/diagrams/sequence-language-switch.puml` — sequence for switching language and contact form.
- `docs/diagrams/components.puml` — component diagram of pages, modules and data files.
