# OBAID DOCTRINE — Premium International Design System

Status: implemented as a shared CSS layer on `agency-redesign/audit-2027-01-01`.
Scope: default public theme only. Authentication pages and opt-in `data-design` previews remain isolated.

## Brand direction

- Identity: Psychology, Human Behaviour, Human Development.
- Tagline: BETTER MIND • BETTER CHARACTER • BETTER LIFE.
- Primary: deep teal `#087F8C`.
- Strong teal: `#075B63`.
- Heading / ink: dark navy `#102A43`.
- Body copy: `#344B60`; secondary copy: `#526779`.
- Canvas: pure white `#FFFFFF`; subtle surface: `#F7FAFC`.
- Soft teal surface: `#E8F4F3`; border: `#DCE5EA`.
- Focus ring: `#087F8C`.

## Design principles

1. Content-first editorial layouts; do not turn every section into a repeated card grid.
2. Clear type hierarchy, readable line length and generous section spacing.
3. Deep teal is reserved for actions, active states and meaningful accents; white remains the main canvas.
4. Dark navy is used for headings and high-priority text.
5. Existing Inter and Urdu font-loading choices are retained; no font dependency was added.
6. Existing route structure, content, links, schema, canonical URLs and hreflang remain unchanged.
7. Existing authentication styling and opt-in design previews are explicitly excluded from the default-theme layer.

## Motion and interaction

- Hover polish is restricted to hover-capable devices.
- Only transform, border colour and shadow are animated in the new layer.
- Motion is disabled under `prefers-reduced-motion: reduce`.
- Existing mobile navigation behavior is preserved; its injected panel palette now follows the deep-teal system.
- The visible mobile language controls use white-on-deep-teal contrast.

## Localization

- English remains LTR and Urdu remains RTL through each page's existing `lang` and `dir` attributes.
- The language switcher remains visible and user-controlled.
- No automatic language redirect has been introduced.
- Urdu typography and translation content are not mass-rewritten.

## Accessibility targets

- WCAG 2.2 AA is the target, not a claim of completed certification.
- Maintain visible keyboard focus and semantic native controls.
- Keep interactive targets at least 44 × 44 CSS pixels where component geometry allows.
- Verify text contrast, 200% zoom, narrow viewport reflow, screen-reader names and keyboard operation in browser QA.
- Reduced-motion support remains mandatory.

## Implementation notes

The shared layer is appended to `styles.css` and scoped to `body:not([data-design]):not(.auth-page)`. It deliberately does not replace the site's existing information architecture or component behavior. The PWA manifest and homepage browser theme colour use the same deep-teal brand token.

## Deferred validation

Visual regression screenshots, real-device Android checks, WCAG contrast sampling across every route, Core Web Vitals measurements and the full Playwright suite still need to run against this branch before production release.
