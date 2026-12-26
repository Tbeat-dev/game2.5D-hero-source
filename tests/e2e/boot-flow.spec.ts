/**
 * U3 Scenario 1: boot-flow.spec.ts
 * Verifies cold boot -> lobby transition, zero console errors, and boot latency.
 * Run with @playwright/test or via `npm run test:e2e:smoke`.
 */
import { buildE2eUrl, isAllowlistedConsoleMessage } from './helpers';

export const SCENARIO_ID = 'boot-flow';
export const TARGET_URL = buildE2eUrl({ seed: 123 });
export const CHECK_ALLOWLIST = isAllowlistedConsoleMessage;

/**
 * Playwright Test spec template (requires @playwright/test installed locally).
 * Active CI/container execution runs through `tests/e2e/runner.mjs --suite=boot`.
 */
export const PLAYWRIGHT_STEPS = [
  'goto /?e2e=1&seed=123',
  'wait for main[data-screen="lobby"] (record bootMs)',
  'assert zero non-allowlisted console errors / pageerrors',
  'assert invariants (1)-(8)',
];
