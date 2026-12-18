import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html, nothing } from "lit";

import "./use-datalist";
import "../use-option/use-option";
import { UseDatalist } from "./use-datalist";
import { UseOption } from "../use-option/use-option";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, settle, stripAttributes } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";
import "../../styles/tokens.css";
import "../../styles/theme.css";

function waitForOpenState(datalist: UseDatalist, expected: boolean) {
  return new Promise<void>((resolve, reject) => {
    const deadline = Date.now() + 1000;
    const check = () => {
      if (datalist.matches(":popover-open") === expected) {
        resolve();
        return;
      }
      if (Date.now() > deadline) {
        reject(new Error(`Timed out waiting for :popover-open to be ${expected}`));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

async function renderDatalist(popover: "auto" | "manual" = "auto") {
  render(html`
    <label for="fruit">Fruit</label>
    <input id="fruit" list="fruit-list" />
    <use-datalist id="fruit-list" popover=${popover} aria-label="Fruits">
      <use-option>Apple</use-option>
      <use-option disabled>Banana</use-option>
      <use-option value="cherry">Cherry</use-option>
    </use-datalist>
    <button id="after">After</button>
  `);

  const input = document.getElementById("fruit") as HTMLInputElement;
  const datalist = document.querySelector("use-datalist") as UseDatalist;
  await datalist.updateComplete;
  const options = Array.from(datalist.querySelectorAll<UseOption>("use-option"));
  return { input, datalist, options };
}

describe("use-datalist", () => {
  it("wires combobox semantics onto the input", async () => {
    const { input, datalist } = await renderDatalist();

    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-autocomplete")).toBe("list");
    expect(input.ariaControlsElements).toEqual([datalist]);
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.getAttribute("autocomplete")).toBe("off");
  });

  it("exposes the list as a listbox in the accessibility tree", async () => {
    const { input, datalist } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);

    expect(await accessibilityInfo(datalist)).toMatchObject({ role: "listbox", name: "Fruits" });
  });

  it("hides options with the hidden attribute despite the theme's display", async () => {
    const { input, datalist, options } = await renderDatalist();
    options[0].hidden = true;
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);

    expect(getComputedStyle(options[0]).display).toBe("none");
  });

  it("opens on ArrowDown and activates the first option while focus stays in the input", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);

    expect(document.activeElement).toBe(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.ariaActiveDescendantElement).toBe(options[0]);
    expect(options[0].matches(":state(active)")).toBe(true);
  });

  it("skips disabled options and wraps", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(datalist.activeOption).toBe(options[2]);

    await userEvent.keyboard("{ArrowDown}");
    expect(datalist.activeOption).toBe(options[0]);
  });

  it("opens when typing, without activating an option", async () => {
    const { input, datalist } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("a");
    await waitForOpenState(datalist, true);

    expect(datalist.activeOption).toBe(null);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("activates the hovered option, and the keyboard continues from it", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.hover(options[2]);

    expect(datalist.activeOption).toBe(options[2]);
    expect(input.ariaActiveDescendantElement).toBe(options[2]);

    await userEvent.keyboard("{ArrowUp}");
    expect(datalist.activeOption).toBe(options[0]);
  });

  it("fires use-pick on the picked option with Enter and fills its value into the input", async () => {
    const { input, datalist, options } = await renderDatalist();
    const picks: EventTarget[] = [];
    datalist.addEventListener("use-pick", (event) => picks.push(event.target!));
    input.focus();

    await userEvent.keyboard("ch");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{Enter}");
    await waitForOpenState(datalist, false);

    expect(picks).toEqual([options[2]]);
    expect(input.value).toBe("cherry");
    expect(options[2].selected).toBe(false);
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("bubbles use-pick out of the datalist with the option as its target", async () => {
    const { input, options } = await renderDatalist();
    let pickedValue: string | null = null;
    document.body.addEventListener(
      "use-pick",
      (event) => {
        pickedValue = (event.target as UseOption).value;
      },
      { once: true },
    );
    input.focus();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(pickedValue).toBe(options[2].value);
  });

  it("picks a clicked option and keeps focus in the input", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.click(options[0]);
    await waitForOpenState(datalist, false);

    expect(input.value).toBe("Apple");
    expect(document.activeElement).toBe(input);
  });

  it("leaves the input alone and the list open when use-pick is canceled", async () => {
    const { input, datalist, options } = await renderDatalist();
    datalist.addEventListener("use-pick", (event) => event.preventDefault());
    const changes: Event[] = [];
    input.addEventListener("change", (event) => changes.push(event));
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    expect(input.value).toBe("");
    expect(options[0].selected).toBe(false);
    expect(changes).toEqual([]);
    expect(datalist.matches(":popover-open")).toBe(true);
  });

  it("holds no value and is not a form control", async () => {
    render(html`
      <form>
        <input id="form-fruit" list="form-fruits" name="fruit" aria-label="Fruit" />
        <use-datalist id="form-fruits" aria-label="Fruits">
          <use-option value="41">Apple</use-option>
        </use-datalist>
      </form>
    `);

    const form = document.querySelector("form") as HTMLFormElement;
    const input = document.getElementById("form-fruit") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;
    input.focus();

    await userEvent.keyboard("{ArrowDown}{Enter}");

    expect("value" in datalist).toBe(false);
    expect(Array.from(new FormData(form).entries())).toEqual([["fruit", "41"]]);
  });

  describe("fill", () => {
    async function renderTasks(fill: "none" | "label" | "value" | "clear") {
      render(html`
        <input id="task-search" list="task-search-list" aria-label="Search tasks" />
        <use-datalist id="task-search-list" fill=${fill} aria-label="Tasks">
          <use-option value="41">JPC-6 Glue the legs</use-option>
          <use-option value="42">JPC-7 Sand the walnut top</use-option>
        </use-datalist>
      `);

      const input = document.getElementById("task-search") as HTMLInputElement;
      const datalist = document.querySelector("use-datalist") as UseDatalist;
      await datalist.updateComplete;
      const options = Array.from(datalist.querySelectorAll<UseOption>("use-option"));
      return { input, datalist, options };
    }

    it("keeps the search text when fill is none, handing over the id through use-pick", async () => {
      const { input, datalist } = await renderTasks("none");
      let pickedValue: string | null = null;
      datalist.addEventListener("use-pick", (event) => {
        pickedValue = (event.target as UseOption).value;
      });
      const changes: Event[] = [];
      input.addEventListener("change", (event) => changes.push(event));
      input.focus();

      await userEvent.keyboard("glue");
      await userEvent.keyboard("{ArrowDown}{Enter}");

      expect(pickedValue).toBe("41");
      expect(input.value).toBe("glue");
      expect(changes).toEqual([]);
    });

    it("shows the picked option's text when fill is label", async () => {
      const { input } = await renderTasks("label");
      input.focus();

      await userEvent.keyboard("{ArrowDown}{Enter}");

      expect(input.value).toBe("JPC-6 Glue the legs");
    });

    it("empties the input after a pick when fill is clear", async () => {
      const { input } = await renderTasks("clear");
      input.focus();

      await userEvent.keyboard("glue");
      await userEvent.keyboard("{ArrowDown}{Enter}");

      expect(input.value).toBe("");
    });

    it("puts the picked option's value in the input when fill is value", async () => {
      const { input } = await renderTasks("value");
      input.focus();

      await userEvent.keyboard("glue");
      await userEvent.keyboard("{ArrowDown}{Enter}");

      expect(input.value).toBe("41");
    });

    it("fills the value by default, falling back to an option's text when it has no value", async () => {
      render(html`
        <input id="default-fill" list="default-fill-list" aria-label="Task" />
        <use-datalist id="default-fill-list" aria-label="Tasks">
          <use-option value="41">JPC-6 Glue the legs</use-option>
          <use-option> JPC-7 Sand the walnut top </use-option>
        </use-datalist>
      `);

      const input = document.getElementById("default-fill") as HTMLInputElement;
      const datalist = document.querySelector("use-datalist") as UseDatalist;
      await datalist.updateComplete;
      input.focus();

      expect(datalist.fill).toBe("value");

      await userEvent.keyboard("{ArrowDown}{Enter}");
      expect(input.value).toBe("41");

      await userEvent.click(datalist.querySelectorAll("use-option")[1]);
      expect(input.value).toBe("JPC-7 Sand the walnut top");
    });

    it("fires the input's own input and change events when a pick changes its text", async () => {
      const { input } = await renderTasks("label");
      const events: Event[] = [];
      input.addEventListener("input", (event) => events.push(event));
      input.addEventListener("change", (event) => events.push(event));
      input.focus();

      await userEvent.keyboard("{ArrowDown}{Enter}");

      expect(events.map((event) => event.type)).toEqual(["input", "change"]);
      expect(events[0]).toBeInstanceOf(InputEvent);
      expect((events[0] as InputEvent).inputType).toBe("insertReplacementText");
      expect(events[0].bubbles).toBe(true);
      expect(events[1].bubbles).toBe(true);
    });

    it("fires input on the input when fill changes its text, without reopening the list", async () => {
      render(html`
        <input id="event-fruit" list="event-fruits" aria-label="Fruit" />
        <use-datalist id="event-fruits" popover fill="clear" aria-label="Fruits">
          <use-option>Apple</use-option>
        </use-datalist>
      `);

      const input = document.getElementById("event-fruit") as HTMLInputElement;
      const datalist = document.getElementById("event-fruits") as UseDatalist;
      await datalist.updateComplete;
      const seen: string[] = [];
      document.body.addEventListener("input", () => seen.push(input.value));
      input.focus();

      await userEvent.keyboard("ap");
      await userEvent.keyboard("{ArrowDown}{Enter}");
      await waitForOpenState(datalist, false);
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(seen).toEqual(["a", "ap", ""]);
      expect(datalist.matches(":popover-open")).toBe(false);
    });
  });

  it("closes a manual popover on Escape itself, without letting Escape reach an enclosing handler", async () => {
    const { input, datalist } = await renderDatalist("manual");
    let escapesSeen = 0;
    document.body.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        escapesSeen += 1;
      }
    });
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.keyboard("{Escape}");
    await waitForOpenState(datalist, false);

    expect(escapesSeen).toBe(0);
    expect(document.activeElement).toBe(input);
  });

  it("closes an auto popover with the browser's own Escape handling", async () => {
    const { input, datalist } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.keyboard("{Escape}");
    await waitForOpenState(datalist, false);

    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  it("keeps an auto popover open when the input is clicked, and closes it on a click outside", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.click(input);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(datalist.matches(":popover-open")).toBe(true);
    expect(datalist.activeOption).toBe(options[0]);

    await userEvent.click(document.body, { position: { x: 5, y: 5 } });
    await waitForOpenState(datalist, false);
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("doesn't close a dialog it sits in when Escape closes the list", async () => {
    render(html`
      <dialog>
        <input id="dialog-fruit" list="dialog-fruit-list" aria-label="Fruit" />
        <use-datalist id="dialog-fruit-list" popover aria-label="Fruits">
          <use-option>Apple</use-option>
        </use-datalist>
      </dialog>
    `);

    const dialog = document.querySelector("dialog") as HTMLDialogElement;
    const input = document.getElementById("dialog-fruit") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;
    dialog.showModal();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.keyboard("{Escape}");
    await waitForOpenState(datalist, false);

    expect(dialog.open).toBe(true);
    dialog.close();
  });

  it("closes when focus leaves the input", async () => {
    const { input, datalist } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    await userEvent.tab();
    await waitForOpenState(datalist, false);

    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("drops the active option once it's filtered out, and closes when nothing is left", async () => {
    const { input, datalist, options } = await renderDatalist();
    input.focus();

    await userEvent.keyboard("{ArrowDown}");
    await waitForOpenState(datalist, true);
    options[0].hidden = true;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(datalist.activeOption).toBe(null);

    options[2].hidden = true;
    await waitForOpenState(datalist, false);
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("finds an input that names it with list, wherever the input sits", async () => {
    render(html`
      <div>
        <input aria-label="Fruit" list="far-fruits" />
      </div>
      <p>Something between them</p>
      <use-datalist id="far-fruits" aria-label="Fruits"
        ><use-option>Apple</use-option></use-datalist
      >
    `);

    const input = document.querySelector("input") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;

    expect(datalist.input).toBe(input);
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.list).toBe(null);
  });

  it("finds the input as its previous sibling without list", async () => {
    render(html`
      <input aria-label="Fruit" />
      <use-datalist aria-label="Fruits"><use-option>Apple</use-option></use-datalist>
    `);

    const input = document.querySelector("input") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;

    expect(datalist.input).toBe(input);
    expect(input.ariaControlsElements).toEqual([datalist]);
  });

  it("stays expanded in the page flow without the popover attribute", async () => {
    render(html`
      <input id="search" list="search-list" aria-label="Search" />
      <use-datalist id="search-list" aria-label="Results">
        <use-option>Apple</use-option>
      </use-datalist>
    `);

    const input = document.getElementById("search") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;

    expect(datalist.matches(":popover-open")).toBe(false);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(getComputedStyle(datalist).display).toBe("flex");

    input.focus();
    await userEvent.keyboard("{Escape}");
    expect(input.getAttribute("aria-expanded")).toBe("true");
  });

  it("anchors to its input only while it has the popover attribute", async () => {
    render(html`
      <input id="search" list="search-list" aria-label="Search" />
      <use-datalist id="search-list" aria-label="Results">
        <use-option>Apple</use-option>
      </use-datalist>
    `);

    const input = document.getElementById("search") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;

    expect(input.style.getPropertyValue("anchor-name")).toBe("");
    expect(datalist.style.getPropertyValue("position-anchor")).toBe("");

    datalist.setAttribute("popover", "");

    const anchorName = input.style.getPropertyValue("anchor-name");
    expect(anchorName).toContain("--usewc-datalist");
    expect(datalist.style.getPropertyValue("position-anchor")).toBe(anchorName);

    datalist.removeAttribute("popover");

    expect(input.style.getPropertyValue("anchor-name")).toBe("");
    expect(datalist.style.getPropertyValue("position-anchor")).toBe("");
  });

  it("anchors a popover list to anchortarget instead of its input", async () => {
    render(html`
      <div id="field"><input id="search" list="search-list" aria-label="Search" /></div>
      <use-datalist id="search-list" popover anchortarget="field" aria-label="Results">
        <use-option>Apple</use-option>
      </use-datalist>
    `);

    const field = document.getElementById("field") as HTMLElement;
    const input = document.getElementById("search") as HTMLInputElement;
    const datalist = document.querySelector("use-datalist") as UseDatalist;
    await datalist.updateComplete;

    expect(field.style.getPropertyValue("anchor-name")).toContain("--usewc-datalist");
    expect(input.style.getPropertyValue("anchor-name")).toBe("");
  });

  describe("tab order", () => {
    async function renderScrollingDatalist(popover: string | null, tabindex: string | null = null) {
      render(html`
        <input aria-label="Fruit" list="scrolling-fruits" />
        <use-datalist
          id="scrolling-fruits"
          aria-label="Fruits"
          popover=${popover ?? nothing}
          tabindex=${tabindex ?? nothing}
          style="max-block-size: 60px; overflow-y: auto"
        >
          ${Array.from({ length: 20 }, (_, index) => html`<use-option>Fruit ${index}</use-option>`)}
        </use-datalist>
        <button id="after-scrolling">After</button>
      `);

      const input = document.querySelector<HTMLInputElement>('input[list="scrolling-fruits"]')!;
      const datalist = document.getElementById("scrolling-fruits") as UseDatalist;
      await datalist.updateComplete;
      return { input, datalist };
    }

    it("takes tabindex -1 when the page sets none", async () => {
      const { datalist } = await renderScrollingDatalist(null);

      expect(datalist.getAttribute("tabindex")).toBe("-1");
    });

    it("keeps a tabindex the page sets", async () => {
      const { datalist } = await renderScrollingDatalist(null, "0");

      expect(datalist.getAttribute("tabindex")).toBe("0");
    });

    it("skips a scrolling list without popover when tabbing from the input", async () => {
      const { input, datalist } = await renderScrollingDatalist(null);
      expect(datalist.scrollHeight).toBeGreaterThan(datalist.clientHeight);
      input.focus();

      await userEvent.keyboard("{Tab}");

      expect(document.activeElement).toBe(document.getElementById("after-scrolling"));
    });

    it("skips a scrolling popover list when tabbing from the input", async () => {
      const { input, datalist } = await renderScrollingDatalist("auto");
      input.focus();

      await userEvent.keyboard("{ArrowDown}");
      await waitForOpenState(datalist, true);
      expect(datalist.scrollHeight).toBeGreaterThan(datalist.clientHeight);
      await userEvent.keyboard("{Tab}");

      expect(document.activeElement).toBe(document.getElementById("after-scrolling"));
    });

    it("still picks a clicked option in a scrolling list and keeps focus in the input", async () => {
      const { input, datalist } = await renderScrollingDatalist(null);
      const option = datalist.options[1];
      const picks: EventTarget[] = [];
      datalist.addEventListener("use-pick", (event) => picks.push(event.target!));
      input.focus();

      await userEvent.click(option);

      expect(picks).toEqual([option]);
      expect(document.activeElement).toBe(input);
    });
  });

  describe("morphing", () => {
    const markup = `<div>
      <input id="fruit" list="fruit-list" aria-label="Fruit" />
      <use-datalist id="fruit-list" popover="manual" aria-label="Fruits">
        <use-option>Apple</use-option>
        <use-option value="cherry">Cherry</use-option>
      </use-datalist>
    </div>`;

    async function renderMorphable() {
      const container = document.createElement("div");
      container.innerHTML = markup;
      document.body.append(container);
      const input = container.querySelector("input") as HTMLInputElement;
      const datalist = container.querySelector("use-datalist") as UseDatalist;
      await datalist.updateComplete;
      const options = Array.from(datalist.querySelectorAll<UseOption>("use-option"));
      return { container, input, datalist, options };
    }

    it("keeps the combobox wiring and active option through a morph with the use-wc/morph hook", async () => {
      const { container, input, datalist, options } = await renderMorphable();
      input.focus();

      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      await waitForOpenState(datalist, true);

      morph(container.firstElementChild as Element, markup, idiomorphCallbacks);
      await settle();

      expect(container.querySelector("use-datalist")).toBe(datalist);
      expect(input.getAttribute("role")).toBe("combobox");
      expect(input.getAttribute("aria-expanded")).toBe("true");
      expect(input.ariaControlsElements).toEqual([datalist]);
      expect(input.ariaActiveDescendantElement).toBe(options[1]);
      expect(datalist.getAttribute("tabindex")).toBe("-1");
      expect((await accessibilityInfo(datalist)).role).toBe("listbox");

      await userEvent.keyboard("{Enter}");
      expect(input.value).toBe("cherry");
      container.remove();
    });

    it("keeps working after every attribute it wrote is stripped", async () => {
      const { container, input, datalist, options } = await renderMorphable();
      stripAttributes(datalist, ["popover", "aria-label"]);
      await settle();
      input.focus();

      await userEvent.keyboard("{ArrowDown}");
      await waitForOpenState(datalist, true);

      expect(input.ariaActiveDescendantElement).toBe(options[0]);
      expect(await accessibilityInfo(options[0])).toMatchObject({ role: "option" });
      container.remove();
    });
  });
});
