# AGENTS.md — rules for AI coding assistants

## Scope

Personal website of Shakhar Yelnur (KBTU, TSIS #01). Work only inside this `site/` folder.
Read first: `docs/context.md` (facts and twin rule), `docs/requirements.md` (FR / NFR / US / AC),
`docs/design.md` and `docs/diagrams/` (architecture), `docs/privacy-ethics.md`.

## Commands

```sh
npm run serve                       # local server, http://127.0.0.1:8080/
npm test                            # unit + static tests: node --test tests/*.test.mjs
npm run test:e2e                    # browser tests: tests/e2e/site.e2e.mjs
node --check assets/js/<file>.js    # syntax check of one module
```

Browser tests use Playwright with the locally installed Google Chrome and Playwright Chromium. Accessibility checks
are written with Playwright only (no axe).

## Content rules

- Only facts from `docs/context.md`. Never invent subjects, dates, numbers, links, technologies or achievements.
- Never publish: phone, address, e-mail, grades, documents, ID numbers, photos, the prize amount,
  family members' names (the twin brother Shakhar Yernur may be named for the joint Inofest result — both agreed).
- Astana Motors: text only — no link, no logo, no screenshots.
- Kazakh name: «Шахар Елнұр»; school: «№264 мектеп, Қызылорда».
- No photos, stock images, external fonts or CDNs. Decorations are hand-written inline SVG.
- The site URL is https://sh-yelnur.infinityfreeapp.com/ — keep it out of the HTML (all links stay relative).

## Twin rule

The twin brother's site uses a dark theme, a single-page timeline and a build step. This site must not use a dark
theme, a single-page timeline or a build step. It keeps the light paper-and-ink look, separate HTML pages and runtime
JSON translations.

## Conventions

- Every visible string lives in `content/i18n/{kk,ru,en}.json` with the **same keys** in all three files.
  HTML contains the English text as fallback plus `data-i18n` / `data-i18n-attr` keys. English is the default language.
- Page titles and descriptions: `meta.<page>.title|description`, `<page>` = `<body data-page>`.
- Header, nav, notice and footer markup is identical on every page (no templating; `404.html` differs only in its
  root-absolute URLs). Change all pages together.
  `404.html` is served at any URL, so it has no `<base>` and all its local URLs are root-absolute
  (`/assets/…`, `/index.html`, …); the other pages use relative URLs.
- Write user text with `textContent` / `setAttribute` only; never `innerHTML`. URL-encode user input.
- JS: small ES modules in `assets/js/`, pure helpers exported and free of DOM access at import time.
- CSS: one file, custom properties in `:root`, mobile-first, visible focus, `prefers-reduced-motion` respected.
- Keep the CSP meta tag (`script-src 'self'`, no inline scripts or inline styles).
- No dependencies in `package.json`; no cookies, analytics or third-party requests.

## Acceptance criteria (from docs/requirements.md)

- AC-01 Home shows name, KBTU, major and links to all sections.
- AC-02 Navigation reaches Education, Life, Projects, Plans and Contact from any page.
- AC-03 Choosing ҚАЗ translates all text, buttons and title; `<html lang="kk">`.
- AC-04 A language chosen on one page is used on the next page.
- AC-05 If a dictionary cannot be loaded, readable (English) text stays and a short notice is shown.
- AC-06 At 375 px there is no horizontal scroll and the menu button opens the navigation.
- AC-07 First Tab stop is the skip link; focus always visible; everything reachable by keyboard.
- AC-08 Automated accessibility checks (Playwright) find no serious problems.
- AC-09 A valid form opens the pre-filled GitHub new-issue page in a new tab.
- AC-10 Empty / too short input shows an error in the current language and opens nothing.
- AC-11 `<script>` typed in the form is never executed, only URL-encoded.
- AC-12 Projects shows the Astana Motors description with no link, logo or screenshot.
- AC-13 GitHub link opens https://github.com/YelnurShh in a new tab with `rel="noopener noreferrer"`.
- AC-14 Release files contain no phone number, e-mail address or prize amount.
- AC-15 `http://` is redirected to `https://` on the host.
- AC-16 Unknown URLs show the 404 page with a link to Home.

## Open items (owner)

- GitHub 2FA: owner to confirm.
- InfinityFree subdomain: https://sh-yelnur.infinityfreeapp.com/ (deployed).
