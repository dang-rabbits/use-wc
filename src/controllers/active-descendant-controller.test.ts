import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import { ActiveDescendantController } from "./active-descendant-controller";
import { morph, settle } from "../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../morph/morph";

describe("ActiveDescendantController", () => {
  it("drives a plain input and list without any custom elements", async () => {
    render(html`
      <input aria-label="Search" role="combobox" />
      <ul role="listbox" aria-label="Results">
        <li role="option" id="result-1">One</li>
        <li role="option" id="result-2" aria-disabled="true">Two</li>
        <li role="option" id="result-3">Three</li>
      </ul>
    `);

    const input = document.querySelector("input") as HTMLInputElement;
    const list = document.querySelector("ul") as HTMLUListElement;
    const items = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
    const changes: Array<HTMLElement | null> = [];
    const navigation = new ActiveDescendantController(null, {
      focusOwner: input,
      container: list,
      getOptions: () => items,
      wrap: false,
      homeAndEnd: false,
      onActiveChange: (option) => changes.push(option),
    });
    navigation.connect();
    input.focus();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(input.ariaActiveDescendantElement).toBe(items[2]);
    expect(items[2].hasAttribute("data-active")).toBe(true);

    await userEvent.keyboard("{Home}");
    expect(navigation.activeOption).toBe(items[2]);

    await userEvent.hover(items[0]);
    expect(navigation.activeOption).toBe(items[0]);
    expect(items[2].hasAttribute("data-active")).toBe(false);
    expect(changes).toEqual([items[0], items[2], items[0]]);

    navigation.disconnect();
    await userEvent.keyboard("{ArrowDown}");
    expect(navigation.activeOption).toBe(items[0]);
  });

  describe("morphing", () => {
    it("keeps the active option on the focus owner and option through a morph with the use-wc/morph hook", async () => {
      render(html`
        <input aria-label="Search" role="combobox" />
        <ul role="listbox" aria-label="Results">
          <li role="option">One</li>
          <li role="option">Two</li>
        </ul>
      `);

      const input = document.querySelector("input") as HTMLInputElement;
      const list = document.querySelector("ul") as HTMLUListElement;
      const items = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
      const navigation = new ActiveDescendantController(null, {
        focusOwner: input,
        container: list,
        getOptions: () => items,
      });
      navigation.connect();
      input.focus();

      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      morph(input, '<input aria-label="Search" role="combobox" />', idiomorphCallbacks);
      items.forEach((item) =>
        morph(item, `<li role="option">${item.textContent}</li>`, idiomorphCallbacks),
      );
      await settle();

      expect(input.ariaActiveDescendantElement).toBe(items[1]);
      expect(items[1].hasAttribute("data-active")).toBe(true);

      navigation.disconnect();
      expect(input.hasAttribute("aria-activedescendant")).toBe(false);
      expect(items[1].hasAttribute("data-active")).toBe(false);
    });
  });
});
