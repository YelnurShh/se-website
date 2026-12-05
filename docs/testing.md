# Testing (T5) — strategy, traceability and defects

Run recorded here: **run 1, 2026-12-03**, Node v25.1.0, macOS, local server `scripts/serve.mjs` on a free port.

- Unit log: `../evidence/test_unit_run1.log` — **27 tests, 27 passed, 0 failed**.
- Browser log: `../evidence/test_e2e_run1.log` — **48 tests (24 per browser), 42 passed, 4 failed, 2 skipped**.
  - Google Chrome 158.0.8127.107 (`channel: "chrome"`): 21 passed, 2 failed, 1 skipped.
  - Playwright Chromium (Chrome for Testing 159.0.8154.6): 21 passed, 2 failed, 1 skipped.
- Screenshots: `../evidence/screenshots/` — 86 PNG files (7 pages × 3 languages × desktop 1280 / mobile 375,
  plus the open mobile menu, for each browser).
- **Total: 75 test cases, 69 passed, 4 failed (2 defects, each seen in both browsers), 2 skipped.**

No website code (HTML, CSS, JS, JSON, `.htaccess`, `scripts/serve.mjs`) was changed in run 1. Changed files:
`tests/**`, `package.json` (script `test:e2e`), `.gitignore` (`tests/output/`) and this document.

Run recorded here: **run 2, 2026-12-03** (after the fixes for D-01 and D-02), same machine, Node and browsers.

- Unit log: `../evidence/test_unit_run2.log` — **27 tests, 27 passed, 0 failed**.
- Browser log: `../evidence/test_e2e_run2.log` — **48 tests (24 per browser), 44 passed, 2 failed, 2 skipped**.
  - Google Chrome 158.0.8127.107: 22 passed, 1 failed, 1 skipped.
  - Playwright Chromium (Chrome for Testing 159): 22 passed, 1 failed, 1 skipped.
- Screenshots of run 2 were written to the default `tests/output/` so the run 1 evidence stays unchanged.
- **Total: 75 test cases, 71 passed, 2 failed (D-03, seen in both browsers), 2 skipped.**
- AC-06 and AC-07 now pass in both browsers. The new failure is `NFR-04 NFR-06` (D-03): a conflict between
  that test and AC-07 that came to light after the D-02 fix. It is open and needs a decision (see §3).

Changed in run 2 (site code): `assets/css/style.css` (D-01), `assets/js/nav.js` (D-02). No test was changed.

Run recorded here: **run 3, 2026-12-03** (D-02 workaround replaced, D-03 fixed, docs drift fixed), same machine,
Node and browsers.

- Unit log: `../evidence/test_unit_run3.log` — **27 tests, 26 passed, 1 failed**.
- Browser log: `../evidence/test_e2e_run3.log` — **48 tests (24 per browser), 46 passed, 0 failed, 2 skipped**.
  - Google Chrome 158.0.8127.107: 23 passed, 0 failed, 1 skipped.
  - Playwright Chromium (Chrome for Testing 159): 23 passed, 0 failed, 1 skipped.
- Screenshots: `../evidence/screenshots_run3/` — 86 PNG files (same set as run 1).
- **Total: 75 test cases, 72 passed, 1 failed (D-04, unit), 2 skipped.**
- D-03 is fixed; AC-07, NFR-04 and NFR-06 pass in both browsers. The new failure is the unit test
  `FR-07 NFR-02: header, navigation, language switcher and footer markup are identical on all pages` (D-04), a
  conflict between that test and the root-absolute URLs now required in `404.html` (see §3.4).

Changed in run 3:
- Site code: `404.html` (no `<base href="/">`; all local URLs root-absolute: `/assets/…`, `/index.html`, …;
  the skip link stays `href="#main"`), `assets/js/nav.js` (the run 2 href rewrite for `#…` links removed).
- Tests (two changes, both agreed in the task): in `tests/static.test.mjs` (`AC-15 AC-16 NFR-05: .htaccess …`) the
  `<base href="/">` assertion is replaced by: no `<base>` element, at least 10 local URLs found, every local URL in
  `404.html` (`href`, `src`, … except `#fragment` and URLs with a scheme) is root-absolute and points to an existing
  file, the Home link is `href="/index.html"`. In `tests/e2e/site.e2e.mjs` (`NFR-04 NFR-06: …`) same-page links
  (`#id`, or the current page's URL + `#id`) are no longer requested; instead the element with that id must exist
  on the page (at least one such link, the skip link, per page). Every other internal link and asset is still
  requested and must return 200 (14 URLs per browser; run 2 had 15 — the extra one was the 404 page's own URL).
  No other test was changed.
- Docs: `docs/design.md`, `docs/diagrams/components.puml`, `docs/requirements.md` (R-04, AC-05: Kazakh; AC-08,
  B-08: Playwright checks, no axe; FR-10, NFR-07), `docs/privacy-ethics.md` (optional name field), `README.md`,
  `AGENTS.md`, this document.

Run recorded here: **run 4, 2026-12-03** (D-04 closed, code review fixes R-01 … R-13 except the rejected R-12,
see `docs/review.md`), same machine, Node v25.1.0 and browsers.

- Unit log: `../evidence/test_unit_run4.log` — **31 tests, 31 passed, 0 failed** (27 old + 4 new).
- Browser log: `../evidence/test_e2e_run4.log` — **48 tests (24 per browser), 46 passed, 0 failed, 2 skipped**.
  - Google Chrome 158.0.8127.107: 23 passed, 0 failed, 1 skipped (AC-15, local http).
  - Playwright Chromium (Chrome for Testing 159.0.8154.6): 23 passed, 0 failed, 1 skipped (AC-15, local http).
- Screenshots: `../evidence/screenshots_run4/` — 86 PNG files (same set as run 1).
- Command: `PLAYWRIGHT_MODULE=<path to Playwright's index.mjs> SHOT_DIR=../evidence/screenshots_run4 npm run test:e2e`
  (the path is given only on the command line; it is no longer in the repository, R-09).
- **Total: 79 test cases, 77 passed, 0 failed, 2 skipped.** D-04 is fixed; no open defects.

Changed in run 4:
- **D-04 test change (decision by the author, option (a) of §3.4).** In `tests/static.test.mjs`, test
  `FR-07 NFR-02: header, navigation, language switcher and footer markup are identical on all pages`, the header and
  footer of `404.html` are compared with those of `index.html` after the leading `/` of local URLs is ignored
  (`href="/…"` / `src="/…"` → `href="…"`, `//host` URLs are not touched); everything else must still be identical
  character by character. That root-absolute URLs are really used in `404.html` is enforced by the test
  `AC-15 AC-16 NFR-05: .htaccess forces HTTPS, uses 404.html and blocks development files` (every local URL
  root-absolute and pointing to an existing file). The change was made after run 3 and was not logged before
  (review R-05); this entry records it. No other check of the test was removed or weakened.
- Review fixes (site code):
  - R-01 `assets/css/style.css`: `.hero` and `.page-intro` get `grid-template-columns: minmax(0, 1fr)` in the
    mobile-first base (and `minmax(0, 1fr) auto` for `.page-intro` from 600 px). Home in Russian no longer
    overflows by 22 px at 320 px.
  - R-02 `AGENTS.md`: style rule sentence corrected (light paper-and-ink look, separate HTML pages, runtime JSON
    translations, no build step).
  - R-03 `assets/css/style.css`: white focus outline on the active (blue) language button; was orange on blue ≈ 1.9:1.
  - R-04 `content/i18n/{kk,ru,en}.json` (`contact.privacy1`), `contact.html` fallback, `docs/privacy-ethics.md`,
    `docs/design.md`: the site itself sets no cookies and uses no analytics; the free hosting provider may set a
    technical security cookie. To be checked in DevTools after deploy.
  - R-06 `.htaccess`: HSTS is sent when `HTTPS` is on **or** `X-Forwarded-Proto` is `https`. Check with
    `curl -sI https://<subdomain>/ | grep -i strict` after deploy.
  - R-07 `scripts/serve.mjs`: the allow-list is checked against the normalised path inside the site folder, so
    `/assets/..%2fdocs%2fcontext.md` now returns 404 (was 200).
  - R-08 `.htaccess`: CSS and JS are sent with `Cache-Control: no-cache` (revalidated with ETag) instead of 7 days.
  - R-09 `tests/e2e/site.e2e.mjs`: the local path with the user name is removed; Playwright is loaded from
    `PLAYWRIGHT_MODULE` when it is set, otherwise with `import('playwright')`. Documented in `README.md`.
  - R-11 `content/i18n/*.json` (`contact.success`), `contact.html` fallback: the success text says the issue
    "should open" in a new tab and points to the fallback link if it did not.
  - R-13 `contact.html` (`autocomplete="nickname"` on the name field), `index.html` (`<div class="note-card">`
    instead of a nested `<aside>`), `assets/css/style.css` (`content: "✗ " / ""`, the sign is not read aloud).
  - R-12 (rejected): not implemented; `aria-current` stays JavaScript-only.
- Tests (only added or made stricter):
  - New unit file `tests/serve.test.mjs` (2 tests, R-07): public files return 200; `docs/`, `tests/`, `scripts/`,
    dotfiles and encoded `../` (`%2f`, `%2e%2e`, `%5c`) return the 404 page.
  - `tests/static.test.mjs`: new tests `NFR-05 R-06 R-08: .htaccess sends HSTS also behind a TLS proxy and makes
    browsers revalidate HTML, CSS and JS` and `NFR-03 R-13: name field has an autocomplete purpose, no <aside> is
    nested in <main>, the error sign is not read aloud`.
  - `tests/e2e/site.e2e.mjs`:
    - AC-06 also checks 320 × 640 px (R-01); renamed to `AC-06 NFR-01: no horizontal scroll at 320/375/768/1280 px
      on every page; menu button works below 768 px`.
    - AC-07 focus check (R-10): instead of "any outline or any box-shadow", the outline of every Tab stop is read
      while focused and again after focus has moved on; it must be new (not present without focus), at least 2 px
      wide and have a contrast of at least 3:1 against the colour behind it (the element's own background for an
      inside outline, otherwise its parent's). At least 10 Tab stops per page must be checked. With the R-03 fix
      removed the test fails with `BUTTON ENG: outline "solid 3px rgb(194, 65, 12) -4px" (unfocused "none") on
      #1f3f8f = 1.87:1`; with the R-01 fix removed AC-06 fails with `narrow index.html ru: overflow 22px` (both
      checked in Chrome before the recorded run, then the fixes were restored).
    - FR-12 AC-16 also requests `assets/..%2fdocs%2fcontext.md` (must be the 404 page, R-07).
    - AC-09 checks the success text and fallback link text against the dictionary (R-11).
    - AC-08 reports an `<aside>` nested in `<main>` (R-13).
- Docs: `docs/testing.md` (this entry), `docs/privacy-ethics.md`, `docs/design.md`, `README.md`, `AGENTS.md`.

## 1. Strategy

| Level | Tool | Files | What it covers |
|-------|------|-------|----------------|
| Unit | Node built-in runner (`node --test`), no dependencies | `tests/i18n.test.mjs`, `tests/i18n-load.test.mjs`, `tests/contact.test.mjs`, `tests/serve.test.mjs` (run 4) | Pure functions: language picking / normalising, dictionary lookup, attribute specs, `?lang=` links, `applyTranslations` and `setLanguage` on a small fake DOM (incl. fallback when a dictionary fails), form validation and its messages in kk/ru/en, GitHub issue URL building (Cyrillic, emoji, `& # < > "`, `<script>`, length limits); dev server allow-list incl. encoded `../` |
| Static | Node built-in runner | `tests/static.test.mjs` | Release files: privacy scan (e-mail / phone / prize amount), identical header/footer on all pages, CSP meta, charset, no inline script/style, `rel="noopener noreferrer"`, Astana Motors without link, `.htaccess` HTTPS + 404, root-absolute local URLs in `404.html`, page weight; HSTS and caching rules, `autocomplete`, no nested `<aside>` (run 4) |
| Browser (E2E) | Playwright 1.62.1 + `node:test`, run in Google Chrome and Playwright Chromium | `tests/e2e/site.e2e.mjs` | Real pages served over HTTP: navigation, language switching on every page, persistence, fallback, no-JS, UTF-8, responsive 320/375/768/1280, links/assets, external links, form, accessibility basics (Playwright only, no axe), contrast of text and of the focus outline, 404, console errors, screenshots |

Commands:

```sh
npm test                                   # unit + static tests
npm run test:e2e                           # starts scripts/serve.mjs itself, Chrome + Chromium
BASE_URL=https://<subdomain>/ npm run test:e2e   # same tests against the deployed InfinityFree site
BROWSERS=chrome SHOT_DIR=../evidence/screenshots npm run test:e2e
```

Environment variables of the E2E script: `BASE_URL`, `BROWSERS` (`chrome,chromium`), `SHOT_DIR` (default
`tests/output/`), `PLAYWRIGHT_MODULE` (path to Playwright's `index.mjs`; if unset, `import('playwright')` is used),
`CHROMIUM_EXECUTABLE`.

Safety rules in the browser tests: `window.open` is stubbed in every form test, and every request to `github.com`
is answered by a local stub page through `context.route`, so nothing is opened or sent to GitHub.

Notes on this environment:
- The Playwright package expects Chromium revision 1234, which is not downloaded on this machine (nothing was
  downloaded). The script therefore uses the newest Playwright Chromium already installed
  (`chromium-1255` in Playwright's browser cache, Chrome for Testing 159). This is logged in the run output.
- AC-15 (HTTP → HTTPS) can only be checked on the real host. Locally the test is **skipped** with a reason;
  the `.htaccess` rule is checked statically. Run with `BASE_URL=https://…` after deployment.
- Before the recorded run there were trial runs to fix mistakes in the tests themselves (wrong
  expected URL count, a wrong assumption that the first Tab after the skip link is always inside `<main>` —
  Education/Life/Plans have no focusable element in `<main>`, so focus correctly goes to the footer — and a
  clearer assertion message for the skip-link defect). No assertion about site behaviour was weakened.

## 2. Traceability (AC → tests → results of runs 1, 2, 3 and 4)

E2E tests run once per browser; "PASS" means passed in both Chrome and Chromium.

| AC | Test(s) | Run 1 | Run 2 | Run 3 | Run 4 |
|----|---------|-------|-------|-------|-------|
| AC-01 Home shows name, KBTU, major, links | E2E `AC-01 FR-01: Home shows name, KBTU, major and links to all sections` | PASS | PASS | PASS | PASS |
| AC-02 Navigation to every section from any page | E2E `AC-02 FR-07 NFR-02: navigation reaches every page from every page and marks the current one` (7 × 6 clicks); unit `FR-07 NFR-02: header, navigation, language switcher and footer markup are identical on all pages` | PASS | PASS | E2E PASS; unit `FR-07 NFR-02: … identical on all pages` **FAIL** (D-04) | **PASS** — D-04 fixed (test change recorded above); E2E PASS |
| AC-03 ҚАЗ/РУС/ENG translate text, buttons, title; `<html lang>` | E2E `AC-03 FR-08: switching ҚАЗ/РУС/ENG on every page translates all text, attributes, title, description and <html lang>`; E2E `AC-03 AC-06 evidence: … screenshots`; unit `AC-03 FR-08: applyTranslations sets text, attributes, title, meta description and <html lang>`, `AC-03 AC-04 FR-08: setLanguage applies a working language…`, `FR-08 NFR-07: every data-i18n / data-i18n-attr key and every page title exists in all dictionaries`, `NFR-07 NFR-08: kk, ru and en dictionaries have exactly the same keys…` | PASS | PASS | PASS | PASS |
| AC-04 Language kept on the next page | E2E `AC-04 FR-09: a language chosen on one page is used on the next page and after reopening`; unit `FR-09 AC-04: pickLanguage order…`, `FR-09 AC-04: withLangParam…` | PASS | PASS | PASS | PASS |
| AC-05 Dictionary cannot be loaded → readable text + notice | E2E `AC-05 R-04: a missing dictionary keeps readable Kazakh text and shows a short notice`; E2E `AC-05 NFR-08: without JavaScript every page shows the Kazakh HTML text and working navigation`; unit `AC-05 R-04: when a dictionary cannot be loaded…`, `AC-05: when every dictionary fails (kk too)…` | PASS (see observation O-1) | PASS | PASS | PASS |
| AC-06 375 px: no horizontal scroll, menu button opens nav | E2E `AC-06 NFR-01: no horizontal scroll at 375/768/1280 px on every page; menu button works below 768 px` (run 4: `… at 320/375/768/1280 px …`) | **FAIL** — 375 px and 1280 px pass; 768 px Contact in Russian overflows (D-01) | **PASS** — D-01 fixed; no overflow at 375 / 768 / 1280 px on any page or language | PASS | PASS — now also at 320 px (R-01 found and fixed: Home ru overflowed 22 px) |
| AC-07 First Tab = skip link, focus visible, all reachable | E2E `AC-07 NFR-03: first Tab stop is the skip link, it moves focus to main, every control is reachable and focus is always visible` | **FAIL** — all 6 main pages pass; the 404 page's skip link leaves the page (D-02) | **PASS** — D-02 fixed; the 404 skip link stays on the page and focuses `<main>` | **PASS** — `<base>` removed from `404.html`; `#main` resolves to the page itself natively (no JS rewrite) | PASS — stricter focus check: outline new on focus, ≥ 2 px, ≥ 3:1 against its background (R-03 fixed, R-10) |
| AC-08 Automated a11y checks, no serious problems | E2E `AC-08 NFR-03: one h1, heading order, alt text, labelled controls, landmarks and lang on every page and language`; E2E `AC-08 NFR-03: text colour contrast is at least 4.5:1 (3:1 for large text), computed from styles` (183 text elements) | PASS (Playwright-only checks, see O-2) | PASS | PASS | PASS (also: no `<aside>` nested in `<main>`, R-13); unit `NFR-03 R-13: …` PASS |
| AC-09 Valid form opens pre-filled GitHub new-issue page in a new tab | E2E `AC-09 AC-11 FR-10 NFR-05: a valid form (Cyrillic, & # < >, <script>) opens one pre-filled GitHub issue URL; nothing is executed`; unit `AC-09 FR-10: buildIssueUrl targets the site repository and round-trips Cyrillic / Kazakh text`, `AC-09 NFR-05: title, body and whole URL are length-limited…` | PASS | PASS | PASS | PASS (success text checked against the dictionary, R-11) |
| AC-10 Empty / too short → error in current language, nothing opens | E2E `AC-10 FR-10 (kk)`, `(ru)`, `(en): empty and too-short submit show errors…`; E2E `AC-10 FR-08: too-long values show the right errors, errors clear when fixed and re-translate on language switch`; unit `FR-10 AC-10: validateContact…`, `FR-10 AC-10: length limits…`, `AC-10 FR-08: every validation message exists in kk, ru and en…` | PASS | PASS | PASS | PASS |
| AC-11 `<script>` never executed, only URL-encoded | E2E `AC-09 AC-11 …` (no dialog, no injected nodes, no raw `< > # "` in URL); unit `AC-11 NFR-05: & # < > " and <script> are only URL-encoded…`, `AC-11 NFR-05: applyTranslations writes markup-looking text as plain text` | PASS | PASS | PASS | PASS |
| AC-12 Astana Motors text, no link/logo/screenshot | E2E `AC-12 FR-05: Projects shows the Astana Motors text with no link, logo or screenshot`; unit `AC-12 FR-05: Projects mentions Astana Motors with no link, logo, image or screenshot` | PASS | PASS | PASS | PASS |
| AC-13 GitHub link → github.com/YelnurShh, new tab, `rel="noopener noreferrer"` | E2E `AC-13 NFR-05: external links use target=_blank + rel="noopener noreferrer"; GitHub opens github.com/YelnurShh in a new tab` (GitHub stubbed; `window.opener === null`); unit `AC-13 NFR-05: every target="_blank" link has rel="noopener noreferrer"…` | PASS | PASS | PASS | PASS |
| AC-14 No phone, e-mail, prize amount in release files | unit `AC-14 NFR-04: release files contain no e-mail address, phone number or prize amount`; E2E `AC-14 NFR-04: rendered pages in every language show no e-mail, phone number or prize amount` | PASS | PASS | PASS | PASS |
| AC-15 `http://` → HTTPS on the host | E2E `AC-15 NFR-05: http:// is redirected to https:// (deployed host only)`; unit `AC-15 AC-16 NFR-05: .htaccess forces HTTPS, uses 404.html and blocks development files` | Unit PASS; E2E **SKIPPED** (local http, site not deployed yet) | Unit PASS; E2E **SKIPPED** (unchanged) | Unit PASS (now also checks that every local URL in `404.html` is root-absolute); E2E **SKIPPED** (unchanged) | Unit PASS; E2E **SKIPPED** (unchanged); unit `NFR-05 R-06 R-08: …` PASS (HSTS also behind the proxy) |
| AC-16 Unknown URL → 404 page with link Home | E2E `FR-12 AC-16: unknown URLs return HTTP 404 with the styled, translated 404 page and a link Home`; unit `AC-15 AC-16 NFR-05: .htaccess …` | PASS | PASS (404 status, styles and Home link; the NFR-04 link check of the 404 page fails, D-03) | PASS (404 status, styles, Home link; links/assets check of the 404 page passes, D-03 fixed) | PASS (also `assets/..%2fdocs%2fcontext.md` → 404, R-07); unit `tests/serve.test.mjs` PASS |

Other requirements covered by runs 1, 2, 3 and 4:

| Requirement | Test | Run 1 | Run 2 | Run 3 | Run 4 |
|-------------|------|--------|-------|-------|-------|
| NFR-01 / NFR-02 | AC-06, AC-02 tests above | FAIL (D-01) / PASS | PASS / PASS | PASS / PASS (E2E); unit header/footer identity test **FAIL** (D-04) | PASS / PASS (E2E, now incl. 320 px); unit header/footer identity test **PASS** (D-04 fixed) |
| NFR-03 | AC-07, AC-08 tests above | FAIL (D-02) / PASS | PASS / PASS | PASS / PASS | PASS / PASS (stricter focus check, R-10); unit `NFR-03 R-13: …` PASS |
| NFR-04 | E2E `NFR-04 NFR-06: every internal link and asset returns 200, no third-party requests, page weight < 300 KB`; unit CSP / AC-14 tests | PASS | **FAIL** (D-03, E2E links/assets test); unit tests PASS | **PASS** (D-03 fixed); unit tests PASS | PASS; unit tests PASS |
| NFR-05 | E2E `NFR-05 NFR-08: no console errors, page errors or CSP violations on any page in any language`; unit `NFR-05 NFR-04: every page has the CSP meta tag…`, `NFR-05: normalizeInput…` | PASS | PASS | PASS | PASS; new unit tests `NFR-05 R-07: …` (2, dev server) and `NFR-05 R-06 R-08: …` PASS |
| NFR-06 | E2E links/assets test (bytes per page); unit `NFR-06: page weight…` | PASS | **FAIL** (D-03, same E2E test); unit page-weight test PASS | **PASS** (D-03 fixed); unit page-weight test PASS | PASS; unit page-weight test PASS |
| NFR-07 | unit key-parity and key-existence tests | PASS | PASS | PASS | PASS |
| NFR-08 | E2E `NFR-08: pages are UTF-8 and Kazakh/Cyrillic letters are rendered intact`; unit dictionary test | PASS | PASS | PASS | PASS |
| FR-08 / FR-09 unit helpers | `normalizeLang`, `lookup`, `parseAttrSpec`, `loadDictionary` unit tests | PASS | PASS | PASS | PASS |

## 3. Defects

| ID | Severity | AC / NFR | Where | Exact error (from `test_e2e_run1.log` / `test_e2e_run2.log` / `test_unit_run3.log`) | Status |
|----|----------|----------|-------|----------------------------------------|--------|
| D-01 | Medium | AC-06, NFR-01 | `contact.html`, Russian, viewport 768 × 1024 (Chrome and Chromium) | `'tablet contact.html ru: overflow 16px (SECTION.card, SECTION.card note-card)'` — `scrollWidth` 784 px vs 768 px. Both cards of the right column (`.contact-aside`: "Профиль GitHub" and "Конфиденциальность") end at x = 784. Likely cause: the long Russian word «Конфиденциальность» in the `h2` sets the min-content width of the second grid column of `.contact-layout` at ≥ 768 px. kk and en at 768 px, and every page at 375 / 1280 px, have no overflow. | **Fixed in run 2** (see 3.1) |
| D-02 | Medium | AC-07, NFR-03, FR-12 | `404.html` (any URL that returns the 404 page) | `AssertionError: no-such-page-e2e.html: skip link must stay on this page, but it resolves to http://127.0.0.1:50205/#main`. Because the 404 page has `<base href="/">`, `href="#main"` resolves to the site root, so pressing Enter on "Skip to content" navigates to the Home page instead of moving focus to `<main>` (confirmed manually: URL becomes `/?lang=en#main`, `body[data-page]` = `home`). | **Fixed in run 2** (see 3.2) |
| D-03 | Low | NFR-04, NFR-06 vs AC-07 | `404.html`, E2E test `NFR-04 NFR-06: every internal link and asset returns 200…` (Chrome and Chromium) | `'404 http://127.0.0.1:50733/no-such-page-e2e.html?lang=kk'` in the list of failed links. Found in run 2, caused by the D-02 fix: the 404 page's skip link now points at the 404 page itself (as AC-07 requires), and the link checker fetches every `a[href]` with the `#hash` removed, so it requests the 404 URL and gets HTTP 404. The two tests cannot both pass for any skip link on a page that is itself served with status 404. | **Fixed in run 3** (see 3.3) |

| D-04 | Low | FR-07, NFR-02 (unit test) vs AC-07 / task rule "root-absolute URLs in 404.html" | `404.html`, unit test `FR-07 NFR-02: header, navigation, language switcher and footer markup are identical on all pages` | `AssertionError: 404.html header` — expected `<a class="brand" href="index.html">` and `href="index.html"` … `href="contact.html"` (as in `index.html`), actual `href="/index.html"` … `href="/contact.html"`. Found in run 3, caused by the D-03 fix: the test requires byte-identical header/footer markup on all seven pages, while `404.html` must now use root-absolute URLs and the other pages keep relative ones. | **Fixed in run 4** (test change, see 3.4) |
| D-05 | Low | AC-09, FR-10 | `assets/js/contact.js`, deployed site (first deployed run, Chrome and Chromium) | `AC-09 … (kk)`: expected issue body `…Кімнен: Әлия … Сайттағы байланыс формасы арқылы дайындалды.`, actual `…From: Әлия … Prepared with the contact form on the website.` On the slower host the Kazakh page is already marked `kk` in the HTML while `kk.json` is still loading; a form sent in that moment used the English default labels of `buildIssueBody`. | **Fixed in run 6** (see 3.5) |
| D-06 | Low | FR-09, NFR-01 | every page opened with `?lang=kk` / `?lang=ru` or a stored Kazakh/Russian choice (found by the owner on the deployed site, iteration 4) | The English fallback text was painted first and replaced by the chosen language when the dictionary arrived, so the text flashed and the layout jumped for 1-2 s on every page change. | **Fixed in run 8** (see section 8) |

In run 1 both defects failed in both browsers, so they counted as 4 failed test runs. In run 2 only D-03 fails (2 test runs).
In run 3 only D-04 fails (1 unit test). In run 4 nothing fails.

### 3.1 D-01 — root cause and fix

Evidence (Google Chrome, `contact.html`, measured with `getComputedStyle` / `getBoundingClientRect`):

| Viewport, lang | `.contact-layout` columns | `.contact-aside` width | `.contact-aside` columns | min-content of the privacy `h2` | page overflow |
|---|---|---|---|---|---|
| 768, kk | 402.4px 309.6px | 310 | 309.6px | 170 | 0 |
| 768, ru | 402.4px 309.6px | 310 | **341.8px** | **290** («Конфиденциальность») | **16** |
| 768, en | 402.4px 309.6px | 310 | 309.6px | 93 | 0 |
| 800, ru | 420.5px 323.5px | 323 | **354.2px** | 302 | **15** (not covered by the test) |
| 900, ru | 477.0px 367.0px | 367 | 367.0px | 302 | 0 |

Root cause: the outer grid is correct (`minmax(0, 1.3fr) minmax(0, 1fr)`; the aside is 310 px wide). The inner grid
`.contact-aside { display: grid }` has no `grid-template-columns`, so its single implicit column is `auto`. An `auto`
track never gets narrower than the min-content width of its items: the card's min-content is the longest unbreakable
word of the heading (290 px) + padding and border = 342 px. The track (and both cards in it) therefore grows to 342 px,
32 px wider than its own 310 px container, and the page becomes 16 px wider than the viewport. `overflow-wrap:
break-word` on `body` does not help, because it does not lower the min-content size. The word is not the bug: any
long word in any language (or a longer translation later) would do the same at any width where the column is
narrower than the card's min-content (768–~870 px for ru).

Fix (`assets/css/style.css`): give the inner grid an explicit track that may shrink: `.contact-aside {
grid-template-columns: minmax(0, 1fr); }`. The cards now take the width of their column (310 px at 768 px in all
three languages), and a word that does not fit is wrapped by the existing `overflow-wrap: break-word`. After the fix:
overflow 0 at 768 and 800 px for kk, ru and en.

### 3.2 D-02 — root cause and fix

Evidence (Google Chrome, `/no-such-page-e2e.html?lang=en`, before the fix): `getAttribute('href')` = `#main`,
`document.baseURI` = `http://127.0.0.1:<port>/`, resolved `a.href` = `http://127.0.0.1:<port>/#main`, `location.href` =
`…/no-such-page-e2e.html?lang=en`. After Tab + Enter the URL became `/?lang=en#main` and `body[data-page]` = `home`.

Root cause: a fragment-only URL is resolved against the document's **base URL**, not against the current address.
`404.html` needs `<base href="/">` (AGENTS.md; checked by the static test) so that its relative links and assets work
at any depth, but the same base also turns `#main` into `/#main` — a different document. The main pages have no
`<base>`, so their base URL is the page itself and the bug stays hidden there.

Fix (`assets/js/nav.js`, `initNav`, which runs on every page): every same-page link (`a[href^="#"]`, today the skip
link) gets `href = location.pathname + location.search + '#…'`, so it resolves to the current document whatever the
`<base>` is. The value is refreshed on `focus` and `mousedown`, because the language switch changes `?lang=` with
`history.replaceState`; a stale query would make the browser reload instead of scrolling. `<base href="/">` stays.
After the fix: `a.href` = `…/no-such-page-e2e.html?lang=en#main`; Tab + Enter keeps `body[data-page]` = `notFound`
and focuses `<main>`. Limitation: without JavaScript the 404 skip link still resolves to `/#main` (no HTML-only
fix is possible while `<base href="/">` is kept and the 404 page is served at arbitrary URLs).

Run 3 replaced this workaround: `404.html` no longer has `<base href="/">`; its local URLs are root-absolute
(`/assets/css/style.css`, `/assets/js/main.js`, `/index.html`, …, `/contact.html#privacy`), so they work at any URL,
and `href="#main"` resolves to the 404 page itself, also without JavaScript. The `a[href^="#"]` rewrite in `nav.js`
was removed. Checked manually in Google Chrome (`/no-such-page.html` and `/deep/missing/path/`, JavaScript on and
off): status 404, stylesheet loaded, Tab + Enter on the skip link keeps the URL path, adds `#main`, focuses `<main>`
and `body[data-page]` stays `notFound`.

### 3.3 D-03 — open conflict between two tests

AC-07 requires the skip link of every page, including the 404 page, to resolve to the page's own path. The
`NFR-04 NFR-06` link check strips the `#hash` from every `a[href]` and requires HTTP 200 for the rest. For the 404 page
that URL is, by definition, a 404, so no site change can satisfy both. Before the D-02 fix the check passed only
because the broken skip link pointed to `/`. A same-document anchor causes no HTTP request, so the likely correct
fix is in the test (check that the anchor's target id exists instead of fetching it), but that changes a test and is
left for the author to decide. No test was changed in run 2.

Run 3 (decision by the author): the link check now treats same-page links (`#id`, or the current page's URL +
`#id`) as fragment navigation — the element with that id must exist on the page — and requests every other internal
link and asset as before (status 200 required). Result: passes in both browsers; the 404 page's skip link target
`#main` exists.

### 3.4 D-04 — open conflict between the header/footer identity test and root-absolute URLs in 404.html

The unit test `FR-07 NFR-02` compares the `<header class="site-header">` and `<footer class="site-footer">` markup of
every page with `index.html` character by character. The run 3 task requires every local URL in `404.html` to be
root-absolute and the other pages to behave as before (relative URLs, which also work when the files are opened
with `file://`). Both cannot hold at the same time: the header and footer of `404.html` now differ from the other
pages only in the leading `/` of eight `href` values. Possible fixes, not done in run 3 because the task did not
allow changing this test or the other pages: (a) let the test compare the 404 header/footer after removing the
leading `/` of local URLs, or (b) make the URLs of all pages root-absolute (changes `file://` behaviour of the
main pages). Needs a decision.

Run 4 (decision by the author: option (a)): the test compares the header and footer of `404.html` after ignoring
the leading `/` of local URLs (`raw.replace(/(href|src)="\/(?!\/)/g, '$1="')`, only for `404.html`); all other
characters must still be identical. Root-absolute URLs in `404.html` stay enforced by the AC-15 static test. The
main pages keep relative URLs (`file://` still works). Result: `npm test` 31/31 pass. **D-04 fixed.**

### 3.5 D-05 — root cause and fix

Found only on the deployed site (`evidence/test_e2e_deployed_run2.log`), never locally, because the local server
answers in a few milliseconds. `contact.js` passed `t('form.issueFrom')` / `t('form.issueFooter')` to
`buildIssueBody`; before any dictionary is loaded `t()` returns `undefined` and the English defaults were used,
although the page text (Kazakh HTML fallback) is Kazakh. Fix: `FALLBACK_LABELS` in `contact.js` holds the Kazakh
labels and is used while no dictionary is loaded; a unit test keeps it equal to `kk.json`. New browser test
`D-05 AC-09` delays every dictionary by 3 s and sends the form at once: it failed before the fix
(`evidence/test_e2e_D-05_before_fix.log`, actual `From: Әлия`) and passes after it (`test_e2e_D-05_after_fix.log`).
`i18n.js` now also sets `data-i18n-state` on `<html>` ("loaded" / "fallback") when the dictionary request has
finished; `waitLang` in the browser tests waits for it, so the tests no longer race the dictionary download.
Run 6 (local): `npm test` 32/32; `npm run test:e2e` 50 tests, 48 pass, 0 fail, 2 skipped (AC-15).

## 4. Observations (not failures)

O-1, O-2 and O-3 were resolved in run 3 by updating the documents (`requirements.md`, `design.md`).

- **O-1** `docs/requirements.md` AC-05 / R-04 and `docs/design.md` §6 say "the **English** text stays", but the code,
  README and AGENTS.md use **Kazakh** as the HTML fallback and default language (`DEFAULT_LANG = 'kk'`). The tests check
  the implemented, AGENTS.md behaviour (Kazakh). The requirement text should be updated.
- **O-2** AC-08 in `requirements.md` and `design.md` §9 mention axe; AGENTS.md says "Playwright only (no axe)". The
  accessibility checks were written with Playwright only (headings, landmarks, labels, names, ids, contrast, focus).
- **O-3** `design.md` §3 shows `css/`, `js/`, `i18n/` and `tests/unit/*.test.js`; the real paths are
  `assets/css`, `assets/js`, `content/i18n` and `tests/*.test.mjs`.
- **O-4** AC-15 must be re-run against the deployed site: `BASE_URL=https://<subdomain>/ npm run test:e2e`.

## 5. Run 5 (repository name)

The GitHub repository was created with the name `se-website`, so the contact form target, the unit test U-contact
expected URL, README, package.json and the docs/diagrams were changed from `yelnur-website` to `se-website`.
Result: `npm test` 31/31 pass; `npm run test:e2e` 48 tests, 46 pass, 0 fail, 2 skipped (AC-15, deployed site only).
Logs: `evidence/test_unit_run5.log`, `evidence/test_e2e_run5.log`.

## 6. Deployed site (https://sh-yelnur.infinityfreeapp.com/)

Uploaded through the InfinityFree File Manager (`*.html`, `.htaccess`, `assets/`, `content/` of commit bb07de6).
Tests: `BASE_URL=https://sh-yelnur.infinityfreeapp.com/ BROWSERS=<browser> npm run test:e2e`, one browser at a time.

| Run | Log | Tests | Pass | Fail | Notes |
|-----|-----|-------|------|------|-------|
| Deployed 1 | `test_e2e_deployed_run1.log` | 48 | 0 | 0 (48 cancelled) | The setup step failed, so all 48 tests were cancelled: every request got the host's bot-check page (`aes.js`, cookie `__test`); the suite could not read the dictionaries. Test harness extended (bot check passed once, cookie reused). |
| Deployed 2 | `test_e2e_deployed_run2.log` | 48 | 33 | 15 | Found **D-05** (form labels before the dictionary loads). Other failures: host refused connections for a while (`ERR_CONNECTION_REFUSED`) and the check cookie from Chrome was not accepted from Chromium (fixed: each browser passes the check itself). |
| Deployed 3 (Chrome) | `test_e2e_deployed_run3_chrome.log` | 25 | 13 | 12 | The test computer lost its internet connection during the run (`ERR_INTERNET_DISCONNECTED`, `ERR_NETWORK_CHANGED`). Not a site result; repeated. |
| Deployed 4 (Chrome) | `test_e2e_deployed_run4_chrome.log` | 25 | 24 | 1 | Only failure: FR-12 AC-16, see H-01. |
| Deployed 4 (Chromium) | `test_e2e_deployed_run4_chromium.log` | 25 | 24 | 1 | Same single failure (H-01). |

AC-15 (http → https redirect) passed on the host in both browsers. Screenshots of the deployed site:
`evidence/screenshots_deployed/` (7 pages × 3 languages × desktop/mobile, per browser).
Headers checked with a real browser session (`evidence/deployed_headers_check.log`): `http://` → 301 to `https://`;
HSTS `max-age=31536000`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` present;
HTML/CSS/JS/JSON served with `charset=utf-8`; unknown pages and `docs/*.md` return 404.

Hosting limitations observed:

- **H-01** A URL with an encoded slash (`assets/..%2fdocs%2fcontext.md`) is answered by the host's front proxy with its
  own 404 page (stylesheet from 404tutorial.com) before Apache sees it, so the site's styled 404 page cannot be shown.
  The status is 404 and the file is not served, so the protection works (`evidence/deployed_404_check.log`). The test
  is left unchanged and this case is recorded as a host limitation.
- **H-02** The host sets its own technical cookie `__test` (bot check, not HttpOnly, about 6 hours) on the first visit.
  The site itself still sets no cookie; the privacy text already says that the host may set a technical cookie.
- **H-03** After many requests in a short time the host may refuse connections for a while, so the deployed tests are
  run one browser at a time.

## 7. Run 7 (iteration 3: owner review — English as the default language)

After reviewing the deployed site I decided that every new visitor should see English first. Changes:
`DEFAULT_LANG = 'en'`; `pickLanguage` uses `?lang=` → stored choice → English (the browser language is no longer
used); the fallback text in all seven HTML files is now the English dictionary text (`<html lang="en">`, title,
description, every `data-i18n` element, ENG button pressed); `FALLBACK_LABELS` (D-05) are the English labels.
Tests changed to the new requirement (not weakened): pickLanguage order, AC-05 fallback (English, both unit tests and
the browser test), AC-05 no-JS pages (English), AC-04 new visitors with ru/de/kk browsers start in English, D-05
labels (English). One check was made stricter: every `data-i18n` fallback text in the HTML must equal `en.json`.
Result: `npm test` 32/32 (`evidence/test_unit_run7.log`); `npm run test:e2e` 50 tests, 48 pass, 0 fail,
2 skipped (AC-15, deployed only) (`evidence/test_e2e_run7.log`, screenshots `evidence/screenshots_run7/`).

### 7.1 Deployed site after iteration 3 (commit ec31796 uploaded through the File Manager)

| Run | Log | Tests | Pass | Fail | Notes |
|-----|-----|-------|------|------|-------|
| Deployed 5 (Chrome) | `test_e2e_deployed_run5_chrome.log` | 25 | 22 | 3 | The host answered one request with `502 Bad Gateway` and two pages timed out (H-03); FR-12 AC-16 also includes H-01. |
| Deployed 5 (Chromium) | `test_e2e_deployed_run5_chromium.log` | 25 | 24 | 1 | Only FR-12 AC-16 (H-01). |
| Deployed 6 (Chrome) | `test_e2e_deployed_run6_chrome.log` | 25 | 8 | 17 | The test computer lost its internet connection during the run (`ERR_INTERNET_DISCONNECTED`). Not a site result. |
| Deployed 7 (Chrome) | `test_e2e_deployed_run7_chrome.log` | 25 | 0 | 25 | Same: no internet on the test computer for the whole run. Not a site result. |
| Deployed 8 (Chrome) | `test_e2e_deployed_run8_chrome.log` | 25 | 24 | 1 | Only FR-12 AC-16 (H-01). |

Final deployed result for iteration 3: 24/25 in Chrome (run 8) and 24/25 in Chromium (run 5); the only failing check is
the host limitation H-01. Screenshots: `evidence/screenshots_deployed_run5/`.

## 8. Run 8 (iteration 4: no flash of the English text, D-06)

Found by the owner on the deployed site: when moving to another page in Kazakh or Russian, the English fallback text
was shown first and then replaced, and the text "squeezed" for 1-2 seconds. Cause: the HTML is English (iteration 3)
and the chosen language is applied only after `i18n.js` has fetched the dictionary. Fix: `assets/js/lang-boot.js`, a
small classic script in `<head>` of every page, reads `?lang=` or the stored choice before the first paint; for
Kazakh or Russian it adds `i18n-pending` to `<html>`, which hides the body (`style.css`) until `i18n.js` has applied
the language (or decided on the fallback). A 3 s failsafe shows the page anyway; without JavaScript nothing is hidden.
New browser test D-06 samples every animation frame and fails if the English h1 is visible on a Kazakh or Russian
page; it also checks the failsafe with `main.js` blocked. It failed before the fix
(`evidence/test_e2e_D-06_before_fix.log`: "education.html?lang=kk: English h1 was visible before the kk text") and
passes after it (`evidence/test_e2e_D-06_after_fix.log`). The D-05 test now delays the dictionaries by 6 s (longer
than the failsafe), because a Kazakh page can no longer be used before its dictionary arrives; the D-05 check itself
is unchanged. First full run: D-05 failed in both browsers for exactly this reason (`evidence/test_e2e_run8_attempt1.log`).
Result: `npm test` 32/32 (`evidence/test_unit_run8.log`); `npm run test:e2e` 52 tests, 50 pass, 0 fail, 2 skipped
(AC-15, deployed only) (`evidence/test_e2e_run8.log`, screenshots `evidence/screenshots_run8/`).

### 8.1 Deployed site after iteration 4 (commit d44d12c uploaded through the File Manager)

| Browser | Log | Tests | Pass | Fail | Notes |
|---------|-----|-------|------|------|-------|
| Chrome | `test_e2e_deployed_run9_chrome.log` | 26 | 25 | 1 | Only FR-12 AC-16 (H-01). D-06 passes on the host. |
| Chromium | `test_e2e_deployed_run9_chromium.log` | 26 | 25 | 1 | Only FR-12 AC-16 (H-01). |

Screenshots: `evidence/screenshots_deployed_run9/`.
