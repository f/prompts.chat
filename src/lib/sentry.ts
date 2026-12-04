/**
 * Whether Sentry reports from this build: errors, traces, logs and replays.
 *
 * Production builds report to prompts.chat's Sentry project unless
 * NEXT_PUBLIC_SENTRY_ENABLED is set to anything other than "true" or "1".
 * CI runs and the published Docker image set it to "false" to keep their
 * events out of that project.
 *
 * Next.js inlines NEXT_PUBLIC_ variables into the browser, server and edge
 * bundles when it builds, so the value the app was built with is the one that
 * counts. Keep the `process.env.NEXT_PUBLIC_SENTRY_ENABLED` reference literal,
 * or the inlining stops working.
 */
export function isSentryEnabled(): boolean {
  if (process.env.NODE_ENV !== "production") return false;

  const flag = process.env.NEXT_PUBLIC_SENTRY_ENABLED?.trim();
  if (!flag) return true;

  return flag.toLowerCase() === "true" || flag === "1";
}
