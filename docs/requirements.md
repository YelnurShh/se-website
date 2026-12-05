# Requirements baseline and Agile plan (T1)

Project: personal website of Shakhar Yelnur — KBTU Software Engineering, TSIS #01.
Source of facts: `docs/context.md`. Nothing outside that file is published.

## 1. Target audience

- Course teacher and teaching assistants who grade TSIS #01.
- Classmates and KBTU students who want to know who I am.
- Possible future contacts (universities for a master's degree abroad, employers) who find my GitHub.
- Kazakh-, Russian- and English-speaking visitors on desktop and mobile.

## 2. User goals

- Quickly understand who I am: name, KBTU, major (Information Systems).
- See education, completed subjects, hobbies, achievement, activities, projects and future plans.
- Read everything in Kazakh, Russian or English and switch language on any page.
- Find a safe way to contact me or open my GitHub profile.

## 3. Scope

In scope:
- Multi-page static website (HTML, CSS, JavaScript ES modules), light "paper and ink" sketchbook style.
- Pages: Home, Education, Life (hobbies, achievement, extracurricular), Projects, Plans, Contact (with privacy statement).
- Runtime language switching kk / ru / en using JSON dictionaries.
- Contact form that prepares a GitHub issue (no e-mail, no server).
- Unit tests (Node.js test runner) and browser tests (Playwright in Google Chrome and Playwright Chromium), at least 12 tests.
- Deployment on an InfinityFree free subdomain over HTTPS.

## 4. Constraints

- Static files only: no PHP, no database, no e-mail sending (InfinityFree free plan).
- No frameworks, no npm runtime dependencies, no build step.
- Do not buy hosting, domains or subscriptions.
- Only facts from `docs/context.md`; private data is never published.
- Twin rule: the site must not look like my twin brother's site (he uses a dark theme, a single-page timeline and a build step — none of these are used here).
- Deadline: December 06, 2026.

## 5. Risks

| ID | Risk | Mitigation |
|----|------|------------|
| R-01 | Site looks similar to the twin brother's site | Different visual style, multi-page structure, different language mechanism; compare before release |
| R-02 | AI-generated text adds invented facts | Every text checked against `docs/context.md`; review step before each commit |
| R-03 | Poor Kazakh/Russian translation | I review all translations myself; one native speaker in manual testing |
| R-04 | JSON dictionary fails to load (network, wrong path on host) | English text is already in the HTML as fallback (Kazakh before iteration 3) |
| R-05 | InfinityFree limits (free SSL delay, caching, file manager issues) | Deploy early, check HTTPS, keep a source backup in GitHub |
| R-06 | Accidental leak of private data in repo or commits | Privacy checklist, search repo for phone/e-mail patterns before release |

## 6. Exclusions

- No login / authentication (optional in the brief, not implemented).
- No photos (none supplied), no private gallery.
- No company logos or screenshots of the Astana Motors project.
- No grades, documents, phone, address, e-mail, prize amount.
- No backend, analytics, cookies or third-party trackers.
- No extra languages beyond kk / ru / en.

## 7. Functional requirements

| ID | Requirement |
|----|-------------|
| FR-01 | The Home page shows a short introduction (name, KBTU, major) and a clearly visible language selector. |
| FR-02 | The Education page shows KBTU, the major Information Systems and the previous high school (School No. 264, Kyzylorda). |
| FR-03 | The Education page lists the completed subjects Object-Oriented Programming, Computer Networks and Principles of Programming with short accurate descriptions. |
| FR-04 | The Life page shows hobbies (drawing, swimming, handicrafts), the achievement (2nd place at Inofest with twin brother, cash prize, amount not shown) and extracurricular activities (hiking, nature with family). |
| FR-05 | The Projects page describes the Astana Motors request/meeting websites without a link, logo or screenshot. |
| FR-06 | The Plans page shows future plans: master's degree abroad, then career growth. |
| FR-07 | Every page has the same main navigation to all six pages and marks the current page. |
| FR-08 | Every page has a language switcher (kk / ru / en) that translates all text, navigation, buttons, validation messages, page title and meta description without reloading. |
| FR-09 | The chosen language is remembered when the visitor moves to another page or returns later. A new visitor sees English first (changed in iteration 3 after my review of the deployed site; before: browser language, then Kazakh). A page opened in the chosen language never shows the English text first (iteration 4, D-06). |
| FR-10 | The Contact page has a form (optional name or nickname, topic, message) that validates input and opens a pre-filled GitHub "new issue" page in the site repository. |
| FR-11 | The Contact page shows the GitHub profile link and a short privacy statement. |
| FR-12 | Unknown URLs show a custom 404 page with a link back to Home. |

## 8. Non-functional requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-01 | Responsiveness | Layout works without horizontal scroll from 320 px to 1920 px width; navigation collapses to a menu button below 768 px. |
| NFR-02 | Usability | Any page is reachable from any other page in at most 2 clicks; the language switcher is in the same place on every page. |
| NFR-03 | Accessibility | Semantic HTML (header, nav, main, footer), correct `lang` attribute, skip link, keyboard access, visible focus, text contrast at least 4.5:1 (WCAG 2.1 AA). |
| NFR-04 | Privacy | No private data from the "Omitted" list in HTML, JSON, comments or commits; no cookies, analytics or third-party requests. |
| NFR-05 | Security | Site served only over HTTPS; user input is never inserted as HTML (textContent / URL encoding only); no secrets in the repository; basic Content-Security-Policy meta tag. |
| NFR-06 | Performance | Total page weight under 300 KB, no external fonts or libraries; Lighthouse performance score at least 90 on mobile. |
| NFR-07 | Maintainability | Content is stored in `content/i18n/kk.json`, `ru.json`, `en.json` with the same keys; CSS in one stylesheet with custom properties; JS split into small ES modules; README and AGENTS.md describe commands and conventions. |
| NFR-08 | Compatibility / encoding | UTF-8 everywhere; Kazakh letters (ә, ғ, қ, ң, ө, ұ, ү, һ, і) display correctly in current Chrome, Firefox, Safari and Edge. |

## 9. User stories and acceptance criteria

**US-01** — As a teacher, I want to see who the student is on the first screen, so that I can check the required content fast.
- AC-01: Given I open the Home page, When it loads, Then I see the name, KBTU, the major and links to all sections.
- AC-02: Given I am on any page, When I use the navigation, Then I can reach Education, Life, Projects, Plans and Contact.

**US-02** — As a Kazakh-speaking visitor, I want to switch the site to Kazakh, so that I can read it in my language.
- AC-03: Given I am on any page, When I choose "ҚАЗ", Then all visible text, buttons and the page title change to Kazakh and `<html lang>` becomes `kk`.
- AC-04: Given I chose Russian on one page, When I open another page, Then it is shown in Russian.
- AC-05: Given a dictionary file cannot be loaded, When I switch language, Then the English text stays visible and a short message is shown instead of an empty page. (Changed in iteration 3: the fallback was Kazakh.)

**US-03** — As a mobile visitor, I want the site to be readable on my phone, so that I do not need to zoom.
- AC-06: Given a 375 px wide screen, When I open any page, Then there is no horizontal scroll and the menu button opens the navigation.

**US-04** — As a keyboard or screen-reader user, I want accessible navigation, so that I can use the site without a mouse.
- AC-07: Given I press Tab on a page, When focus moves, Then the first stop is "Skip to content", focus is always visible and all links and buttons are reachable.
- AC-08: Given the automated accessibility checks (written with Playwright, no axe), When they run on each page, Then there are no serious problems.

**US-05** — As a visitor, I want to contact Yelnur without seeing his private data, so that I can ask a question safely.
- AC-09: Given I fill topic and message correctly, When I press "Send via GitHub", Then a new tab opens the GitHub new-issue page of the site repository with my text pre-filled.
- AC-10: Given the message is empty or too short, When I press the button, Then an error message in the current language appears next to the field and nothing opens.
- AC-11: Given I type `<script>` in the form, When it is processed, Then it is not executed and is only URL-encoded.

**US-06** — As a possible university or employer, I want to see real skills and a professional link, so that I can trust the information.
- AC-12: Given I open the Projects page, When I read it, Then I see the Astana Motors websites description and no link, logo or screenshot of the company.
- AC-13: Given I open the Contact page, When I click the GitHub link, Then https://github.com/YelnurShh opens in a new tab with `rel="noopener noreferrer"`.

**US-07** — As the site owner, I want no private data on the site, so that my privacy is protected.
- AC-14: Given the release files, When an automated test searches them, Then no phone number, e-mail address or prize amount is found.
- AC-15: Given the deployed site, When I open it with `http://`, Then it is served over HTTPS.

**US-08** — As a visitor who follows a broken link, I want a helpful error page, so that I do not get lost.
- AC-16: Given I open a non-existing URL, When the server answers, Then a 404 page with a link to Home is shown.

## 10. Prioritized backlog (MoSCoW)

| # | Item | Links | Priority | Iteration |
|---|------|-------|----------|-----------|
| B-01 | Page skeleton: 6 pages, shared header/nav/footer, semantic HTML | FR-07, NFR-03 | Must | 1 |
| B-02 | Content in English for all sections (from context.md only) | FR-01..FR-06, FR-11 | Must | 1 |
| B-03 | "Paper and ink" stylesheet, responsive layout, mobile menu | NFR-01, NFR-02 | Must | 1 |
| B-04 | JSON i18n module, kk/ru/en dictionaries, remembered language | FR-08, FR-09, NFR-07 | Must | 1 |
| B-05 | Contact form with validation and GitHub issue link | FR-10, NFR-05 | Must | 1 |
| B-06 | First deploy to InfinityFree over HTTPS | NFR-05 | Must | 1 |
| B-07 | Unit tests (i18n, validation, URL builder) + Playwright tests, at least 12 | AC-01..AC-16 | Must | 2 |
| B-08 | Accessibility pass: Playwright checks, contrast, focus, alt text | NFR-03, AC-07, AC-08 | Must | 2 |
| B-09 | Translation review by me + native speaker user test | NFR-08, R-03 | Must | 2 |
| B-10 | Privacy scan test and CSP meta tag | NFR-04, NFR-05, AC-14 | Should | 2 |
| B-11 | 404 page in three languages | FR-12, AC-16 | Should | 2 |
| B-12 | Fix findings from the agentic code review | NFR-07 | Should | 2 |
| B-13 | Performance check (Lighthouse), small sketch-style SVG decorations | NFR-06 | Could | 2 |
| B-14 | Light page-transition / "ink" animations with `prefers-reduced-motion` | — | Could | 2 |
| B-15 | Login area, photo gallery, extra languages, dark theme | — | Won't | — |

**Iteration 1 — first working version:** B-01 … B-06. Goal: all pages and three languages work locally and on InfinityFree (Checkpoint #03).

**Iteration 2 — quality:** B-07 … B-14. Goal: tests, accessibility, translation review, review fixes, final deploy (Checkpoints #04 and #05).

## 11. Checkpoint change log

| Checkpoint | Date | What changed after feedback |
|------------|------|-----------------------------|
| #01 Requirements approval | _to fill_ | _to fill_ |
| #02 Design approval | _to fill_ | _to fill_ |
| #03 Prototype review | _to fill_ | _to fill_ |
| #04 Quality review | _to fill_ | _to fill_ |
| #05 Launch review | _to fill_ | _to fill_ |
