import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-menu/use-menu.ts";
import "../../elements/use-datalist/use-datalist.ts";
import "../../elements/use-option/use-option.ts";
import type { UseDatalist } from "../../elements/use-datalist/use-datalist.ts";
import type { UseMenu } from "../../elements/use-menu/use-menu.ts";

function background(element: Element) {
  return getComputedStyle(element).backgroundColor;
}

function waitForOpen(element: Element) {
  return new Promise<void>((resolve, reject) => {
    const deadline = Date.now() + 1000;
    const check = () => {
      if (element.matches(":popover-open")) {
        resolve();
      } else if (Date.now() > deadline) {
        reject(new Error("Timed out waiting for :popover-open"));
      } else {
        setTimeout(check, 10);
      }
    };
    check();
  });
}

function height(id: string) {
  return document.getElementById(id)!.getBoundingClientRect().height;
}

describe("menu", () => {
  it("sizes menu items to a 32px target", async () => {
    render(html`
      <use-menu aria-label="Menu">
        <button role="menuitem" id="item">Item</button>
        <button role="menuitemcheckbox" aria-checked="true" id="checkbox-item">
          Checkbox item
        </button>
      </use-menu>
    `);

    await customElements.whenDefined("use-menu");

    expect(height("item")).toBe(32);
    expect(height("checkbox-item")).toBe(32);
  });

  it("drops a datalist option's hover look once the keyboard moves past it", async () => {
    render(html`
      <input id="theme-fruit" list="theme-fruit-list" aria-label="Fruit" />
      <use-datalist id="theme-fruit-list" popover aria-label="Fruits">
        <use-option>Apple</use-option>
        <use-option>Banana</use-option>
        <use-option>Cherry</use-option>
      </use-datalist>
    `);

    const input = document.getElementById("theme-fruit") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;
    const options = Array.from(datalist.querySelectorAll("use-option"));
    const restingBackground = background(options[2]);

    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitForOpen(datalist);
    await userEvent.hover(options[0]);
    const highlightedBackground = background(options[0]);
    await userEvent.keyboard("{ArrowDown}");

    expect(options[0].matches(":hover")).toBe(true);
    expect(background(options[0])).toBe(restingBackground);
    expect(background(options[1])).toBe(highlightedBackground);
  });

  it("drops a menu item's hover look once the keyboard moves past it", async () => {
    render(html`
      <button popovertarget="theme-menu">Menu</button>
      <use-menu id="theme-menu" popover aria-label="Menu">
        <button role="menuitem">First</button>
        <button role="menuitem">Second</button>
        <button role="menuitem">Third</button>
      </use-menu>
    `);

    const trigger = document.querySelector("button") as HTMLButtonElement;
    const menu = document.getElementById("theme-menu") as UseMenu;
    await menu.updateComplete;
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));

    await userEvent.click(trigger);
    await waitForOpen(menu);
    const restingBackground = background(items[2]);
    await userEvent.hover(items[0]);
    expect(background(items[0])).not.toBe(restingBackground);
    await userEvent.keyboard("{ArrowDown}");

    expect(items[0].matches(":hover")).toBe(true);
    expect(background(items[0])).toBe(restingBackground);
  });

  it("hides checkmarks in an always-visible datalist too", async () => {
    render(html`
      <input id="visible-fruit" list="visible-fruits" aria-label="Fruit" />
      <use-datalist id="visible-fruits" aria-label="Fruits">
        <use-option>Apple</use-option>
        <use-option selected>Banana</use-option>
      </use-datalist>
    `);

    const datalist = document.getElementById("visible-fruits") as UseDatalist;
    await datalist.updateComplete;
    const indicators = datalist.options.flatMap((option) =>
      Array.from(option.shadowRoot!.querySelectorAll('slot[name$="selected-indicator"]')),
    );

    expect(indicators).toHaveLength(4);
    expect(indicators.every((slot) => getComputedStyle(slot).display === "none")).toBe(true);
  });

  it("gives an open datalist popover the menu's padding, not the generic popover reset", async () => {
    render(html`
      <use-menu aria-label="Menu" popover id="padding-menu">
        <button role="menuitem">Item</button>
      </use-menu>
      <input id="padding-fruit" list="padding-fruits" aria-label="Fruit" />
      <use-datalist id="padding-fruits" popover aria-label="Fruits">
        <use-option>Apple</use-option>
      </use-datalist>
    `);

    const menu = document.getElementById("padding-menu") as UseMenu;
    const input = document.getElementById("padding-fruit") as HTMLInputElement;
    const datalist = document.getElementById("padding-fruits") as UseDatalist;
    await datalist.updateComplete;
    menu.showPopover();
    const menuPadding = getComputedStyle(menu).padding;
    menu.hidePopover();

    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitForOpen(datalist);

    expect(getComputedStyle(datalist).padding).not.toBe("0px");
    expect(getComputedStyle(datalist).padding).toBe(menuPadding);
  });

  it("styles datalist popover options like menu items, without checkmark room", async () => {
    render(html`
      <use-menu aria-label="Menu" popover id="match-menu">
        <button role="menuitem">Apple</button>
        <button role="menuitem">Banana</button>
      </use-menu>
      <input id="match-fruit" list="match-fruits" aria-label="Fruit" />
      <use-datalist id="match-fruits" popover aria-label="Fruits">
        <use-option>Apple</use-option>
        <use-option selected>Banana</use-option>
      </use-datalist>
    `);

    const menu = document.getElementById("match-menu") as UseMenu;
    const input = document.getElementById("match-fruit") as HTMLInputElement;
    const datalist = document.getElementById("match-fruits") as UseDatalist;
    await datalist.updateComplete;
    const [option, selectedOption] = Array.from(datalist.querySelectorAll("use-option"));

    menu.showPopover();
    const menuItem = menu.querySelector("button") as HTMLButtonElement;
    const menuTextStart = menuItem.getBoundingClientRect().left;
    const menuPaddingStart = getComputedStyle(menuItem).paddingInlineStart;
    const hoveredMenuItem = menu.querySelectorAll("button")[1];
    await userEvent.hover(hoveredMenuItem);
    expect(hoveredMenuItem.matches(":focus-visible")).toBe(false);
    const menuHoverBackground = background(hoveredMenuItem);
    const menuHoverText = getComputedStyle(hoveredMenuItem).color;
    menu.hidePopover();

    input.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitForOpen(datalist);

    const indicators = [option, selectedOption].flatMap((candidate) =>
      Array.from(candidate.shadowRoot!.querySelectorAll('slot[name$="selected-indicator"]')),
    );
    expect(indicators.every((slot) => getComputedStyle(slot).display === "none")).toBe(true);
    expect(getComputedStyle(option).paddingInlineStart).toBe(menuPaddingStart);
    expect(option.getBoundingClientRect().left - datalist.getBoundingClientRect().left).toBe(
      menuTextStart - menu.getBoundingClientRect().left,
    );
    expect(background(option)).toBe(menuHoverBackground);
    expect(getComputedStyle(option).color).toBe(menuHoverText);
  });
});
