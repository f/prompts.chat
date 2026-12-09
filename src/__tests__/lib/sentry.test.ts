import { describe, it, expect, afterEach, vi } from "vitest";
import { isSentryEnabled } from "@/lib/sentry";

describe("isSentryEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off outside production, whatever the flag says", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "true");
    expect(isSentryEnabled()).toBe(false);

    vi.stubEnv("NODE_ENV", "test");
    expect(isSentryEnabled()).toBe(false);
  });

  it("is on in production when the flag is not set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", undefined);
    expect(isSentryEnabled()).toBe(true);
  });

  it("honors the disable flag even when the enabled flag is set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DISABLED", "true");
    expect(isSentryEnabled()).toBe(false);
  });

  it("does not disable reporting for other disable flag values", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", undefined);
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DISABLED", "false");
    expect(isSentryEnabled()).toBe(true);
  });

  it("treats an empty flag as not set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "");
    expect(isSentryEnabled()).toBe(true);

    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", "   ");
    expect(isSentryEnabled()).toBe(true);
  });

  it.each(["false", "FALSE", "0", "no", "off"])("is off in production when the flag is %j", (flag) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", flag);
    expect(isSentryEnabled()).toBe(false);
  });

  it.each(["true", "True", " true ", "1"])("is on in production when the flag is %j", (flag) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_ENABLED", flag);
    expect(isSentryEnabled()).toBe(true);
  });
});
