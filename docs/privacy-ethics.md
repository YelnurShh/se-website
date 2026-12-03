# Content, privacy and ethics (T2)

All content comes from `docs/context.md` (facts supplied by me, the owner). Texts are written in English first,
then translated to Kazakh and Russian with AI help and reviewed by me.

## 1. Content inventory (kk / ru / en)

Legend: **Public** = shown on the site, **Private** = known but kept off the site, **Omitted** = never collected or published.
"Owner" = who owns the information or the rights to it.

| # | Content block | Page | kk | ru | en | Source | Owner | Classification |
|---|---------------|------|----|----|----|--------|-------|----------------|
| C-01 | Name: Shakhar Yelnur / Шахар Елнұр / Шахар Елнур | all | yes | yes | yes | Me | Me | Public |
| C-02 | Short introduction (student at KBTU, Information Systems) | Home | yes | yes | yes | Me (text drafted with AI, checked by me) | Me | Public |
| C-03 | University: KBTU (Kazakh-British Technical University), major Information Systems | Education | yes | yes | yes | Me | Me | Public |
| C-04 | Previous high school: School No. 264, Kyzylorda | Education | yes | yes | yes | Me | Me | Public |
| C-05 | Completed subjects: OOP, Computer Networks, Principles of Programming + what they taught | Education | yes | yes | yes | Me | Me | Public |
| C-06 | Hobbies: drawing, swimming, handicrafts | Life | yes | yes | yes | Me | Me | Public |
| C-07 | Achievement: 2nd place at Inofest (Kyzylorda) with twin brother Shakhar Yernur, cash prize | Life | yes | yes | yes | Me | Me and my brother (shared achievement) | Public (brother's name needs his permission, see §3) |
| C-08 | Prize amount | — | — | — | — | Me | Me | Private |
| C-09 | Extracurricular: hiking in the mountains, time in nature with family | Life | yes | yes | yes | Me | Me | Public |
| C-10 | Project: websites for Astana Motors (requests, meeting organisation) — text only | Projects | yes | yes | yes | Me | Me (description); Astana Motors owns its name, brand and the systems | Public (text only) |
| C-11 | Astana Motors link, logo, screenshots | — | — | — | — | — | Astana Motors | Omitted |
| C-12 | Future plans: master's degree abroad, then career growth | Plans | yes | yes | yes | Me | Me | Public |
| C-13 | GitHub profile link https://github.com/YelnurShh | Contact, footer | yes | yes | yes | Me | Me | Public |
| C-14 | Contact form (optional name or nickname, topic, message) -> GitHub issue in se-website repo | Contact | yes | yes | yes | Me (code) | Me | Public |
| C-15 | Privacy statement | Contact | yes | yes | yes | Me | Me | Public |
| C-16 | Navigation labels, buttons, validation messages, page titles, meta descriptions, 404 text | all | yes | yes | yes | Me | Me | Public |
| C-17 | Sketch-style decorations (SVG lines, paper texture) | all | — | — | — | Drawn/written by me as inline SVG/CSS | Me | Public |
| C-18 | Icons (menu, GitHub, language) | all | — | — | — | Hand-written inline SVG by me (no icon library) | Me | Public |
| C-19 | Fonts | all | — | — | — | System font stack, nothing downloaded | — | Public |
| C-20 | Photographs | — | — | — | — | None supplied | — | Omitted |
| C-21 | Certificates / diploma scans | — | — | — | — | Not used | Me | Omitted |
| C-22 | Phone, home address, e-mail, grades, documents, ID numbers | — | — | — | — | — | Me | Private / omitted |
| C-23 | Names of other family members | — | — | — | — | — | Family | Omitted ("family" only, no names) |

No external photographs, icons, certificates or third-party media are used, so there are no third-party licenses to track.

## 2. Contact method

Chosen method: **contact form that prepares a GitHub issue**, plus a link to my GitHub profile.

- The visitor writes a topic and a message and may add a name or nickname (optional, up to 60 characters).
  JavaScript validates them and opens
  `https://github.com/YelnurShh/se-website/issues/new?title=...&body=...` with the text URL-encoded.
- The visitor reviews and submits the issue from their own GitHub account. The site itself sends and stores nothing.
- Why no personal data is exposed:
  - My e-mail and phone never appear in HTML, JSON or JavaScript (nothing for spam bots to collect).
  - No server, database or e-mail service, so there is no stored visitor data to leak.
  - The site does not ask for the visitor's e-mail or phone. The name field is optional; if it is filled, the
    name is added to the issue body ("From: …") and the field hint says it will be visible in the public issue.
- Limitation, written in the privacy statement: GitHub issues are **public**. The form shows a note
  "Do not write personal data in the message" in all three languages. Visitors need a GitHub account.

## 3. Privacy and ethical risk assessment

| Risk | What can go wrong | Measures | Residual risk |
|------|-------------------|----------|---------------|
| Oversharing | Publishing phone, address, school details beyond the name, family names, prize amount, grades | Only the "public" items above; family mentioned without names; prize amount omitted; automated test scans release files for phone/e-mail patterns; repo history checked before release | Low |
| Third-party person | Twin brother Shakhar Yernur is named in the Inofest achievement | Ask him for permission before publishing; if he says no, write "with my brother" without the name | Low after permission |
| Copyright | Using Astana Motors logos/screenshots, stock photos, copied texts, design copied from sample sites or from my brother | No company logos or screenshots; own inline SVG; system fonts; texts written for this site; sample sites only studied for ideas; twin rule checked | Low |
| False claims | AI adds skills, technologies, results, links or numbers that are not true | Only facts from `docs/context.md`; every generated text compared line by line; no "expert", no percentages, no invented project details; Astana Motors project described only as "websites for receiving requests and organising meetings" | Low |
| Bias in generated text | AI text becomes boastful, stereotypical, or translations change meaning or tone between kk/ru/en | Neutral, factual tone; I review each translation; same keys and structure in all three JSON files; native speaker reads Kazakh version during user testing | Medium (translation quality) |
| Account security | Takeover of GitHub or InfinityFree account, leaked passwords or FTP credentials in the repo | Enable 2FA on GitHub (owner to confirm); strong unique passwords in a password manager; FTP credentials never committed (`.gitignore`, no config files with secrets); no passwords in the submission package | Low |
| Visitor privacy | Visitor writes personal data in a public GitHub issue | Warning text next to the form; the site itself sets no cookies and has no tracking or analytics; language choice stored only in the visitor's own `localStorage` | Low |
| Host cookie (review R-04) | The free hosting provider (InfinityFree) may put a security check in front of the site that sets a technical cookie (for example `__test`), so a claim "this site uses no cookies" could be untrue | Privacy statement in all three languages says only what is true in both cases: the site itself sets no cookies and uses no analytics; the free hosting provider may set a technical security cookie. To be checked after deploy in DevTools → Application → Cookies on the first visit and with `curl -sI https://<subdomain>/` | Low |

## 4. Privacy statement (text for the Contact page, English master)

> This site itself sets no cookies and uses no analytics; the free hosting provider may set a technical security
> cookie. Your language choice is saved only in your browser.
> The contact form does not send anything by itself: it opens a GitHub issue page that you can review and submit
> from your own GitHub account. GitHub issues are public, so please do not write personal data there.
> I do not publish my phone number, address or e-mail on this site.
