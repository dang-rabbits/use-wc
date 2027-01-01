import { expect, describe, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import type { TemplateResult } from "lit";

import "./use-select-panel-input";
import "../use-option/use-option";
import "../use-selectedcontent/use-selectedcontent";
import { UseSelectPanelInput } from "./use-select-panel-input";
import { UseOption } from "../use-option/use-option";
import { notifyStringsChange, setStringResolver } from "../../utils/strings";
import { morph, removeAttributes, replaceWithClone, settle } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import "../../styles/tokens.css";
import "../../styles/theme.css";

function waitFor(condition: () => boolean, description: string) {
  return new Promise<void>((resolve, reject) => {
    const deadline = Date.now() + 1000;
    const check = () => {
      if (condition()) {
        resolve();
        return;
      }
      if (Date.now() > deadline) {
        reject(new Error(`Timed out waiting for ${description}`));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

function parts(selectPanel: UseSelectPanelInput) {
  const root = selectPanel.shadowRoot as ShadowRoot;
  return {
    trigger: root.querySelector<HTMLButtonElement>('[part="trigger"]') as HTMLButtonElement,
    panel: root.querySelector<HTMLElement>('[part="panel"]') as HTMLElement,
    search: root.querySelector<HTMLInputElement>('[part="search"]') as HTMLInputElement,
    listbox: root.querySelector<HTMLElement>('[part="listbox"]') as HTMLElement,
  };
}

function isOpen(selectPanel: UseSelectPanelInput) {
  return parts(selectPanel).panel.matches(":popover-open");
}

async function openPanel(selectPanel: UseSelectPanelInput) {
  selectPanel.show();
  await waitFor(() => isOpen(selectPanel), "the panel to open");
  await waitFor(
    () => selectPanel.shadowRoot?.activeElement === parts(selectPanel).search,
    "the search box to take focus",
  );
}

const fruitOptions = html`
  <use-option value="apple">Apple</use-option>
  <use-option value="banana" disabled>Banana</use-option>
  <use-option value="cherry"><strong>Cherry</strong> <em>red</em></use-option>
`;

const fruitOptionsWithApple = html`
  <use-option value="apple" selected>Apple</use-option>
  <use-option value="banana" disabled>Banana</use-option>
  <use-option value="cherry"><strong>Cherry</strong> <em>red</em></use-option>
`;

function defaultSelectPanel(content: TemplateResult) {
  return html`<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit"
    >${content}</use-select-panel-input
  >`;
}

async function renderSelectPanel(selectPanelTemplate: TemplateResult) {
  render(html`
    <form>
      <label for="fruit">Fruit</label>
      ${selectPanelTemplate}
      <button id="after" type="button">After</button>
    </form>
  `);

  const form = document.querySelector("form") as HTMLFormElement;
  const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
  await selectPanel.updateComplete;
  const options = Array.from(selectPanel.querySelectorAll<UseOption>("use-option"));
  return { form, selectPanel, options, ...parts(selectPanel) };
}

describe("use-select-panel-input", () => {
  describe("form value", () => {
    it("posts its name and value, and a form reset restores them", async () => {
      const { form, selectPanel, options } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptionsWithApple}
        </use-select-panel-input>`,
      );
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

      expect(new FormData(form).get("fruit")).toBe("apple");
      expect(selectedContent.textContent?.trim()).toBe("Apple");
      expect(options[0].selected).toBe(true);

      await openPanel(selectPanel);
      options[2].click();

      expect(new FormData(form).get("fruit")).toBe("cherry");

      form.reset();

      expect(new FormData(form).get("fruit")).toBe("apple");
      expect(selectPanel.value).toBe("apple");
      expect(selectedContent.textContent?.trim()).toBe("Apple");
      expect(options[0].selected).toBe(true);
      expect(options[2].selected).toBe(false);
    });

    it("keeps selected content rendered with its value, and restores it on reset", async () => {
      const { form, selectPanel } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit">
          <use-selectedcontent><b>Kiwi</b></use-selectedcontent>
          <use-option value="kiwi" selected>Kiwi fruit</use-option>
          ${fruitOptions}
        </use-select-panel-input>`,
      );
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

      expect(selectedContent.innerHTML).toBe("<b>Kiwi</b>");

      selectPanel.clear();
      form.reset();

      expect(selectedContent.innerHTML).toBe("<b>Kiwi</b>");
      expect(new FormData(form).get("fruit")).toBe("kiwi");
    });

    it("posts every value with multiple", async () => {
      const { form, selectPanel, options } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" multiple>
          <use-selectedcontent></use-selectedcontent>
          <use-option value="apple" selected>Apple</use-option>
          <use-option value="banana">Banana</use-option>
          <use-option value="cherry">Cherry</use-option>
        </use-select-panel-input>`,
      );
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

      expect(new FormData(form).getAll("fruit")).toEqual(["apple"]);

      await openPanel(selectPanel);
      options[2].click();

      expect(new FormData(form).getAll("fruit")).toEqual(["apple", "cherry"]);
      expect(selectedContent.querySelectorAll(":scope > span")).toHaveLength(2);
      expect(isOpen(selectPanel)).toBe(true);

      options[0].click();

      expect(new FormData(form).getAll("fruit")).toEqual(["cherry"]);
      expect(options[0].selected).toBe(false);
      expect(options[2].selected).toBe(true);

      form.reset();

      expect(new FormData(form).getAll("fruit")).toEqual(["apple"]);
    });

    it("is invalid while required and empty", async () => {
      const { selectPanel } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" required>
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel-input>`,
      );

      expect(selectPanel.checkValidity()).toBe(false);
      expect(selectPanel.validity.valueMissing).toBe(true);

      selectPanel.value = "apple";

      expect(selectPanel.checkValidity()).toBe(true);
    });
  });

  describe("picking", () => {
    it("copies the picked option into the selected content and fires input and change", async () => {
      const { selectPanel, options } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const selectedContent = selectPanel.shadowRoot?.querySelector(
        '[part="selectedcontent"]',
      ) as HTMLElement;
      const events: string[] = [];
      selectPanel.addEventListener("input", () => events.push("input"));
      selectPanel.addEventListener("change", () => events.push("change"));

      expect(selectedContent.textContent).toBe("Choose a fruit");
      expect(selectPanel.matches(":state(placeholder-shown)")).toBe(true);

      await openPanel(selectPanel);
      options[2].click();

      expect(selectPanel.value).toBe("cherry");
      expect(selectedContent.innerHTML).toBe("<strong>Cherry</strong> <em>red</em>");
      expect(selectPanel.matches(":state(placeholder-shown)")).toBe(false);
      expect(events).toEqual(["input", "change"]);
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
    });

    it("shows the value in its own part when the page supplies no selected content", async () => {
      const { selectPanel, options } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const fallback = selectPanel.shadowRoot?.querySelector('[part="selectedcontent"]');

      expect(selectPanel.querySelector("use-selectedcontent")).toBeNull();
      expect(fallback?.textContent).toBe("Choose a fruit");

      await openPanel(selectPanel);
      options[2].click();

      expect(selectPanel.querySelector("use-selectedcontent")).toBeNull();
      expect(fallback?.innerHTML).toBe("<strong>Cherry</strong> <em>red</em>");
    });

    it("assigns a use-selectedcontent directly inside to the selectedcontent slot", async () => {
      const { selectPanel } = await renderSelectPanel(
        defaultSelectPanel(html`<use-selectedcontent></use-selectedcontent>${fruitOptions}`),
      );
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

      expect(selectedContent.assignedSlot?.name).toBe("selectedcontent");
      expect(selectPanel.options).toHaveLength(3);
    });

    it("shows the value in any element in the selectedcontent slot", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        defaultSelectPanel(
          html`<div slot="selectedcontent" class="summary"></div>
            ${fruitOptions}`,
        ),
      );
      const summary = selectPanel.querySelector(".summary") as HTMLElement;

      expect(summary.textContent).toBe("Choose a fruit");
      expect(selectPanel.querySelector("use-selectedcontent")).toBeNull();

      await openPanel(selectPanel);
      options[0].click();

      expect(summary.textContent).toBe("Apple");
    });

    it("leaves the value unchanged when use-pick is canceled", async () => {
      const { selectPanel, options } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      options[0].addEventListener("use-pick", (event) => event.preventDefault());

      await openPanel(selectPanel);
      options[0].click();

      expect(selectPanel.value).toBe("");
      expect(isOpen(selectPanel)).toBe(true);
    });

    it("moves through the options with the arrow keys and picks with Enter", async () => {
      const { selectPanel, options, search, listbox, trigger } = await renderSelectPanel(
        defaultSelectPanel(fruitOptions),
      );

      await openPanel(selectPanel);

      expect(search.getAttribute("role")).toBe("combobox");
      expect(listbox.hasAttribute("tabindex")).toBe(false);
      expect(selectPanel.activeOption).toBe(options[0]);
      expect(search.ariaActiveDescendantElement).toBe(options[0]);

      await userEvent.keyboard("{ArrowDown}");

      expect(selectPanel.shadowRoot?.activeElement).toBe(search);
      expect(selectPanel.activeOption).toBe(options[2]);

      await userEvent.keyboard("{ArrowDown}");

      expect(selectPanel.activeOption).toBe(options[0]);

      await userEvent.keyboard("{ArrowUp}");

      expect(selectPanel.activeOption).toBe(options[2]);

      await userEvent.keyboard("{Enter}");

      expect(selectPanel.value).toBe("cherry");
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
    });

    it("picks the first option with Enter in the search box", async () => {
      const { selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptions));

      await openPanel(selectPanel);
      await userEvent.keyboard("{Enter}");

      expect(selectPanel.value).toBe("apple");
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
    });

    it("keeps focus in the search box when an option is clicked", async () => {
      const { selectPanel, options, search } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" multiple>
          ${fruitOptions}
        </use-select-panel-input>`,
      );

      await openPanel(selectPanel);
      await userEvent.click(options[2]);

      expect(selectPanel.values).toEqual(["cherry"]);
      expect(selectPanel.shadowRoot?.activeElement).toBe(search);
    });
  });

  describe("native select behavior", () => {
    it("starts with the last selected option without multiple", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        defaultSelectPanel(html`
          <use-option value="apple" selected>Apple</use-option>
          <use-option value="cherry" selected>Cherry</use-option>
        `),
      );

      expect(selectPanel.value).toBe("cherry");
      expect(options[0].selected).toBe(false);
      expect(options[1].selected).toBe(true);
    });

    it("keeps only the last picked option in list order when multiple is removed", async () => {
      const { form, selectPanel } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" multiple
          >${fruitOptions}</use-select-panel-input
        >`,
      );
      selectPanel.values = ["cherry", "apple"];

      selectPanel.multiple = false;
      await selectPanel.updateComplete;

      expect(selectPanel.values).toEqual(["cherry"]);
      expect(new FormData(form).getAll("fruit")).toEqual(["cherry"]);
    });

    it("falls back to an option's text with its whitespace collapsed", async () => {
      const { selectPanel } = await renderSelectPanel(
        defaultSelectPanel(html`<use-option selected> Kiwi fruit </use-option>`),
      );

      expect(selectPanel.value).toBe("Kiwi fruit");
    });

    it("leaves out a value it has no option for, but keeps a picked one whose option is gone", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit">
          ${fruitOptionsWithApple}
        </use-select-panel-input>`,
      );
      const selectedContent = selectPanel.shadowRoot?.querySelector(
        '[part="selectedcontent"]',
      ) as HTMLElement;

      options[0].remove();
      await selectPanel.updateComplete;
      selectPanel.value = "apple";

      expect(selectPanel.value).toBe("apple");
      expect(selectedContent.textContent).toBe("Apple");

      selectPanel.value = "kiwi";

      expect(selectPanel.value).toBe("");
      expect(selectedContent.textContent).toBe("Choose a fruit");
    });

    it("restores its value from saved form state", async () => {
      const { form, selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptions));

      selectPanel.formStateRestoreCallback(JSON.stringify(["cherry"]));

      expect(selectPanel.value).toBe("cherry");
      expect(new FormData(form).get("fruit")).toBe("cherry");

      selectPanel.formStateRestoreCallback("apple");

      expect(selectPanel.value).toBe("apple");
    });

    it("disables a custom trigger while disabled, leaving one the page disabled alone", async () => {
      const { selectPanel } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      selectPanel.disabled = true;
      await selectPanel.updateComplete;

      expect(custom.disabled).toBe(true);

      selectPanel.disabled = false;
      await selectPanel.updateComplete;

      expect(custom.disabled).toBe(false);

      custom.disabled = true;
      selectPanel.disabled = true;
      await selectPanel.updateComplete;
      selectPanel.disabled = false;
      await selectPanel.updateComplete;

      expect(custom.disabled).toBe(true);
    });

    it("opens with typed text in the search box when typing on the trigger", async () => {
      const { selectPanel, trigger, search } = await renderSelectPanel(
        defaultSelectPanel(fruitOptions),
      );
      const queries: string[] = [];
      selectPanel.addEventListener("search", () => queries.push(selectPanel.query));

      trigger.focus();
      await userEvent.keyboard("c");
      await waitFor(() => isOpen(selectPanel), "the panel to open");
      await waitFor(
        () => selectPanel.shadowRoot?.activeElement === search,
        "the search box to take focus",
      );
      await userEvent.keyboard("h");

      expect(selectPanel.query).toBe("ch");
      expect(queries).toEqual(["c", "ch"]);
      expect(search.selectionStart).toBe(2);
    });
  });

  describe("clearing", () => {
    it("puts the placeholder back and fires input and change", async () => {
      const { form, selectPanel } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptionsWithApple}
        </use-select-panel-input>`,
      );
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;
      const events: string[] = [];
      selectPanel.addEventListener("input", () => events.push("input"));
      selectPanel.addEventListener("change", () => events.push("change"));

      selectPanel.clear();

      expect(selectedContent.textContent).toBe("Choose a fruit");
      expect(new FormData(form).get("fruit")).toBe("");
      expect(events).toEqual(["input", "change"]);

      selectPanel.clear();

      expect(events).toEqual(["input", "change"]);
    });

    it("clears from a --clear command event", async () => {
      const { selectPanel } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptionsWithApple}
        </use-select-panel-input>`,
      );
      const command = new Event("command") as Event & { command: string };
      command.command = "--clear";

      selectPanel.dispatchEvent(command);

      expect(selectPanel.value).toBe("");
    });
  });

  describe("clear button", () => {
    function clearButton(selectPanel: UseSelectPanelInput) {
      return selectPanel.shadowRoot?.querySelector<HTMLButtonElement>('[part="clear"]') ?? null;
    }

    function isClearShown(selectPanel: UseSelectPanelInput) {
      return Boolean(clearButton(selectPanel)?.checkVisibility());
    }

    function clearableSelectPanel(content: TemplateResult) {
      return html`<use-select-panel-input
        id="fruit"
        name="fruit"
        placeholder="Choose a fruit"
        clearable
        >${content}</use-select-panel-input
      >`;
    }

    it("isn't rendered without clearable", async () => {
      const { selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptionsWithApple));

      expect(clearButton(selectPanel)).toBeNull();
      expect(selectPanel.matches(":state(clear-shown)")).toBe(false);
    });

    it("empties the value, fires input and change, and focuses the trigger without opening", async () => {
      const { form, selectPanel, trigger } = await renderSelectPanel(
        clearableSelectPanel(fruitOptionsWithApple),
      );
      const events: string[] = [];
      selectPanel.addEventListener("input", () => events.push("input"));
      selectPanel.addEventListener("change", () => events.push("change"));

      await userEvent.click(clearButton(selectPanel) as HTMLButtonElement);

      expect(new FormData(form).get("fruit")).toBe("");
      expect(events).toEqual(["input", "change"]);
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
      expect(isOpen(selectPanel)).toBe(false);
      expect(isClearShown(selectPanel)).toBe(false);
    });

    it("is reached by Tab after the trigger and works from the keyboard", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(
        clearableSelectPanel(fruitOptionsWithApple),
      );

      trigger.focus();
      await userEvent.keyboard("{Tab}");

      expect(selectPanel.shadowRoot?.activeElement).toBe(clearButton(selectPanel));

      await userEvent.keyboard("{Enter}");

      expect(selectPanel.value).toBe("");
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
      expect(isOpen(selectPanel)).toBe(false);
    });

    it("shows only while something is picked", async () => {
      const { form, selectPanel, options } = await renderSelectPanel(
        clearableSelectPanel(fruitOptions),
      );

      expect(isClearShown(selectPanel)).toBe(false);

      await openPanel(selectPanel);
      options[0].click();

      expect(isClearShown(selectPanel)).toBe(true);
      expect(selectPanel.matches(":state(clear-shown)")).toBe(true);

      form.reset();

      expect(isClearShown(selectPanel)).toBe(false);
    });

    it("is hidden while disabled, directly or by a fieldset", async () => {
      render(html` <fieldset>${clearableSelectPanel(fruitOptionsWithApple)}</fieldset> `);
      const fieldset = document.querySelector("fieldset") as HTMLFieldSetElement;
      const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;

      expect(isClearShown(selectPanel)).toBe(true);

      selectPanel.disabled = true;
      await selectPanel.updateComplete;

      expect(isClearShown(selectPanel)).toBe(false);

      selectPanel.disabled = false;
      await selectPanel.updateComplete;
      fieldset.disabled = true;

      expect(isClearShown(selectPanel)).toBe(false);

      fieldset.disabled = false;

      expect(isClearShown(selectPanel)).toBe(true);
    });

    it("closes an open panel and empties every value with multiple", async () => {
      const { selectPanel, options, trigger } = await renderSelectPanel(
        html`<use-select-panel-input id="fruit" name="fruit" multiple clearable>
          ${fruitOptionsWithApple}
        </use-select-panel-input>`,
      );
      await openPanel(selectPanel);
      options[2].click();

      expect(selectPanel.values).toEqual(["apple", "cherry"]);

      await userEvent.click(clearButton(selectPanel) as HTMLButtonElement);
      await waitFor(() => !isOpen(selectPanel), "the panel to close");

      expect(selectPanel.values).toEqual([]);
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
    });

    it("is named by the clear string and the label", async () => {
      const { selectPanel } = await renderSelectPanel(clearableSelectPanel(fruitOptionsWithApple));
      const { role, name } = await accessibilityInfo(clearButton(selectPanel) as HTMLButtonElement);

      expect(role).toBe("button");
      expect(name).toBe("Clear Fruit");
    });

    it("takes its own icon from the clear slot, which isn't an option", async () => {
      const { selectPanel } = await renderSelectPanel(
        clearableSelectPanel(html`
          <svg slot="clear" aria-hidden="true" width="10" height="10"></svg>
          ${fruitOptionsWithApple}
        `),
      );
      const icon = selectPanel.querySelector("svg") as SVGElement;

      expect(icon.assignedSlot?.name).toBe("clear");
      expect(selectPanel.options).toHaveLength(3);

      await userEvent.click(icon);

      expect(selectPanel.value).toBe("");
      expect(isOpen(selectPanel)).toBe(false);
    });

    it("works beside a custom trigger", async () => {
      const { selectPanel } = await renderSelectPanel(
        clearableSelectPanel(html`
          <button type="button" id="custom"><use-selectedcontent></use-selectedcontent></button>
          ${fruitOptionsWithApple}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      await userEvent.click(clearButton(selectPanel) as HTMLButtonElement);

      expect(selectPanel.value).toBe("");
      expect(custom.textContent?.trim()).toBe("Choose a fruit");
      expect(document.activeElement).toBe(custom);
      expect(isOpen(selectPanel)).toBe(false);
    });
  });

  describe("custom trigger", () => {
    it("opens the panel and fills a use-selectedcontent inside it", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">
            Fruit: <use-selectedcontent></use-selectedcontent>
          </button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;
      const selectedContent = custom.querySelector("use-selectedcontent") as HTMLElement;

      expect(selectedContent.assignedSlot).toBeNull();
      expect(selectedContent.textContent).toBe("Choose a fruit");
      expect(custom.getAttribute("aria-haspopup")).toBe("dialog");
      expect(custom.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(custom);
      await waitFor(() => isOpen(selectPanel), "the panel to open");

      expect(custom.getAttribute("aria-expanded")).toBe("true");

      options[0].click();

      expect(selectedContent.textContent).toBe("Apple");
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
      expect(document.activeElement).toBe(custom);
    });

    it("copies nothing without a use-selectedcontent", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      await userEvent.click(custom);
      await waitFor(() => isOpen(selectPanel), "the panel to open");
      options[0].click();

      expect(custom.textContent).toBe("Add fruit");
      expect(selectPanel.value).toBe("apple");
      expect(selectPanel.querySelector("use-selectedcontent")).toBeNull();
    });
  });

  describe("first button", () => {
    it("takes only the first button directly inside as the trigger", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          <button type="button" id="second">Second</button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;
      const second = selectPanel.querySelector("#second") as HTMLButtonElement;

      expect(selectPanel.trigger).toBe(custom);
      expect(custom.assignedSlot?.name).toBe("trigger");
      expect(trigger.checkVisibility()).toBe(false);
      expect(second.hasAttribute("aria-haspopup")).toBe(false);
    });

    it("passes focus() and a label click on to it", async () => {
      const { selectPanel } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      selectPanel.focus();

      expect(document.activeElement).toBe(custom);

      custom.blur();
      (document.querySelector("label") as HTMLLabelElement).click();

      expect(document.activeElement).toBe(custom);
      expect(isOpen(selectPanel)).toBe(false);
    });

    it("goes back to the default trigger when the button is removed", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          ${fruitOptions}
        `),
      );

      selectPanel.querySelector("#custom")?.remove();
      await waitFor(() => selectPanel.trigger === trigger, "the default trigger to return");

      expect(trigger.checkVisibility()).toBe(true);
    });
  });

  describe("linked selected content", () => {
    it("fills every use-selectedcontent pointing at it, wherever it is", async () => {
      render(html`
        <form>
          <button type="button" id="before">
            <use-selectedcontent for="fruit"></use-selectedcontent>
          </button>
          <use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit">
            <button type="button" id="caret" aria-label="Choose a fruit">+</button>
            ${fruitOptionsWithApple}
          </use-select-panel-input>
        </form>
      `);
      const form = document.querySelector("form") as HTMLFormElement;
      const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;
      const before = document.querySelector("#before use-selectedcontent") as HTMLElement;

      expect(before.hasAttribute("slot")).toBe(false);
      expect(before.textContent).toBe("Apple");
      expect(selectPanel.querySelector("use-selectedcontent")).toBeNull();

      const after = document.createElement("use-selectedcontent");
      after.setAttribute("for", "fruit");
      form.append(after);

      expect(after.textContent).toBe("Apple");

      const options = Array.from(selectPanel.querySelectorAll<UseOption>("use-option"));
      await openPanel(selectPanel);
      options[2].click();

      expect(before.textContent).toBe("Cherry red");
      expect(after.textContent).toBe("Cherry red");

      selectPanel.clear();

      expect(before.textContent).toBe("Choose a fruit");

      form.reset();

      expect(before.textContent).toBe("Apple");
      expect(after.textContent).toBe("Apple");
    });

    it("follows a change to for", async () => {
      render(html`
        <use-selectedcontent id="display" for="other"></use-selectedcontent>
        <use-select-panel-input id="fruit">${fruitOptionsWithApple}</use-select-panel-input>
      `);
      const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;
      const display = document.getElementById("display") as HTMLElement;

      expect(display.textContent).toBe("");

      display.setAttribute("for", "fruit");

      expect(display.textContent).toBe("Apple");
    });
  });

  describe("commands", () => {
    it("closes from a second click on a --toggle button", async () => {
      render(html`
        <button type="button" id="toggle" commandfor="fruit" command="--toggle">Toggle</button>
        <use-select-panel-input id="fruit" name="fruit">${fruitOptions}</use-select-panel-input>
      `);
      const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;
      const toggle = document.querySelector("#toggle") as HTMLButtonElement;

      await userEvent.click(toggle);
      await waitFor(() => isOpen(selectPanel), "the panel to open");
      await userEvent.click(toggle);
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
    });

    it("shows below the invoking button, hides, and returns focus to it", async () => {
      render(html`
        <button type="button" id="show" commandfor="fruit" command="--show">Show</button>
        <use-select-panel-input id="fruit" name="fruit">${fruitOptions}</use-select-panel-input>
      `);
      const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;
      const show = document.querySelector("#show") as HTMLButtonElement;
      const { panel, search } = parts(selectPanel);

      await userEvent.click(show);
      await waitFor(() => isOpen(selectPanel), "the panel to open");

      const showBox = show.getBoundingClientRect();
      const panelBox = panel.getBoundingClientRect();
      expect(panelBox.top).toBeGreaterThanOrEqual(showBox.bottom - 1);
      expect(Math.abs(panelBox.left - showBox.left)).toBeLessThan(2);

      search.focus();
      const hide = new Event("command") as Event & { command: string };
      hide.command = "--hide";
      selectPanel.dispatchEvent(hide);

      expect(isOpen(selectPanel)).toBe(false);
      expect(document.activeElement).toBe(show);
    });
  });

  describe("search", () => {
    it("fires search as the text changes and makes the first new option active", async () => {
      const { selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const queries: string[] = [];
      selectPanel.addEventListener("search", () => {
        queries.push(selectPanel.query);
        selectPanel.querySelectorAll("use-option").forEach((option) => option.remove());
        const option = document.createElement("use-option");
        option.setAttribute("value", selectPanel.query);
        option.textContent = selectPanel.query;
        selectPanel.append(option);
      });
      const inputEvents: Event[] = [];
      selectPanel.addEventListener("input", (event) => inputEvents.push(event));

      await openPanel(selectPanel);
      await userEvent.keyboard("ki");

      expect(queries).toEqual(["k", "ki"]);
      expect(inputEvents).toHaveLength(0);
      await waitFor(
        () => selectPanel.activeOption?.textContent === "ki",
        "the new option to be active",
      );
    });

    it("clears the search with Escape, then closes the panel", async () => {
      const { selectPanel, search, trigger } = await renderSelectPanel(
        defaultSelectPanel(fruitOptions),
      );

      await openPanel(selectPanel);
      await userEvent.keyboard("ap");
      await userEvent.keyboard("{Escape}");

      expect(search.value).toBe("");
      expect(isOpen(selectPanel)).toBe(true);

      await userEvent.keyboard("{Escape}");

      await waitFor(() => !isOpen(selectPanel), "the panel to close");
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
    });

    it("names the search box from searchplaceholder, then the search string's own fallbacks", async () => {
      const { selectPanel, search } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const expectName = async (expected: string) => {
        await selectPanel.updateComplete;
        expect(search.placeholder).toBe(expected);
        expect(search.getAttribute("aria-label")).toBe(expected);
      };

      try {
        await expectName("Search");

        setStringResolver((_locale, component, key) =>
          component === "use-select-panel-input" && key === "search" ? "Rechercher" : undefined,
        );
        notifyStringsChange();
        await expectName("Rechercher");

        selectPanel.strings = { search: "Find" };
        await expectName("Find");

        selectPanel.setAttribute("searchplaceholder", "Search by {name}");
        await expectName("Search by {name}");

        selectPanel.setAttribute("searchplaceholder", "");
        await expectName("Find");

        selectPanel.searchPlaceholder = "Search by email";
        await expectName("Search by email");

        selectPanel.setAttribute("searchplaceholder", "Search by phone");
        await expectName("Search by phone");

        selectPanel.removeAttribute("searchplaceholder");
        await expectName("Find");
      } finally {
        setStringResolver(undefined);
      }
    });

    it("updates the search box's name while open, keeping its text and focus", async () => {
      const { selectPanel, search } = await renderSelectPanel(defaultSelectPanel(fruitOptions));

      await openPanel(selectPanel);
      await userEvent.keyboard("sa");
      selectPanel.setAttribute("searchplaceholder", "Search everything");
      await selectPanel.updateComplete;

      expect(search.placeholder).toBe("Search everything");
      expect(search.getAttribute("aria-label")).toBe("Search everything");
      expect(search.value).toBe("sa");
      expect(isOpen(selectPanel)).toBe(true);
      expect(selectPanel.shadowRoot?.activeElement).toBe(search);
    });

    it("exposes the search box as searchInput once it has rendered", async () => {
      const selectPanel = new UseSelectPanelInput();
      expect(selectPanel.searchInput).toBeNull();

      document.body.append(selectPanel);

      try {
        expect(selectPanel.searchInput).toBeNull();
        await selectPanel.updateComplete;
        expect(selectPanel.searchInput).toBeInstanceOf(HTMLInputElement);
        expect(selectPanel.searchInput).toBe(parts(selectPanel).search);
      } finally {
        selectPanel.remove();
      }
    });
  });

  describe("panel", () => {
    it("keeps Tab inside the open panel, through the tabs slot", async () => {
      const { selectPanel, search } = await renderSelectPanel(
        defaultSelectPanel(html`
          <div slot="tabs">
            <label><input type="radio" name="scope" value="mine" checked /> Mine</label>
            <label><input type="radio" name="scope" value="all" /> All</label>
          </div>
          ${fruitOptions}
        `),
      );
      const [mine, all] = Array.from(
        selectPanel.querySelectorAll<HTMLInputElement>('[slot="tabs"] input'),
      );

      await openPanel(selectPanel);
      await userEvent.keyboard("{Tab}");

      expect(document.activeElement).toBe(mine);

      await userEvent.keyboard("{ArrowRight}");

      expect(all.checked).toBe(true);
      expect(document.activeElement).toBe(all);

      await userEvent.keyboard("{Tab}");

      expect(selectPanel.shadowRoot?.activeElement).toBe(search);

      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");

      expect(document.activeElement).toBe(all);
      expect(isOpen(selectPanel)).toBe(true);
    });

    it("closes when its trigger is clicked again", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(defaultSelectPanel(fruitOptions));

      await userEvent.click(trigger);
      await waitFor(() => isOpen(selectPanel), "the panel to open");
      await userEvent.click(trigger);
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
      expect(document.activeElement).toBe(selectPanel);
    });

    it("closes on a click outside", async () => {
      const { selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptions));

      await openPanel(selectPanel);
      await page.getByRole("button", { name: "After" }).click();

      await waitFor(() => !isOpen(selectPanel), "the panel to close");
    });

    it("anchors the panel below the trigger", async () => {
      const { selectPanel, trigger, panel } = await renderSelectPanel(
        defaultSelectPanel(fruitOptions),
      );

      await openPanel(selectPanel);

      const triggerBox = trigger.getBoundingClientRect();
      const panelBox = panel.getBoundingClientRect();
      expect(panelBox.top).toBeGreaterThanOrEqual(triggerBox.bottom - 1);
      expect(Math.abs(panelBox.left - triggerBox.left)).toBeLessThan(2);
    });

    it("anchors the panel below a custom trigger", async () => {
      const { selectPanel, panel } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button type="button" id="custom">Add fruit</button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      await userEvent.click(custom);
      await waitFor(() => isOpen(selectPanel), "the panel to open");

      const triggerBox = custom.getBoundingClientRect();
      const panelBox = panel.getBoundingClientRect();
      expect(panelBox.top).toBeGreaterThanOrEqual(triggerBox.bottom - 1);
      expect(Math.abs(panelBox.left - triggerBox.left)).toBeLessThan(2);
    });

    it("names the trigger with its label and value", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const label = document.querySelector("label") as HTMLLabelElement;
      const selectedContent = selectPanel.shadowRoot?.querySelector('[part="selectedcontent"]');

      expect(trigger.ariaLabelledByElements).toEqual([label, selectedContent]);
    });

    it("doesn't open while disabled", async () => {
      const { selectPanel, trigger } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      selectPanel.disabled = true;
      await selectPanel.updateComplete;

      expect(trigger.disabled).toBe(true);

      selectPanel.show();

      expect(isOpen(selectPanel)).toBe(false);
    });
  });

  describe("morphing", () => {
    const customTriggerMarkup = `<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit" multiple>
      <button type="button" id="custom">Add fruit</button>
      <use-option value="apple">Apple</use-option>
      <use-option value="cherry">Cherry</use-option>
    </use-select-panel-input>`;

    async function renderFromMarkup(markup: string) {
      const container = document.createElement("div");
      container.innerHTML = `<label for="fruit">Fruit</label>${markup}`;
      document.body.replaceChildren(container);
      const selectPanel = container.querySelector("use-select-panel-input") as UseSelectPanelInput;
      await selectPanel.updateComplete;
      return selectPanel;
    }

    it("takes back a custom trigger whose attributes were stripped without a morph hook", async () => {
      const selectPanel = await renderFromMarkup(customTriggerMarkup);
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      removeAttributes([custom], ["slot", "aria-haspopup", "aria-expanded"]);
      await settle();

      expect(custom.assignedSlot?.name).toBe("trigger");
      expect(custom.getAttribute("aria-haspopup")).toBe("dialog");
      expect(custom.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(custom);
      await waitFor(() => isOpen(selectPanel), "the panel to open");

      expect(custom.getAttribute("aria-expanded")).toBe("true");
    });

    it("keeps working after the server markup is morphed over it with the use-wc/morph hook", async () => {
      const selectPanel = await renderFromMarkup(customTriggerMarkup);
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      morph(selectPanel, customTriggerMarkup, idiomorphCallbacks);
      await settle();

      expect(selectPanel.querySelector("#custom")).toBe(custom);
      expect(custom.assignedSlot?.name).toBe("trigger");
      expect(custom.getAttribute("aria-haspopup")).toBe("dialog");

      await userEvent.click(custom);
      await waitFor(() => isOpen(selectPanel), "the panel to open");
      selectPanel.options[1].click();

      expect(selectPanel.values).toEqual(["cherry"]);
    });

    it("adopts a custom trigger replaced by an equal new one", async () => {
      const selectPanel = await renderFromMarkup(customTriggerMarkup);
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;

      const replacement = replaceWithClone(
        custom,
        '<button type="button" id="custom">Add fruit</button>',
      );
      await settle();

      expect(selectPanel.trigger).toBe(replacement);
      expect(replacement.assignedSlot?.name).toBe("trigger");
      expect(replacement.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(replacement);
      await waitFor(() => isOpen(selectPanel), "the panel to open");
    });

    it("keeps showing the value in a use-selectedcontent the morph emptied", async () => {
      const markup = `<use-select-panel-input id="fruit" name="fruit" placeholder="Choose a fruit">
        <use-selectedcontent></use-selectedcontent>
        <use-option value="apple" selected>Apple</use-option>
        <use-option value="cherry">Cherry</use-option>
      </use-select-panel-input>`;
      const selectPanel = await renderFromMarkup(markup);
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

      expect(selectedContent.textContent).toBe("Apple");

      morph(selectPanel, markup, idiomorphCallbacks);
      await settle();

      expect(selectedContent.assignedSlot?.name).toBe("selectedcontent");
      expect(selectedContent.textContent).toBe("Apple");
      expect(selectPanel.value).toBe("apple");
    });

    it("keeps showing its clear button after the server markup is morphed over it", async () => {
      const markup = `<use-select-panel-input id="fruit" name="fruit" clearable>
        <use-option value="apple" selected>Apple</use-option>
      </use-select-panel-input>`;
      const selectPanel = await renderFromMarkup(markup);
      const clearButton = selectPanel.shadowRoot?.querySelector('[part="clear"]') as HTMLElement;

      morph(selectPanel, markup);
      await settle();

      expect(clearButton.checkVisibility()).toBe(true);

      await userEvent.click(clearButton);

      expect(selectPanel.value).toBe("");
    });
  });
});
