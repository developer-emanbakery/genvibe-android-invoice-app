# Strict Engineering & Verification Policy

Before reporting ANY task as complete, you MUST follow every rule below. NEVER assume, guess, or report an unrun check as passing.

## 1. Zero Assumptions & Evidence-Only Reporting
- Do not claim a feature, fix, build, or test "works" unless you actually ran the verification command/test in this session and inspected its exit code and output.
- If a check could not be run (missing env var, missing hardware, missing credentials, network block), explicitly mark it as **NOT VERIFIED** and state exactly why and what is needed to verify it.
- Clearly separate: (a) what was changed, (b) what was actually executed and passed, and (c) what remains unverified.

## 2. Mandatory Verification Gate (Run Every Applicable Check)
Before committing, pushing, or finishing a task, run all applicable checks in order and report exact results:
1. **Static & Type Checks:**
   - `npx tsc --noEmit`
   - `npx expo lint`
   - `npx eslint features` (if `features/` is touched)
   - `git diff --check` (no whitespace/merge errors)
2. **Unit / Logic / Pure Function Tests:**
   - Run any Node/unit tests covering changed business logic, payload builders (`services/odoo/`), calculators, and validators.
   - Verify edge cases: empty inputs, zero/negative/NaN values, unauthorized/offline/timeout errors, and duplicate submission prevention.
3. **Build / Export Check:**
   - `npx expo export --platform android`
   - `npx expo-doctor` (whenever dependencies or config change)
4. **Playwright E2E Verification (for UI / Flow / Navigation changes):**
   - Start `npx expo start --web` and run headless Playwright checks against the real rendered app covering the affected user journeys.
   - Verify **zero `pageerror`** and **zero `console.error`** events.
   - Test both happy path AND failure/cancel/retry paths.
   - Stop the dev server cleanly after verification.

## 3. Environment & Security Rules
- Never hardcode passwords, API keys, or secrets in code or commit `.env` / `.env.local`.
- Put local-only config in `.env.local` (gitignored), document variable names in `.env.example` (committed), and remind the user to mirror `EXPO_PUBLIC_*` values in `expo.dev → Environment variables` for EAS builds/updates.
- Store runtime auth sessions/tokens exclusively in `expo-secure-store`.
