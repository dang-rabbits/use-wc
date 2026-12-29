import { afterEach, describe, expect, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-tooltip/use-tooltip";
import type { UseTooltip } from "../../elements/use-tooltip/use-tooltip";

async function openTooltip() {
  const tooltip = document.querySelector("use-tooltip") as UseTooltip;
  await tooltip.updateComplete;
  tooltip.showPopover();
  return getComputedStyle(tooltip);
}

afterEach(() => {
  document.querySelector<UseTooltip>("use-tooltip:popover-open")?.hidePopover();
});

describe("tooltip", () => {
  it("has its own compact look instead of the popover surface", async () => {
    render(html`
      <button id="themed" type="button">Archive</button>
      <use-tooltip target="themed">Moves it out of your inbox</use-tooltip>
    `);
    const style = await openTooltip();

    expect(style.fontSize).toBe("12px");
    expect(style.paddingBlock).toBe("4px");
    expect(style.paddingInline).toBe("8px");
    expect(style.borderBlockStartColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("keeps the element's own look inside use-theme-escape", async () => {
    render(html`
      <use-theme-escape>
        <button id="escaped" type="button">Archive</button>
        <use-tooltip target="escaped">Moves it out of your inbox</use-tooltip>
      </use-theme-escape>
    `);
    const style = await openTooltip();

    expect(style.fontSize).toBe("14px");
    expect(style.borderBlockStartColor).not.toBe("rgba(0, 0, 0, 0)");
  });
});
