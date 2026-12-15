import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { dateTimeFormat, durationFormat, numberFormat, pluralRules } from "./intl-formatters";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("intl formatters", () => {
  it("returns the same formatter for the same locale and options", () => {
    expect(dateTimeFormat("fr", { month: "long" })).toBe(dateTimeFormat("fr", { month: "long" }));
    expect(numberFormat("de")).toBe(numberFormat("de"));
    expect(pluralRules("en")).toBe(pluralRules("en"));
  });

  it("returns a different formatter for a different locale or options", () => {
    expect(dateTimeFormat("fr", { month: "long" })).not.toBe(
      dateTimeFormat("de", { month: "long" }),
    );
    expect(dateTimeFormat("fr", { month: "long" })).not.toBe(
      dateTimeFormat("fr", { month: "short" }),
    );
  });

  it("formats with the requested locale and options", () => {
    expect(
      dateTimeFormat("fr", { month: "long", timeZone: "UTC" }).format(Date.UTC(2024, 0, 1)),
    ).toBe("janvier");
  });

  it("returns the same formatter for options in a different order", () => {
    expect(dateTimeFormat("fr", { month: "long", year: "numeric" })).toBe(
      dateTimeFormat("fr", { year: "numeric", month: "long" }),
    );
  });

  it("keeps one cache for every copy of the module", () => {
    const cache = (globalThis as Record<symbol, Map<unknown, Map<string, unknown>>>)[
      Symbol.for("use-wc.intl-formatters")
    ];
    const formatter = numberFormat("de", { style: "percent" });
    expect([...cache.get(Intl.NumberFormat)!.values()]).toContain(formatter);
  });

  it("throws a clear error without Intl.DurationFormat", () => {
    vi.stubGlobal("Intl", { ...Intl, DurationFormat: undefined });
    expect(() => durationFormat("en")).toThrow(/Intl\.DurationFormat isn't supported/);
  });
});
