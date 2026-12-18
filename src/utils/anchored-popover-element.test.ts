import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { LitElement, css, html } from "lit";

import { AnchoredPopoverElement } from "./anchored-popover-element";

class TestAnchoredPopover extends AnchoredPopoverElement(LitElement, "--test-anchored-popover") {
  static styles = [
    super.styles,
    css`
      :host {
        color: rgb(255, 0, 0);
      }
    `,
  ];

  protected defaultAnchorElement() {
    return this.previousElementSibling;
  }

  get anchoredState() {
    return this.internals.states.has("anchored");
  }

  render() {
    return html`<slot></slot>`;
  }
}

customElements.define("test-anchored-popover", TestAnchoredPopover);

const anchorNameOf = (element: Element) =>
  getComputedStyle(element).getPropertyValue("anchor-name");

describe("AnchoredPopoverElement", () => {
  it("anchors to the default anchor element when anchortarget is unset", async () => {
    render(html`
      <button id="fallback">Fallback</button>
      <test-anchored-popover popover>Popup</test-anchored-popover>
    `);

    const popup = document.querySelector("test-anchored-popover") as TestAnchoredPopover;
    const fallback = document.getElementById("fallback") as HTMLElement;
    await popup.updateComplete;

    expect(popup.anchoredState).toBe(true);
    expect(anchorNameOf(fallback)).toContain("--test-anchored-popover");
    expect(popup.style.getPropertyValue("position-anchor")).toBe(anchorNameOf(fallback));
  });

  it("follows anchortarget changes and falls back when it is removed", async () => {
    render(html`
      <button id="first">First</button>
      <button id="second">Second</button>
      <test-anchored-popover popover anchortarget="first">Popup</test-anchored-popover>
    `);

    const popup = document.querySelector("test-anchored-popover") as TestAnchoredPopover;
    const first = document.getElementById("first") as HTMLElement;
    const second = document.getElementById("second") as HTMLElement;
    await popup.updateComplete;

    expect(anchorNameOf(first)).toContain("--test-anchored-popover");
    expect(anchorNameOf(second)).toBe("none");

    popup.anchortarget = "missing";
    await popup.updateComplete;

    expect(popup.anchoredState).toBe(false);
    expect(anchorNameOf(first)).toBe("none");

    popup.removeAttribute("anchortarget");
    await popup.updateComplete;

    expect(popup.anchoredState).toBe(true);
    expect(anchorNameOf(second)).toContain("--test-anchored-popover");
  });

  it("anchors only while it has the popover attribute", async () => {
    render(html`
      <button id="fallback">Fallback</button>
      <test-anchored-popover>Popup</test-anchored-popover>
    `);

    const popup = document.querySelector("test-anchored-popover") as TestAnchoredPopover;
    const fallback = document.getElementById("fallback") as HTMLElement;
    await popup.updateComplete;

    expect(popup.anchoredState).toBe(false);
    expect(anchorNameOf(fallback)).toBe("none");
    expect(popup.style.getPropertyValue("position-anchor")).toBe("");

    popup.setAttribute("popover", "");

    expect(popup.anchoredState).toBe(true);
    expect(anchorNameOf(fallback)).toContain("--test-anchored-popover");
    expect(popup.style.getPropertyValue("position-anchor")).toBe(anchorNameOf(fallback));

    popup.removeAttribute("popover");

    expect(popup.anchoredState).toBe(false);
    expect(anchorNameOf(fallback)).toBe("none");
    expect(popup.style.getPropertyValue("position-anchor")).toBe("");
  });

  it("defaults anchoralign to end start without writing it, and keeps subclass styles", async () => {
    render(html`
      <button>Anchor</button>
      <test-anchored-popover popover>Popup</test-anchored-popover>
    `);

    const popup = document.querySelector("test-anchored-popover") as TestAnchoredPopover;
    await popup.updateComplete;

    expect(popup.anchoralign).toBe("end start");
    expect(popup.hasAttribute("anchoralign")).toBe(false);

    popup.anchoralign = "start start";
    await popup.updateComplete;
    expect(popup.getAttribute("anchoralign")).toBe("start start");

    popup.removeAttribute("anchoralign");
    expect(popup.anchoralign).toBe("end start");
    expect(getComputedStyle(popup).color).toBe("rgb(255, 0, 0)");
  });
});
