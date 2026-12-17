import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-intl-relative-time";
import { UseIntlRelativeTime } from "./use-intl-relative-time";

const NOW = Date.parse("2026-12-15T12:00:00Z");

function getTimeElement(element: UseIntlRelativeTime): HTMLTimeElement {
  return element.shadowRoot!.querySelector("time")!;
}

async function renderRelativeTime(template: ReturnType<typeof html>) {
  render(template);
  const element = document.querySelector("use-intl-relative-time") as UseIntlRelativeTime;
  await element.updateComplete;
  return element;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("use-intl-relative-time", () => {
  it("renders a time element with the ISO time, full date title, and relative text", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time
        value="2026-12-12T12:00:00Z"
        lang="en-US"
      ></use-intl-relative-time>`,
    );
    const time = getTimeElement(element);
    expect(time.getAttribute("datetime")).toBe("2026-12-12T12:00:00.000Z");
    expect(time.getAttribute("title")).toContain("December 12, 2026");
    expect(time.textContent).toBe("3 days ago");
  });

  it("formats future times", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time
        value="2026-12-15T14:00:00Z"
        lang="en-US"
      ></use-intl-relative-time>`,
    );
    expect(getTimeElement(element).textContent).toBe("in 2 hours");
  });

  it("applies relativestyle and numeric", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time
        value="2026-12-14T12:00:00Z"
        relativestyle="short"
        numeric="always"
        lang="en-US"
      ></use-intl-relative-time>`,
    );
    expect(getTimeElement(element).textContent).toBe("1 day ago");
  });

  it("updates when value changes", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time
        value="2026-12-15T11:00:00Z"
        lang="en-US"
      ></use-intl-relative-time>`,
    );
    element.value = "2026-12-15T09:00:00Z";
    await element.updateComplete;
    expect(getTimeElement(element).textContent).toBe("3 hours ago");
  });

  it("updates when lang changes", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time
        value="2026-12-12T12:00:00Z"
        lang="en-US"
      ></use-intl-relative-time>`,
    );
    element.setAttribute("lang", "de-DE");
    await element.updateComplete;
    expect(getTimeElement(element).textContent).toBe("vor 3 Tagen");
  });

  it("renders an empty time element for an empty or invalid value", async () => {
    const element = await renderRelativeTime(
      html`<use-intl-relative-time value="not a date" lang="en-US"></use-intl-relative-time>`,
    );
    const time = getTimeElement(element);
    expect(time.textContent).toBe("");
    expect(time.hasAttribute("datetime")).toBe(false);
    element.value = "";
    await element.updateComplete;
    expect(getTimeElement(element).textContent).toBe("");
  });
});
