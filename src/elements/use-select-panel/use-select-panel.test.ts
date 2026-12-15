import { expect, describe, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import type { TemplateResult } from "lit";

import "./use-select-panel";
import "../use-option/use-option";
import "../use-selectedcontent/use-selectedcontent";
import { UseSelectPanel } from "./use-select-panel";
import { UseOption } from "../use-option/use-option";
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

function parts(selectPanel: UseSelectPanel) {
  const root = selectPanel.shadowRoot as ShadowRoot;
  return {
    trigger: root.querySelector<HTMLButtonElement>('[part="trigger"]') as HTMLButtonElement,
    panel: root.querySelector<HTMLElement>('[part="panel"]') as HTMLElement,
    search: root.querySelector<HTMLInputElement>('[part="search"]') as HTMLInputElement,
  };
}

function isOpen(selectPanel: UseSelectPanel) {
  return parts(selectPanel).panel.matches(":popover-open");
}

async function openPanel(selectPanel: UseSelectPanel) {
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

function defaultSelectPanel(content: TemplateResult) {
  return html`<use-select-panel id="fruit" name="fruit" placeholder="Choose a fruit"
    >${content}</use-select-panel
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
  const selectPanel = document.querySelector("use-select-panel") as UseSelectPanel;
  await selectPanel.updateComplete;
  const options = Array.from(selectPanel.querySelectorAll<UseOption>("use-option"));
  return { form, selectPanel, options, ...parts(selectPanel) };
}

describe("use-select-panel", () => {
  describe("form value", () => {
    it("posts its name and value, and a form reset restores them", async () => {
      const { form, selectPanel, options } = await renderSelectPanel(
        html`<use-select-panel id="fruit" name="fruit" value="apple" placeholder="Choose a fruit">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel>`,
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
        html`<use-select-panel id="fruit" name="fruit" value="kiwi">
          <use-selectedcontent><b>Kiwi</b></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel>`,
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
        html`<use-select-panel id="fruit" name="fruit" multiple>
          <use-selectedcontent></use-selectedcontent>
          <use-option value="apple" selected>Apple</use-option>
          <use-option value="banana">Banana</use-option>
          <use-option value="cherry">Cherry</use-option>
        </use-select-panel>`,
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
        html`<use-select-panel id="fruit" name="fruit" required>
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel>`,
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
      const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;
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

    it("adds a use-selectedcontent when the page supplies none", async () => {
      const { selectPanel } = await renderSelectPanel(defaultSelectPanel(fruitOptions));
      const selectedContent = selectPanel.querySelector("use-selectedcontent");

      expect(selectedContent?.slot).toBe("selectedcontent");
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
      const { selectPanel, options, search, trigger } = await renderSelectPanel(
        defaultSelectPanel(fruitOptions),
      );

      await openPanel(selectPanel);

      expect(selectPanel.activeOption).toBe(options[0]);
      expect(search.ariaActiveDescendantElement).toBe(options[0]);

      await userEvent.keyboard("{ArrowDown}");

      expect(selectPanel.activeOption).toBe(options[2]);

      await userEvent.keyboard("{Enter}");

      expect(selectPanel.value).toBe("cherry");
      await waitFor(() => !isOpen(selectPanel), "the panel to close");
      expect(selectPanel.shadowRoot?.activeElement).toBe(trigger);
    });
  });

  describe("clearing", () => {
    it("puts the placeholder back and fires input and change", async () => {
      const { form, selectPanel } = await renderSelectPanel(
        html`<use-select-panel id="fruit" name="fruit" value="apple" placeholder="Choose a fruit">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel>`,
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
        html`<use-select-panel id="fruit" name="fruit" value="apple">
          <use-selectedcontent></use-selectedcontent>
          ${fruitOptions}
        </use-select-panel>`,
      );
      const command = new Event("command") as Event & { command: string };
      command.command = "--clear";

      selectPanel.dispatchEvent(command);

      expect(selectPanel.value).toBe("");
    });
  });

  describe("custom trigger", () => {
    it("opens the panel and fills a use-selectedcontent inside it", async () => {
      const { selectPanel, options } = await renderSelectPanel(
        defaultSelectPanel(html`
          <button slot="trigger" type="button" id="custom">
            Fruit: <use-selectedcontent></use-selectedcontent>
          </button>
          ${fruitOptions}
        `),
      );
      const custom = selectPanel.querySelector("#custom") as HTMLButtonElement;
      const selectedContent = custom.querySelector("use-selectedcontent") as HTMLElement;

      expect(selectedContent.hasAttribute("slot")).toBe(false);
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
          <button slot="trigger" type="button" id="custom">Add fruit</button>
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
          <button slot="trigger" type="button" id="custom">Add fruit</button>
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
      const selectedContent = selectPanel.querySelector("use-selectedcontent");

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
});
