# AGENTS.md

## Project overview
TrueStatement is a private, single-user parenting record app (a phone-friendly PWA). You log events, attach files, and each saved entry is sealed into a SHA-256 hash chain: append-only, with corrections added beside the original. It has free independent timestamps (OpenTimestamps or a public RFC 3161 TSA), an integrity check, search, and a PDF export with a verification appendix. Data lives local-first in the browser (IndexedDB), with an end-to-end encrypted backup copy on a free hosted database. Stack: Next.js + TypeScript on Vercel. Open source; record-keeping only, not legal advice.

## Setup and build commands
- Install: `TODO: confirm` (pnpm expected)
- Dev server: `TODO: confirm`
- Build: `TODO: confirm`
- Env vars needed (names only): `TODO: confirm`; source: Vercel env / local `.env.local` (never committed). See `.env.example`.

## Code style
- TypeScript strict. Formatter and linter: `TODO: confirm`.

## Testing
- Lint/typecheck: `TODO: confirm`
- Unit: `TODO: confirm`   E2E: `TODO: confirm`
- Add or update tests for the code you change; all checks green before a PR.

## Security
- Never commit secrets, .env files, or real personal data. Use env vars and the secret store.
- The server only ever stores ciphertext and hashes; plaintext entries and files never leave the device unencrypted.
- Validate input at trust boundaries. Found a committed secret? Stop and report it; it needs rotating.

## How to work (rules for agents)
1. Think first. Restate the task, state your assumptions, and ask when something is ambiguous instead of guessing. If a simpler approach exists, say so.
2. Simplest code that works. Write only what the task needs: no speculative features, options, or abstractions. If it could be half the size, make it half the size.
3. Surgical changes. Touch only lines the task requires; match the existing style; don't refactor, reformat, or "improve" unrelated code. Clean up only the leftovers your own change created.
4. Define a verifiable goal and check it. Before coding, decide what proves success (a failing test that should pass, a command output, a screenshot); loop until it does, and show that proof.

## PR and ship checklist
- Branch from the latest default branch; one task per branch. Title: `<area>: <summary>`.
- Before opening a PR: install, lint, typecheck, test, build all green locally.
- Secret check: `git diff --cached` shows no keys, tokens, passwords, .env files, or connection strings.
- PR body: what and why, how tested, proof (test output; screenshots for UI), risk level, rollback note.
- Wait for CI; fix red CI rather than merging around it. Address review comments.
- Deploy: previews fine after CI; production only with the owner's OK. After deploy, smoke-test the main path and note the commit. Broken production: roll back first, then investigate.
- Never: force-push the default branch or rewrite shared history; disable tests or checks to get green; add paid services, change billing, or touch DNS without approval.

## Gotchas
- 2026-11-28: Inspired by documented.co. Never copy its name, logo, or wording.
