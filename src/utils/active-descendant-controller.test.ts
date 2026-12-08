import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import { ActiveDescendantController } from "./active-descendant-controller";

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
    expect(input.getAttribute("aria-activedescendant")).toBe("result-3");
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
});
