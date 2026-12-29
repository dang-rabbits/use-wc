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

describe("nav.tabs", () => {
  const links = html`
    <a id="current" href="#current" aria-current="page">Current</a>
    <a id="other" href="#other" aria-current="false">Other</a>
  `;

  function linkStyle(id: string) {
    return getComputedStyle(document.getElementById(id)!);
  }

  it("marks only the current link with the indicator", () => {
    render(html`<nav class="tabs" aria-label="Example">${links}</nav>`);

    expect(linkStyle("current").borderBlockEndWidth).toBe("2px");
    expect(linkStyle("current").borderBlockEndColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(linkStyle("other").borderBlockEndColor).toBe("rgba(0, 0, 0, 0)");
    expect(linkStyle("other").textDecorationLine).toBe("none");
  });

  it("matches the look of a use-tabs tab", async () => {
    render(html`
      <use-tabs aria-label="Example">${children}</use-tabs>
      <nav class="tabs" aria-label="Example">${links}</nav>
    `);
    await settleTabs();

    for (const [tab, link] of [
      ["first", "current"],
      ["second", "other"],
    ]) {
      for (const property of [
        "color",
        "backgroundColor",
        "borderBlockEndColor",
        "borderStartStartRadius",
        "fontSize",
        "fontWeight",
        "height",
        "paddingInlineStart",
      ] as const) {
        expect(linkStyle(link)[property], property).toBe(tabStyle(tab)[property]);
      }
    }
  });

  it("renders links in a list the same way", () => {
    render(html`
      <nav class="tabs" aria-label="Example">
        <ul id="list">
          <li><a id="current" href="#current" aria-current="page">Current</a></li>
          <li><a id="other" href="#other">Other</a></li>
        </ul>
      </nav>
    `);
    const top = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;

    expect(linkStyle("list").listStyleType).toBe("none");
    expect(linkStyle("list").paddingInlineStart).toBe("0px");
    expect(top("current")).toBe(top("other"));
  });

  it("scrolls links that don't fit instead of squeezing them", () => {
    render(html`
      <nav id="nav" class="tabs" aria-label="Example" style="inline-size: 120px">
        <ul>
          <li><a id="current" href="#current" aria-current="page">Current page</a></li>
          <li><a id="other" href="#other">Other page</a></li>
        </ul>
      </nav>
    `);
    const nav = document.getElementById("nav")!;
    const other = document.getElementById("other")!;

    expect(nav.scrollWidth).toBeGreaterThan(nav.clientWidth);
    expect(nav.scrollHeight).toBe(nav.clientHeight);
    expect(other.scrollWidth).toBe(other.clientWidth);
  });

  it("leaves links inside use-theme-escape alone", () => {
    render(html`
      <use-theme-escape>
        <nav id="nav" class="tabs" aria-label="Example">${links}</nav>
      </use-theme-escape>
    `);

    expect(linkStyle("nav").display).toBe("block");
    expect(linkStyle("nav").boxShadow).toBe("none");
    expect(linkStyle("current").borderBlockEndWidth).toBe("0px");
    expect(linkStyle("current").display).toBe("inline");
  });
});
