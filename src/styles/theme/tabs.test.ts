import { describe, expect, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-tabs/use-tabs";
import type { UseTabs } from "../../elements/use-tabs/use-tabs";

const children = html`
  <button type="button" aria-controls="first">First</button>
  <button type="button" aria-controls="second">Second</button>
  <section id="first">First</section>
  <section id="second">Second</section>
`;

function tabStyle(id: string) {
  return getComputedStyle(document.querySelector(`[aria-controls="${id}"]`)!);
}

function partStyle(name: string) {
  const element = document.querySelector("use-tabs")!;
  return getComputedStyle(element.shadowRoot!.querySelector(`[part="${name}"]`)!);
}

async function settleTabs() {
  await (document.querySelector("use-tabs") as UseTabs).updateComplete;
}

describe("tabs", () => {
  it("marks only the selected tab with the indicator", async () => {
    render(html`<use-tabs aria-label="Example">${children}</use-tabs>`);
    await settleTabs();

    expect(tabStyle("first").borderBlockEndWidth).toBe("2px");
    expect(tabStyle("first").borderBlockEndColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(tabStyle("second").borderBlockEndColor).toBe("rgba(0, 0, 0, 0)");
    expect(tabStyle("second").boxShadow).toBe("none");
  });

  it("puts the indicator beside the panel when vertical", async () => {
    render(html`<use-tabs orientation="vertical" aria-label="Example">${children}</use-tabs>`);
    await settleTabs();

    expect(tabStyle("first").borderBlockEndWidth).toBe("0px");
    expect(tabStyle("first").borderInlineEndWidth).toBe("2px");
    expect(partStyle("panel").paddingBlockStart).toBe("0px");
  });

  it("leaves tabs inside use-theme-escape alone", async () => {
    render(html`
      <use-theme-escape>
        <use-tabs orientation="vertical" aria-label="Example">${children}</use-tabs>
      </use-theme-escape>
    `);
    await settleTabs();

    expect(partStyle("tablist").boxShadow).toBe("none");
    expect(partStyle("panel").paddingInlineStart).toBe("0px");
    expect(tabStyle("first").borderInlineEndStyle).toBe("outset");
  });
});
