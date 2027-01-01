# OBAID DOCTRINE — International Platform Audit & Change Log

Date: 2027-01-01
Repository: `ObaidDoctrine/ObaidDoctrine.github.io`
Production branch: `main` (unchanged)
Working branch: `agency-redesign/audit-2027-01-01`
Production deployment: not performed.

## 1. Repository and architecture audit

- GitHub repository access confirmed; default branch is `main`.
- Recursive Git tree inspected: 842 tracked entries, including 183 HTML documents.
- Existing platform is a static HTML/CSS/JavaScript site. No root `package.json` was found; a framework migration is not justified by the inspected architecture.
- Shared stylesheet: `styles.css` (137,404 bytes before this change; 143,114 bytes after the initial design layer).
- Shared navigation script: `mobile-navigation.js` (15,495 bytes before palette alignment).
- PWA assets include `manifest.json`, `pwa-register.js` and `sw.js`.
- The repository also contains GitHub Actions workflows for public-site Playwright E2E, SEO metadata, internal links, placeholder checks and related quality gates.

## 2. Existing feature inventory

The repository contains:
- English and Urdu homepages and localized content routes.
- Psychology, Human Behaviour, Relationships, Marriage & Family, Self Improvement, Society & Life and Research sections.
- English and Urdu article libraries.
- Ten English Mind Tests and ten Urdu Mind Tests, with a shared educational scoring engine and result metadata.
- Assessment and learning resources, profile/about/contact pages, author portfolio, app/PWA resources, authentication routes and content publishing assets.
- Existing mobile navigation, language switcher, article audio, social sharing, consent banner, analytics, advertising integration and service-worker support.

The Mind Tests engine explicitly describes the tests as educational self-reflection, not diagnosis or clinical scoring. This behavior was preserved.

## 3. SEO baseline

- `robots.txt` points to the official sitemap.
- Sitemap contains 174 URLs; every sitemap URL maps to an existing HTML file in the repository tree.
- Nine HTML documents are not listed in the sitemap. Inspection shows these include the 404 page, authentication routes, and utility/learning pages marked `noindex`; this is not automatically a sitemap defect.
- English and Urdu homepage metadata includes canonical URLs, paired hreflang links, Open Graph/Twitter metadata and JSON-LD structured data.
- Homepage JSON-LD includes WebSite and Organization entities.
- Article metadata and bilingual hreflang are already part of the existing site architecture.
- Existing SEO validation workflow runs `scripts/check-seo-metadata.mjs`.

No route rename, redirect, canonical, sitemap, robots directive or article-content deletion was made in this change set.

## 4. Existing design and technical risks

1. Several generations of design CSS coexist: the shared stylesheet has accumulated legacy and later theme overrides, while homepage critical CSS also defines its own values.
2. Some old design documentation describes earlier palettes and should not be treated as the current source of truth.
3. The mobile navigation injects its own CSS at runtime; palette alignment must account for those styles, not just the shared stylesheet.
4. The shared CSS contains very small metadata/eyebrow labels. These should be reviewed separately from body text for legibility and zoom behavior.
5. Some standalone utility pages use their own local styling and do not inherit the shared theme. They need a separate route-by-route decision before any visual migration.
6. A repository-level code review cannot prove browser rendering, Core Web Vitals, WCAG conformance or third-party consent behavior.

## 5. Five reference projects reviewed

### Hallmark — `Nutlope/hallmark`
Its current skill emphasizes preserving content and wiring during redesign, a deliberate visual direction, real-browser rendering checks, reduced motion, visible focus, no invented facts and a rendered slop-lint pass. It explicitly says not to run a Hallmark redesign on an existing design unless Hallmark is named. This project was studied as a quality reference; its installer and Puppeteer/Chrome lint were not run in this GitHub-only workflow.

### Emil Kowalski Skills — `emilkowalski/skills`
The design-engineering skill requires deciding whether motion is useful before adding it, reusing existing tokens, avoiding `transition: all`, preferring transform/opacity and shipping reduced-motion behavior with the interaction. The existing mobile navigation was retained; the new visual polish uses restrained CSS only.

### Impeccable — `pbakaus/impeccable`
The project provides design critique and audits for usability, accessibility, performance, theming and responsive behavior, plus deterministic anti-pattern checks. Its README documents installation through `npx impeccable install` and project initialization. The review principles were applied; its CLI was not installed into this static repository.

### UI UX Pro Max — `nextlevelbuilder/ui-ux-pro-max-skill`
Its skill includes design-system generation, stack-specific guidance, 141 UX guidelines and prioritized checks for accessibility, touch targets, performance, responsive layout, typography and motion. It explicitly supports HTML-based web stacks. The guidance was applied to the design layer; its local Python search scripts were not installed or executed here.

### Anthropic Official Skills — `anthropics/skills`
The repository documents the Agent Skills structure: self-contained folders with a `SKILL.md`, metadata, instructions and supporting resources. These are agent instructions, not website runtime libraries. Their reusable workflow/documentation pattern was considered; no Claude-specific plugin was added to the production website.

## 6. Changes implemented on the working branch

| File | Change |
|---|---|
| `styles.css` | Added a shared premium international design layer: pure-white canvas, deep-teal primary, navy headings, calmer reading colours, accessible focus, refined buttons/forms/footer and restrained hover motion. Scoped away from auth pages and opt-in `data-design` previews. |
| `mobile-navigation.js` | Aligned the injected mobile menu palette to deep teal, navy and white; corrected language-control foreground contrast. Existing menu behavior and focus management were preserved. |
| `manifest.json` | Updated PWA background to white and theme colour to deep teal. |
| `index.html` | Updated browser theme colour only; page content, metadata, schema and routes were retained. |
| `ur/index.html` | Updated browser theme colour only; Urdu content, RTL direction, metadata, schema and routes were retained. |
| `docs/INTERNATIONAL-DESIGN-SYSTEM.md` | Added the canonical design tokens, interaction rules, localization and accessibility targets. |

## 7. Static validation performed

- CSS opening and closing brace counts match after the changes.
- PWA manifest parses as valid JSON.
- English and Urdu homepage canonical, description, hreflang and JSON-LD presence checks pass.
- Mobile navigation no longer contains the superseded teal palette literals checked during this pass.
- Sitemap URL-to-file mapping: 174 of 174 URLs resolve to tracked HTML paths.
- Authentication page was explicitly excluded from the global design layer to avoid overriding its intentionally separate styling.

## 8. Not yet validated

- Full Playwright E2E and language-purity tests have not been run.
- No visual screenshots or browser interaction test were available in this execution.
- No real-device Android or iOS testing was performed.
- No Lighthouse, PageSpeed, CrUX or field Core Web Vitals results were collected.
- WCAG 2.2 AA has not been certified; contrast sampling and assistive-technology testing remain.
- No full 183-page visual regression or security/secrets audit is claimed.
- No production deployment, paid service activation or production traffic change was performed.

## 9. Existing release controls and deployment notes

The repository's `.github/workflows/public-site-e2e.yml` runs Playwright checks on pull requests and includes a read-only live consent/GA4 network check. The current `.github/workflows/pages-deployment.yaml` deploys production only on pushes to `main`; its pull-request path performs a read-only deployment-safety check. A legacy Cloudflare preview job is restricted to one specifically named older branch and does not match this working branch. No PR was opened during this audit, so CI has not yet run against these changes and no deployment was triggered.

A separate open draft PR #116 already exists for a global teal rebrand, and draft PR #140 covers a homepage hero copy QA change. Neither was modified or merged by this work.

Recommended next gate: review this branch's diff, run the existing local Playwright and SEO workflows in a controlled environment, inspect screenshots at 360/390/768/1024/1366/1440/1920 widths, then decide whether to open a PR. Merge to `main` and production deployment remain separate approval steps.
