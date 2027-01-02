# OBAID DOCTRINE — Automation Implementation Foundation

## Scope and safety

This proposal uses the existing static HTML/CSS/JavaScript website and GitHub Actions architecture.

It does not change the main branch, DNS, nameservers, domain ownership, canonical URLs, robots.txt, sitemap policy, Cloudflare Pages, Vercel, production settings, website pages, assets, analytics, advertising, or consent configuration.

No paid service, API credential, database, external hosting service, or third-party browser script is introduced.

## Existing automation to reuse

The repository already has Playwright public-site E2E tests, live SEO/canonical auditing, bilingual metadata and internal-link validation, Cloudflare Pages deployment and post-deployment verification. Reuse these rather than creating parallel replacements.

## Added in this proposal

### Europe PMC research discovery

- Workflow: `.github/workflows/psychology-research-discovery.yml`
- Script: `scripts/research-discovery-europepmc.py`
- Runs weekly or manually after the workflow is enabled on the default branch.
- Queries the public Europe PMC REST API for recent psychology and behaviour-related records.
- Produces Markdown and JSON artifacts containing source-provided metadata and abstracts.
- Does not create article drafts, alter the website, infer evidence quality, or publish content.
- Requires human verification of the full paper, DOI, methods, limitations, and relevance.

### CodeQL

- Workflow: `.github/workflows/codeql-security-scan.yml`
- Runs on relevant JavaScript changes, weekly, or manually.
- Uses GitHub CodeQL JavaScript/TypeScript analysis.
- Requires GitHub Actions and code-scanning support and permissions.
- Findings are reports for review; this workflow does not change application code or security policy.

## Not activated by this branch

A draft pull request does not activate these schedules on the default branch. GitHub Actions schedules generally operate from the default branch after merge. No merge or deployment is authorized by this change.

## Central automation decision

n8n is the preferred candidate for cross-service orchestration, but it is not installed or connected by this repository-only change. Before deployment, choose an owner-controlled hosting location, confirm backup and update responsibility, configure HTTPS and access control, and supply credentials through n8n's credential vault or an approved secrets manager. Do not put tokens in workflow files, repository files, issues, or logs.

GitHub Actions remains the repository-native scheduler and CI runner for tasks that do not need a separate orchestration server. Avoid adding Make, Zapier, Activepieces, Pipedream, Windmill, Kestra, Dify, LangGraph, CrewAI, or Flowise until a specific workflow requirement justifies the extra operational burden.

## Credential-dependent integrations

- Google Search Console API and GA4 Data API: owner-authorized Google Cloud project, API enablement, OAuth/service-account configuration, and property access.
- n8n: owner-controlled hosting and secure admin bootstrap.
- Sentry: account/project and DSN, with privacy and consent review before browser instrumentation.
- Cloud object-storage backup: provider account, encrypted credentials, retention policy, and restore test.

Credentials must be added by the owner using GitHub Actions secrets or the service's supported credential manager. Never commit credentials.

## Privacy and editorial safeguards

- Research discovery is metadata collection, not a systematic review.
- Do not collect raw answers from psychological self-reflection tests unless there is a documented, consented, privacy-reviewed need.
- Do not add advertising, analytics, session replay, or AI scripts without separate consent, performance, and privacy review.
- Psychology content, translations, mind-test interpretation, and publication remain subject to human editorial approval.
- Do not describe educational mind tests as clinical diagnoses.

## Validation and rollout

1. Review the pull request diff and workflow permissions.
2. Confirm the PR does not trigger production deployment; the current Cloudflare deploy job is guarded to run only on pushes to `main`.
3. Review CodeQL and research discovery workflow results after merge and manual execution.
4. Configure external credentials only when ownership, access scope, cost, and privacy implications are approved.
5. Keep production deployment separate from this proposal.
