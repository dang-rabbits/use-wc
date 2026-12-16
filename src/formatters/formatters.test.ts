import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import {
  formatDatetime,
  formatDuration,
  formatNumber,
  formatRelativeTime,
  resolveLocale,
  subscribeToLocaleChanges,
} from "./formatters";

const originalLang = document.documentElement.getAttribute("lang");

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  if (originalLang === null) {
    document.documentElement.removeAttribute("lang");
  } else {
    document.documentElement.setAttribute("lang", originalLang);
  }
});

describe("use-wc/formatters", () => {
  it("doesn't define any components when imported", () => {
    expect(customElements.get("use-intl-datetime")).toBeUndefined();
    expect(customElements.get("use-intl-number")).toBeUndefined();
    expect(customElements.get("use-intl-duration")).toBeUndefined();
    expect(customElements.get("use-intl-relative-time")).toBeUndefined();
  });

  describe("formatDatetime", () => {
    it("formats with the component's attribute names", () => {
      expect(formatDatetime("2024-01-15T12:00:00Z", { datestyle: "long", lang: "en-US" })).toBe(
        "January 15, 2024",
      );
      expect(formatDatetime("14:30", { timestyle: "short", lang: "en-US" })).toBe("2:30 PM");
    });

    it("returns an empty string without a style or a valid value", () => {
      expect(formatDatetime("2024-01-15", { lang: "en-US" })).toBe("");
      expect(formatDatetime("not a date", { datestyle: "long", lang: "en-US" })).toBe("");
    });
  });

  describe("formatRelativeTime", () => {
    it("formats with the component's attribute names", () => {
      const now = Date.parse("2026-12-15T12:00:00Z");
      expect(
        formatRelativeTime("2026-12-12T12:00:00Z", { relativestyle: "short", lang: "en-US", now }),
      ).toBe("3 days ago");
      expect(
        formatRelativeTime("2026-12-14T12:00:00Z", { numeric: "always", lang: "en-US", now }),
      ).toBe("1 day ago");
    });

    it("returns an empty string for an invalid value", () => {
      expect(formatRelativeTime("not a date", { lang: "en-US" })).toBe("");
    });
  });

  describe("formatNumber", () => {
    it("formats with the component's attribute names", () => {
      expect(formatNumber("0.42", { numberstyle: "percent", lang: "en-US" })).toBe("42%");
      expect(
        formatNumber("-5", {
          numberstyle: "currency",
          currency: "USD",
          currencysign: "accounting",
          lang: "en-US",
        }),
      ).toBe("($5.00)");
    });

    it("returns an empty string for a currency style with no currency", () => {
      expect(formatNumber("5", { numberstyle: "currency", lang: "en-US" })).toBe("");
    });
  });

  describe("formatDuration", () => {
    it("formats with the component's attribute names", () => {
      expect(formatDuration("PT1H5M", { durationstyle: "narrow", lang: "en-US" })).toBe("1h 5m");
      expect(
        formatDuration("PT1H5M", {
          durationstyle: "digital",
          secondsdisplay: "always",
          lang: "en-US",
        }),
      ).toBe("1:05:00");
    });

    it("returns the ISO value without Intl.DurationFormat", () => {
      vi.stubGlobal("Intl", { ...Intl, DurationFormat: undefined });
      expect(formatDuration("PT1H5M", { lang: "en-US" })).toBe("PT1H5M");
    });
  });

  describe("without a lang", () => {
    it("formats in the page's lang", () => {
      document.documentElement.setAttribute("lang", "de-DE");
      expect(formatNumber("1234.5")).toBe("1.234,5");
    });

    it("matches a component with no lang of its own", async () => {
      await import("../elements/use-intl-number/use-intl-number");
      document.documentElement.setAttribute("lang", "fr-FR");
      const screen = render(
        html`<use-intl-number value="0.42" numberstyle="percent"></use-intl-number>`,
      );
      const element = screen.container.querySelector("use-intl-number")!;
      await element.updateComplete;
      expect(formatNumber("0.42", { numberstyle: "percent" })).toBe(
        element.shadowRoot!.querySelector("data")!.textContent,
      );
    });
  });

  it("resolves the page's lang, then the browser's language", () => {
    document.documentElement.setAttribute("lang", "fr");
    expect(resolveLocale()).toBe("fr");
    document.documentElement.removeAttribute("lang");
    expect(resolveLocale()).toBe(navigator.language);
  });

  it("calls subscribers when the page's lang changes until they stop", async () => {
    const callback = vi.fn();
    const stop = subscribeToLocaleChanges(callback);
    document.documentElement.setAttribute("lang", "ja");
    await new Promise((resolve) => setTimeout(resolve));
    expect(callback).toHaveBeenCalledTimes(1);
    stop();
    document.documentElement.setAttribute("lang", "ko");
    await new Promise((resolve) => setTimeout(resolve));
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
