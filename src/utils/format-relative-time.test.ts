import { describe, expect, it } from "vite-plus/test";
import { formatRelativeTime, formatRelativeTimeParts } from "./format-relative-time";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function ago(milliseconds: number) {
  return new Date(NOW - milliseconds).toISOString();
}

function ahead(milliseconds: number) {
  return new Date(NOW + milliseconds).toISOString();
}

function format(value: string, options: { relativestyle?: string; numeric?: string } = {}) {
  return formatRelativeTime(value, { lang: "en-US", now: NOW, ...options });
}

describe("formatRelativeTime", () => {
  describe("unit boundaries", () => {
    it("shows now under a minute when numeric is auto", () => {
      expect(format(ago(0))).toBe("now");
      expect(format(ago(59 * SECOND))).toBe("now");
      expect(format(ahead(59 * SECOND))).toBe("now");
    });

    it("shows seconds under a minute when numeric is always", () => {
      expect(format(ago(59 * SECOND), { numeric: "always" })).toBe("59 seconds ago");
      expect(format(ahead(30 * SECOND), { numeric: "always" })).toBe("in 30 seconds");
    });

    it("switches to minutes at 60 seconds", () => {
      expect(format(ago(60 * SECOND))).toBe("1 minute ago");
      expect(format(ago(59 * MINUTE + 59 * SECOND))).toBe("59 minutes ago");
    });

    it("switches to hours at 60 minutes", () => {
      expect(format(ago(HOUR))).toBe("1 hour ago");
      expect(format(ago(23 * HOUR))).toBe("23 hours ago");
      expect(format(ago(24 * HOUR - 1))).toBe("23 hours ago");
    });

    it("switches to days at 24 hours, by elapsed time", () => {
      expect(format(ago(24 * HOUR))).toBe("yesterday");
      expect(format(ago(47 * HOUR))).toBe("yesterday");
      expect(format(ago(48 * HOUR))).toBe("2 days ago");
      expect(format(ago(24 * HOUR), { numeric: "always" })).toBe("1 day ago");
      expect(format(ahead(24 * HOUR))).toBe("tomorrow");
    });

    it("switches to weeks at 7 days", () => {
      expect(format(ago(6 * DAY))).toBe("6 days ago");
      expect(format(ago(7 * DAY))).toBe("last week");
      expect(format(ago(14 * DAY))).toBe("2 weeks ago");
      expect(format(ago(30 * DAY - 1))).toBe("4 weeks ago");
      expect(format(ahead(21 * DAY))).toBe("in 3 weeks");
    });

    it("shows a medium date at 30 days or more", () => {
      expect(format(ago(30 * DAY))).toBe("Nov 15, 2026");
      expect(format("2026-03-01T12:00:00Z")).toBe("Mar 1, 2026");
      expect(format(ahead(60 * DAY))).toBe("Feb 13, 2027");
    });
  });

  describe("relativestyle", () => {
    it("formats each style", () => {
      expect(format(ago(3 * HOUR), { relativestyle: "long" })).toBe("3 hours ago");
      expect(format(ago(3 * HOUR), { relativestyle: "short" })).toBe("3 hr. ago");
      expect(format(ago(3 * HOUR), { relativestyle: "narrow" })).toBe("3h ago");
    });

    it("falls back to long when the style is unrecognized", () => {
      expect(format(ago(3 * HOUR), { relativestyle: "wide" })).toBe("3 hours ago");
    });
  });

  it("formats in the given locale", () => {
    expect(formatRelativeTime(ago(3 * DAY), { lang: "de-DE", now: NOW })).toBe("vor 3 Tagen");
    expect(formatRelativeTime(ahead(2 * HOUR), { lang: "es-ES", now: NOW })).toBe(
      "dentro de 2 horas",
    );
  });

  it("accepts a Unix timestamp in milliseconds", () => {
    expect(format(String(NOW - 5 * MINUTE))).toBe("5 minutes ago");
  });

  it("returns an empty string for an empty or invalid value", () => {
    expect(format("")).toBe("");
    expect(format("   ")).toBe("");
    expect(format("not a date")).toBe("");
    expect(formatRelativeTime(undefined)).toBe("");
  });
});

describe("formatRelativeTimeParts", () => {
  it("returns the ISO time and the full localized date and time", () => {
    const result = formatRelativeTimeParts("2026-12-12T12:00:00Z", { lang: "en-US", now: NOW });
    expect(result?.datetime).toBe("2026-12-12T12:00:00.000Z");
    expect(result?.title).toContain("Saturday, December 12, 2026");
  });
});
