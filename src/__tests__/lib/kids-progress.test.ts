import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllProgress,
  KIDS_PROGRESS_CHANGED_EVENT,
  completeLevel,
  getCompletedLevelsCount,
  getProgress,
  getTotalStars,
  isSectionCompleted,
  markSectionCompleted,
  resetProgress,
} from "@/lib/kids/progress";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("kids progress reset", () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: globalThis,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: storage,
      configurable: true,
      writable: true,
    });
  });

  it("returns fresh default progress after clearAllProgress in the same session", () => {
    completeLevel("1-1-meet-promi", 3);
    markSectionCompleted("1-1-meet-promi", 0);

    expect(getTotalStars()).toBe(3);
    expect(getCompletedLevelsCount()).toBe(1);
    expect(isSectionCompleted("1-1-meet-promi", 0)).toBe(true);

    clearAllProgress();

    expect(getTotalStars()).toBe(0);
    expect(getCompletedLevelsCount()).toBe(0);
    expect(getProgress()).toEqual({ levels: {}, totalStars: 0 });
    expect(isSectionCompleted("1-1-meet-promi", 0)).toBe(false);
  });

  it("returns fresh default progress and notifies listeners after resetProgress in the same session", () => {
    let events = 0;
    const listeners = new Map<string, Set<() => void>>();
    Object.defineProperty(globalThis, "addEventListener", {
      value: (type: string, fn: () => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "dispatchEvent", {
      value: (ev: Event) => {
        listeners.get(ev.type)?.forEach((fn) => fn());
        return true;
      },
      configurable: true,
      writable: true,
    });
    window.addEventListener(KIDS_PROGRESS_CHANGED_EVENT, () => {
      events += 1;
    });

    completeLevel("1-1-meet-promi", 2);
    markSectionCompleted("1-1-meet-promi", 0);
    expect(getTotalStars()).toBe(2);
    expect(isSectionCompleted("1-1-meet-promi", 0)).toBe(true);

    resetProgress();

    expect(getTotalStars()).toBe(0);
    expect(getCompletedLevelsCount()).toBe(0);
    expect(getProgress()).toEqual({ levels: {}, totalStars: 0 });
    expect(isSectionCompleted("1-1-meet-promi", 0)).toBe(false);
    expect(events).toBeGreaterThanOrEqual(2);
  });
});
