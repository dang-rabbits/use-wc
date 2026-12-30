import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import type { TemplateResult } from "lit";

import "../elements/use-datalist/use-datalist";
import "../elements/use-search-panel/use-search-panel";
import "../elements/use-select-panel-input/use-select-panel-input";
import "../elements/use-option/use-option";
import type { UseDatalist } from "../elements/use-datalist/use-datalist";
import type { UseOption } from "../elements/use-option/use-option";
import type { UseSearchPanel } from "../elements/use-search-panel/use-search-panel";
import type { UseSelectPanelInput } from "../elements/use-select-panel-input/use-select-panel-input";
import type { UseAnnounce } from "../elements/use-announce/use-announce";
import { clearLocales, registerLocales } from "../i18n/i18n";

type ResultsElement = UseDatalist | UseSearchPanel | UseSelectPanelInput;

const fruits = html`
  <use-option value="apple">Apple</use-option>
  <use-option value="apricot">Apricot</use-option>
  <use-option value="banana">Banana</use-option>
`;

function announcedText(container: Element = document.body) {
  const announcer = container.querySelector<UseAnnounce>(":scope > use-announce");
  return announcer?.shadowRoot?.querySelector('[role="status"]')?.textContent ?? "";
}

function waitForAnnouncement(text: string, container?: Element) {
  return vi.waitFor(() => expect(announcedText(container)).toBe(text), { timeout: 2000 });
}

async function settle() {
  await vi.advanceTimersByTimeAsync(0);
}

async function waitPastAnnouncement() {
  await vi.advanceTimersByTimeAsync(700);
}

function filter(element: ResultsElement, query: string) {
  for (const option of element.querySelectorAll<UseOption>("use-option")) {
    option.hidden = !option.textContent?.toLowerCase().includes(query.toLowerCase());
  }
}

async function renderElement(template: TemplateResult, selector: string) {
  const { container } = render(template);
  const element = container.querySelector(selector) as ResultsElement;
  await element.updateComplete;
  return element;
}

const cases = [
  {
    name: "use-datalist",
    async setup() {
      const element = (await renderElement(
        html`<input aria-label="Fruit" /><use-datalist popover aria-label="Fruits"
            >${fruits}</use-datalist
          >`,
        "use-datalist",
      )) as UseDatalist;
      const input = element.input as HTMLInputElement;
      input.addEventListener("input", () => filter(element, input.value));
      input.focus();
      return { element, input };
    },
  },
  {
    name: "use-search-panel",
    async setup() {
      const element = (await renderElement(
        html`<use-search-panel label="Fruits"
          ><button slot="tabs" type="button">B only</button>${fruits}</use-search-panel
        >`,
        "use-search-panel",
      )) as UseSearchPanel;
      return openPanel(element);
    },
  },
  {
    name: "use-select-panel-input",
    async setup() {
      const element = (await renderElement(
        html`<use-select-panel-input name="fruit"
          ><button slot="tabs" type="button">B only</button>${fruits}</use-select-panel-input
        >`,
        "use-select-panel-input",
      )) as UseSelectPanelInput;
      return openPanel(element);
    },
  },
];

async function openPanel(element: UseSearchPanel | UseSelectPanelInput) {
  const input = element.searchInput as HTMLInputElement;
  element.addEventListener("search", () => filter(element, element.query));
  element.show();
  await vi.waitFor(() => expect(element.shadowRoot?.activeElement).toBe(input));
  await settle();
  return { element, input };
}

describe("ResultsAnnouncementController", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    clearLocales();
    document.querySelectorAll("body > use-announce").forEach((announcer) => announcer.remove());
  });

  describe.each(cases)("in $name", ({ setup }) => {
    it("announces the number of options as the search changes them", async () => {
      await setup();

      await userEvent.keyboard("ap");
      await waitForAnnouncement("2 results");
      await userEvent.keyboard("p");
      await waitForAnnouncement("1 result");
      await userEvent.keyboard("x");
      await waitForAnnouncement("No results");
    });

    it("announces options that arrive after the search", async () => {
      const { element } = await setup();

      await userEvent.keyboard("a");
      await settle();
      element.querySelectorAll("use-option").forEach((option) => option.remove());
      element.insertAdjacentHTML(
        "beforeend",
        "<use-option>Avocado</use-option><use-option>Acai</use-option>",
      );
      await waitForAnnouncement("2 results");
    });

    it("doesn't count a disabled option", async () => {
      const { element } = await setup();

      await userEvent.keyboard("a");
      element.querySelectorAll("use-option").forEach((option) => option.remove());
      element.insertAdjacentHTML("beforeend", "<use-option disabled>Nothing found</use-option>");
      await waitForAnnouncement("No results");
    });

    it("stays silent when options change without a search", async () => {
      const { element } = await setup();

      element.querySelector("use-option")?.remove();
      await waitPastAnnouncement();
      expect(announcedText()).toBe("");
    });

    it("stays silent after a pick, dropping a count that hasn't been read", async () => {
      const { element } = await setup();

      await userEvent.keyboard("ap");
      await settle();
      element.querySelector<UseOption>("use-option")?.click();
      await settle();
      element.querySelector("use-option:last-of-type")?.remove();
      await waitPastAnnouncement();
      expect(announcedText()).toBe("");
    });

    it("drops a count that hasn't been read when Escape closes the list", async () => {
      const { element, input } = await setup();

      await userEvent.keyboard("ap");
      await settle();

      if (element.localName !== "use-datalist") {
        input.value = "";
      }

      await userEvent.keyboard("{Escape}");
      await waitPastAnnouncement();
      expect(announcedText()).toBe("");
    });

    it("uses registered translations and the element's own strings", async () => {
      const results = {
        zero: "Aucun résultat",
        one: "{count} résultat",
        other: "{count} résultats",
      };
      registerLocales({
        locales: {
          fr: {
            "use-datalist": { results },
            "use-search-panel": { results },
            "use-select-panel-input": { results },
          },
        },
      });
      const { element } = await setup();
      element.lang = "fr";

      await userEvent.keyboard("ap");
      await waitForAnnouncement("2 résultats");
      await userEvent.keyboard("x");
      await waitForAnnouncement("Aucun résultat");
      element.strings = { results: "" };
      await userEvent.keyboard("{Backspace}");
      await waitPastAnnouncement();
      expect(announcedText()).toBe("Aucun résultat");
    });

    it("announces inside a modal dialog around it", async () => {
      const { element, input } = await setup();
      const dialog = document.createElement("dialog");
      element.parentElement?.append(dialog);

      if (element.localName === "use-datalist") {
        dialog.append(input, element);
      } else {
        element.hide();
        dialog.append(element);
      }

      dialog.showModal();

      if (element.localName === "use-datalist") {
        input.focus();
      } else {
        element.show();
        await vi.waitFor(() => expect(element.shadowRoot?.activeElement).toBe(input));
      }

      await userEvent.keyboard("ap");
      await waitForAnnouncement("2 results", dialog);
    });
  });

  it.each([cases[1], cases[2]])("announces a filter in the tabs slot of $name", async (panel) => {
    const { element } = await panel.setup();
    const tab = element.querySelector('[slot="tabs"]') as HTMLButtonElement;
    tab.addEventListener("click", () => filter(element, "b"));

    await userEvent.click(tab);
    await waitForAnnouncement("1 result");
  });

  it("announces when the page filters before the datalist hears the input event", async () => {
    const { container } = render(html`<input aria-label="Fruit" list="fruits" />`);
    const input = container.querySelector("input") as HTMLInputElement;
    const datalist = document.createElement("use-datalist");
    input.addEventListener("input", () => filter(datalist, input.value));
    datalist.id = "fruits";
    datalist.innerHTML = "<use-option>Apple</use-option><use-option>Banana</use-option>";
    container.append(datalist);
    await datalist.updateComplete;
    input.focus();

    await userEvent.keyboard("b");
    await waitForAnnouncement("1 result");
  });

  it("announces a character typed on the closed trigger", async () => {
    const element = (await renderElement(
      html`<use-search-panel label="Fruits">${fruits}</use-search-panel>`,
      "use-search-panel",
    )) as UseSearchPanel;
    element.addEventListener("search", () => filter(element, element.query));
    element.focus();

    await userEvent.keyboard("b");
    await waitForAnnouncement("1 result");
  });
});
