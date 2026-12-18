import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-listbox-input";
import "../use-option/use-option";
import { UseListboxInput } from "./use-listbox-input";
import { UseOption } from "../use-option/use-option";
import { morph, settle } from "../../utils/morph-test-helpers";

async function renderListbox() {
  render(html`
    <use-listbox-input>
      <use-option value="1">One</use-option>
      <use-option value="2" disabled>Two</use-option>
      <use-option value="3">Three</use-option>
    </use-listbox-input>
  `);

  const listboxInput = document.querySelector("use-listbox-input") as UseListboxInput;
  await listboxInput.updateComplete;
  const options = Array.from(listboxInput.querySelectorAll<UseOption>("use-option"));
  return { listboxInput, options };
}

describe("use-listbox-input", () => {
  describe("accessible name", () => {
    it("names the shadow listbox with a label pointing at the element", async () => {
      render(html`
        <label for="fruits">Fruits</label>
        <use-listbox-input id="fruits"><use-option value="1">One</use-option></use-listbox-input>
      `);
      const listboxInput = document.querySelector("use-listbox-input") as UseListboxInput;
      await listboxInput.updateComplete;

      expect(listboxInput.listbox.ariaLabelledByElements).toEqual([
        document.querySelector("label"),
      ]);
    });

    it("forwards aria-label and aria-labelledby to the shadow listbox", async () => {
      render(html`
        <span id="heading">Toppings</span>
        <use-listbox-input aria-label="Fruits"
          ><use-option value="1">One</use-option></use-listbox-input
        >
      `);
      const listboxInput = document.querySelector("use-listbox-input") as UseListboxInput;
      await listboxInput.updateComplete;

      expect(listboxInput.listbox.ariaLabel).toBe("Fruits");

      listboxInput.setAttribute("aria-label", "Berries");
      listboxInput.setAttribute("aria-labelledby", "heading");
      await listboxInput.updateComplete;

      expect(listboxInput.listbox.ariaLabel).toBe("Berries");
      expect(listboxInput.listbox.ariaLabelledByElements).toEqual([
        document.getElementById("heading"),
      ]);
    });

    it("sets aria-multiselectable from multiple", async () => {
      const { listboxInput } = await renderListbox();

      expect(listboxInput.listbox.getAttribute("aria-multiselectable")).toBe("false");

      listboxInput.multiple = true;
      await listboxInput.updateComplete;

      expect(listboxInput.listbox.getAttribute("aria-multiselectable")).toBe("true");
    });
  });

  it("points the shadow listbox at the active light-DOM option", async () => {
    const { listboxInput, options } = await renderListbox();

    expect(listboxInput.listbox.ariaActiveDescendantElement).toBe(options[0]);
    expect(options[0].matches(":state(active)")).toBe(true);
  });

  it("moves the active option with the arrow keys, skipping disabled options and wrapping", async () => {
    const { listboxInput, options } = await renderListbox();
    listboxInput.listbox.focus();

    await userEvent.keyboard("{ArrowDown}");
    expect(listboxInput.activeOption).toBe(options[2]);

    await userEvent.keyboard("{ArrowDown}");
    expect(listboxInput.activeOption).toBe(options[0]);

    await userEvent.keyboard("{End}");
    expect(listboxInput.activeOption).toBe(options[2]);
    expect(options[0].matches(":state(active)")).toBe(false);
  });

  it("activates the hovered option", async () => {
    const { listboxInput, options } = await renderListbox();

    await userEvent.hover(options[2]);

    expect(listboxInput.activeOption).toBe(options[2]);
  });

  it("selects the active option with Enter", async () => {
    const { listboxInput, options } = await renderListbox();
    listboxInput.listbox.focus();

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    expect(options[2].selected).toBe(true);
    expect(listboxInput.value.get("__value")).toBe("3");
  });

  it("dispatches input then change when the user selects, with the value on the listbox", async () => {
    const { listboxInput, options } = await renderListbox();

    const events: string[] = [];
    let changeValue: FormDataEntryValue | null = null;
    listboxInput.addEventListener("input", (event) => events.push(event.type));
    listboxInput.addEventListener("change", (event) => {
      events.push(event.type);
      changeValue = (event.target as UseListboxInput).value.get("__value");
    });

    options[0].click();
    await listboxInput.updateComplete;

    expect(events).toEqual(["input", "change"]);
    expect(changeValue).toBe("1");
  });

  describe("selectwith control", () => {
    async function renderControls(multiple: boolean) {
      render(html`
        <form>
          <use-listbox-input name="size" selectwith="control" ?multiple=${multiple}>
            <use-option value="small">Small</use-option>
            <use-option value="medium" selected>Medium</use-option>
            <use-option value="large" disabled>Large</use-option>
          </use-listbox-input>
        </form>
      `);

      const form = document.querySelector("form") as HTMLFormElement;
      const listboxInput = document.querySelector("use-listbox-input") as UseListboxInput;
      await listboxInput.updateComplete;
      const options = Array.from(listboxInput.querySelectorAll<UseOption>("use-option"));
      await Promise.all(options.map((option) => option.updateComplete));
      const controlOf = (option: UseOption) =>
        option.querySelector<HTMLInputElement>(":scope > input");
      return { form, listboxInput, options, controlOf };
    }

    it("puts an inert radio in each option, in sync with selected and disabled", async () => {
      const { options, controlOf } = await renderControls(false);

      expect(options.map((option) => controlOf(option)?.type)).toEqual(["radio", "radio", "radio"]);
      expect(options.map((option) => controlOf(option)?.checked)).toEqual([false, true, false]);
      expect(controlOf(options[2])?.disabled).toBe(true);
      expect(controlOf(options[0])?.inert).toBe(true);
      expect(options[0].matches(":state(selection-control)")).toBe(true);
    });

    it("hides the option's checkmark while it holds a control", async () => {
      const { options } = await renderControls(false);
      const indicator = options[1].shadowRoot?.querySelector('slot[name="selected-indicator"]');

      expect(getComputedStyle(indicator as Element).display).toBe("none");
    });

    it("checks the clicked option's radio and keeps focus on the listbox", async () => {
      const { form, listboxInput, options, controlOf } = await renderControls(false);

      await userEvent.click(controlOf(options[0]) as HTMLInputElement, { force: true });

      expect(options.map((option) => controlOf(option)?.checked)).toEqual([true, false, false]);
      expect(new FormData(form).get("size")).toBe("small");
      expect(listboxInput.matches(":focus-within")).toBe(true);
    });

    it("uses checkboxes with multiple and toggles them from the keyboard", async () => {
      const { form, listboxInput, options, controlOf } = await renderControls(true);
      listboxInput.listbox.focus();
      listboxInput.activeOption = options[0];

      await userEvent.keyboard(" ");

      expect(options.map((option) => controlOf(option)?.type)).toEqual([
        "checkbox",
        "checkbox",
        "checkbox",
      ]);
      expect(options.map((option) => controlOf(option)?.checked)).toEqual([true, true, false]);
      expect(new FormData(form).getAll("size")).toEqual(["small", "medium"]);
    });

    it("swaps the control type when multiple changes and removes controls when turned off", async () => {
      const { listboxInput, options, controlOf } = await renderControls(false);

      listboxInput.multiple = true;
      await listboxInput.updateComplete;
      await options[0].updateComplete;
      expect(controlOf(options[0])?.type).toBe("checkbox");
      expect(options[0].querySelectorAll("input")).toHaveLength(1);

      listboxInput.selectwith = "indicator";
      await listboxInput.updateComplete;
      await options[0].updateComplete;
      expect(controlOf(options[0])).toBe(null);
      expect(options[0].matches(":state(selection-control)")).toBe(false);
    });
  });

  describe("morphing", () => {
    const markup = `<use-listbox-input name="toppings" multiple selectwith="control" aria-label="Toppings">
      <use-option value="cheese">Cheese</use-option>
      <use-option value="olives" selected>Olives</use-option>
    </use-listbox-input>`;

    async function renderMorphable() {
      const container = document.createElement("form");
      container.innerHTML = markup;
      document.body.append(container);
      const listboxInput = container.querySelector("use-listbox-input") as UseListboxInput;
      await listboxInput.updateComplete;
      const options = Array.from(listboxInput.querySelectorAll<UseOption>("use-option"));
      await Promise.all(options.map((option) => option.updateComplete));
      return { container, listboxInput, options };
    }

    const controlOf = (option: UseOption) =>
      option.querySelector<HTMLInputElement>(":scope > input");

    it("puts each option's control back after a morph removes it", async () => {
      const { container, listboxInput, options } = await renderMorphable();

      morph(listboxInput, markup);
      await settle();

      expect(options.map((option) => controlOf(option)?.type)).toEqual(["checkbox", "checkbox"]);
      expect(options.map((option) => controlOf(option)?.checked)).toEqual([false, true]);
      expect(options.map((option) => option.firstChild)).toEqual(options.map(controlOf));
      expect(options.map((option) => option.querySelectorAll("input").length)).toEqual([1, 1]);
      container.remove();
    });

    it("still toggles the options and their controls after a morph", async () => {
      const { container, listboxInput, options } = await renderMorphable();

      morph(listboxInput, markup);
      await settle();
      await userEvent.click(options[0]);

      expect(options.map((option) => controlOf(option)?.checked)).toEqual([true, true]);
      expect(new FormData(container).getAll("toppings")).toEqual(["cheese", "olives"]);
      container.remove();
    });
  });
});
