import { afterEach, describe, expect, it, vi } from "vitest";

const init = vi.hoisted(() => vi.fn());

vi.mock("@sentry/nextjs", () => ({
  init,
  replayIntegration: () => ({}),
  captureRouterTransitionStart: vi.fn(),
}));

const configs = [
  ["server", () => import("../../../sentry.server.config")],
  ["edge", () => import("../../../sentry.edge.config")],
  ["client", () => import("../../instrumentation-client")],
] as const;

describe.each(configs)("%s Sentry configuration", (_name, loadConfig) => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    init.mockClear();
  });

  it.each([
    ["production", "https://example.test/1", undefined, true],
    ["production", "https://example.test/1", "true", false],
    ["production", "", undefined, false],
    ["development", "https://example.test/1", undefined, false],
  ])("enables only with production, a DSN and no disable flag", async (nodeEnv, dsn, disabled, enabled) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DISABLED", disabled);

    await loadConfig();

    expect(init).toHaveBeenCalledOnce();
    expect(init.mock.calls[0][0]).toMatchObject({ dsn, enabled });
  });
});
