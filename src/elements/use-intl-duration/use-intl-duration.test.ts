import { afterEach, expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-intl-duration";
import { UseIntlDuration } from "./use-intl-duration";

function getTimeElement(element: UseIntlDuration): HTMLTimeElement {
  return element.shadowRoot!.querySelector("time")!;
}

async function renderDuration(template: ReturnType<typeof html>, selector = "use-intl-duration") {
  render(template);
  const element = document.querySelector(selector) as UseIntlDuration;
  await element.updateComplete;
  return element;
}

describe("use-intl-duration", () => {
  it("renders a time element with the duration in its datetime attribute", async () => {
    const element = await renderDuration(
      html`<use-intl-duration value="PT42H30M" lang="en-US"></use-intl-duration>`,
    );
    expect(getTimeElement(element).getAttribute("datetime")).toBe("PT42H30M");
  });

  describe("durationstyle", () => {
    it("defaults to the short style", async () => {
      const element = await renderDuration(
        html`<use-intl-duration value="PT42H30M" lang="en-US"></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("42 hr, 30 min");
    });

    it("formats the long style", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT42H30M"
          durationstyle="long"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("42 hours, 30 minutes");
    });

    it("formats the narrow style", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT42H30M"
          durationstyle="narrow"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("42h 30m");
    });

    it("formats the digital style", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H30M"
          durationstyle="digital"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1:30:00");
    });

    it("falls back to the short style when the style is unrecognized", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT42H30M"
          durationstyle="wide"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("42 hr, 30 min");
    });
  });

  describe("secondsdisplay", () => {
    it("hides zero seconds in the digital style with auto", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1:05");
    });

    it("shows hours and minutes for a zero duration with auto", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT0M"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("0:00");
    });

    it("shows non-zero seconds with auto", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M30S"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1:05:30");
    });

    it("uses the locale's separator with auto", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="fi-FI"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1.05");
    });

    it("shows zero seconds in the digital style with always", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="always"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1:05:00");
    });

    it("shows zero seconds in the narrow style with always", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="narrow"
          secondsdisplay="always"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1h 5m 0s");
    });

    it("keeps the style's default when the value is unrecognized", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="never"
          lang="en-US"
        ></use-intl-duration>`,
      );
      expect(getTimeElement(element).textContent).toBe("1:05:00");
    });

    it("reformats when the value changes", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="en-US"
        ></use-intl-duration>`,
      );
      element.value = "PT1H6M";
      await element.updateComplete;
      expect(getTimeElement(element).textContent).toBe("1:06");
    });

    it("reformats when the attribute changes", async () => {
      const element = await renderDuration(
        html`<use-intl-duration
          value="PT1H5M"
          durationstyle="digital"
          secondsdisplay="auto"
          lang="en-US"
        ></use-intl-duration>`,
      );
      element.removeAttribute("secondsdisplay");
      await element.updateComplete;
      expect(getTimeElement(element).textContent).toBe("1:05:00");
    });
  });

  it("keeps hours past 24 as hours", async () => {
    const element = await renderDuration(
      html`<use-intl-duration value="PT25H" lang="en-US"></use-intl-duration>`,
    );
    expect(getTimeElement(element).textContent).toBe("25 hr");
  });

  it("formats in the element's locale", async () => {
    render(html`
      <use-intl-duration id="english" value="PT42H30M" lang="en-US"></use-intl-duration>
      <use-intl-duration id="german" value="PT42H30M" lang="de-DE"></use-intl-duration>
    `);
    const englishElement = document.querySelector("#english") as UseIntlDuration;
    const germanElement = document.querySelector("#german") as UseIntlDuration;
    await englishElement.updateComplete;
    await germanElement.updateComplete;
    expect(getTimeElement(germanElement).textContent).toContain("42");
    expect(getTimeElement(germanElement).textContent).not.toBe(
      getTimeElement(englishElement).textContent,
    );
  });

  it("reformats when the value changes", async () => {
    const element = await renderDuration(
      html`<use-intl-duration value="PT42H30M" lang="en-US"></use-intl-duration>`,
    );
    element.value = "PT15M";
    await element.updateComplete;
    expect(getTimeElement(element).getAttribute("datetime")).toBe("PT15M");
    expect(getTimeElement(element).textContent).toBe("15 min");
  });

  it("renders an empty time element for an invalid value", async () => {
    const element = await renderDuration(
      html`<use-intl-duration value="forty-two hours" lang="en-US"></use-intl-duration>`,
    );
    expect(getTimeElement(element).hasAttribute("datetime")).toBe(false);
    expect(getTimeElement(element).textContent).toBe("");
  });

  it("renders an empty time element without a value", async () => {
    const element = await renderDuration(
      html`<use-intl-duration lang="en-US"></use-intl-duration>`,
    );
    expect(getTimeElement(element).hasAttribute("datetime")).toBe(false);
    expect(getTimeElement(element).textContent).toBe("");
  });

  describe("without Intl.DurationFormat", () => {
    const intlWithDurationFormat = Intl as unknown as Record<string, unknown>;
    const originalDurationFormat = intlWithDurationFormat.DurationFormat;

    afterEach(() => {
      intlWithDurationFormat.DurationFormat = originalDurationFormat;
    });

    it("shows the ISO 8601 value as is", async () => {
      delete intlWithDurationFormat.DurationFormat;
      const element = await renderDuration(
        html`<use-intl-duration value="PT42H30M" lang="en-US"></use-intl-duration>`,
      );
      expect(getTimeElement(element).getAttribute("datetime")).toBe("PT42H30M");
      expect(getTimeElement(element).textContent).toBe("PT42H30M");
    });
  });
});
