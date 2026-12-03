# Agentic code review — decisions

Reviewer: an AI agent (Claude Code, model Claude Opus 5.5), asked to review only; full prompt and answer are in the
AI evidence file (exchange E6). Every important finding was checked by me before deciding.

## How the findings were verified

| ID | My own check | Result |
|---|---|---|
| R-01 | Playwright, Chrome, 320 px, `scrollWidth - clientWidth` on index.html | kk 0 px, **ru 22 px**, en 0 px. Confirmed. |
| R-07 | `curl` against `npm run serve` | `/assets/..%2fdocs%2fcontext.md` → **200**, `/docs/context.md` → 404. Confirmed. |
| R-09 | `grep` for the local user name in the repository | Found in `tests/e2e/site.e2e.mjs`. Confirmed. |
| R-02 | Read AGENTS.md next to docs/context.md | The twin rule sentence is reversed. Confirmed. |
| R-05 | `npm test` | 27/27 pass, but testing.md still says 26/27. Confirmed. |
| R-03, R-10, R-11, R-13 | Read the CSS / JS / JSON lines quoted by the reviewer | Code matches the quotes. |
| R-04, R-06 | Cannot be checked before deployment | Marked "verify after deploy". |

## Decisions

| ID | Severity | Decision | Reason |
|---|---|---|---|
| R-01 | Medium | **Accepted** | Real overflow at 320 px in Russian. Fix: `minmax(0, 1fr)` track for `.hero` and `.page-intro`; add 320 px to the browser test viewports. |
| R-02 | Medium | **Accepted** | Wrong instruction for future AI sessions; corrected text. |
| R-03 | Medium | **Accepted** | Focus ring contrast ≈1.9:1 on the active language button. White outline on the active button. |
| R-04 | Medium | **Corrected** | The reviewer proposed a fixed sentence about the host cookie. I cannot confirm the cookie before deployment, so I changed the claim to something that is true in both cases: the site itself sets no cookies and has no analytics; the free hosting provider may set a technical security cookie. To be checked in DevTools after deploy. |
| R-05 | Medium | **Accepted** | testing.md is updated with run 4 and the D-04 test change. |
| R-06 | Low | **Accepted** | HSTS condition also accepts `X-Forwarded-Proto: https`. Verify with `curl -sI` after deploy. |
| R-07 | Low | **Accepted** | Dev server checks the allow-list against the normalised path. Test added for the encoded traversal. |
| R-08 | Low | **Corrected** | Instead of adding `?v=` version strings to every page, CSS and JS are sent with `no-cache` (revalidated with ETag). Simpler to maintain for a small site. |
| R-09 | Low | **Accepted** | The local path with the user name is removed from the repository; Playwright is loaded from `PLAYWRIGHT_MODULE` or the normal `playwright` package. |
| R-10 | Low | **Accepted** | The focus test compares styles before and after focus and checks outline contrast ≥ 3:1. |
| R-11 | Low | **Accepted** | Success text no longer claims that the tab opened. |
| R-12 | Low | **Rejected** | `aria-current` stays JavaScript-only. Without JavaScript the navigation still works and every page has its own `<h1>` and `<title>`; adding a per-page difference would break the rule that the header markup is identical on all pages, which is what keeps seven HTML files consistent. |
| R-13 | Low | **Accepted** | `autocomplete="nickname"`, `<div>` instead of nested `<aside>`, the "✗" sign hidden from screen readers. |

Summary: 10 accepted, 2 corrected, 1 rejected.
