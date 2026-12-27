import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import type { TemplateResult } from "lit";
import { removeAttributes, settle } from "../../utils/morph-test-helpers";

import "./use-search-panel";
import "../use-option/use-option";
import { UseSearchPanel } from "./use-search-panel";
import { UseOption } from "../use-option/use-option";
import { notifyStringsChange, setStringResolver } from "../../utils/strings";
import { UsePickEvent } from "../../utils/use-pick-event";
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

function parts(searchPanel: UseSearchPanel) {
  const root = searchPanel.shadowRoot as ShadowRoot;
  return {
    defaultTrigger: root.querySelector<HTMLButtonElement>('[part="trigger"]') as HTMLButtonElement,
    panel: root.querySelector<HTMLElement>('[part="panel"]') as HTMLElement,
    search: root.querySelector<HTMLInputElement>('[part="search"]') as HTMLInputElement,
    listbox: root.querySelector<HTMLElement>('[part="listbox"]') as HTMLElement,
  };
}

function isOpen(searchPanel: UseSearchPanel) {
  return parts(searchPanel).panel.matches(":popover-open");
}

function focusedInside(searchPanel: UseSearchPanel) {
  return searchPanel.shadowRoot?.activeElement ?? null;
}

async function openPanel(searchPanel: UseSearchPanel) {
  searchPanel.show();
  await waitFor(() => isOpen(searchPanel), "the panel to open");
  await waitFor(
    () => focusedInside(searchPanel) === parts(searchPanel).search,
    "the search box to take focus",
  );
}

const taskOptions = html`
  <use-option value="7">JPC-7 Sand the walnut top</use-option>
  <use-option value="8" disabled>JPC-8 Glue the frame</use-option>
  <use-option value="9">JPC-9 Sand drawer fronts</use-option>
`;

async function renderSearchPanel(content: TemplateResult) {
  render(html`
    <form>
      <use-search-panel id="timer">${content}</use-search-panel>
      <button id="after" type="button">After</button>
    </form>
  `);

  const form = document.querySelector("form") as HTMLFormElement;
  const searchPanel = document.querySelector("use-search-panel") as UseSearchPanel;
  await searchPanel.updateComplete;
  const options = Array.from(searchPanel.querySelectorAll<UseOption>("use-option"));
  return { form, searchPanel, options, ...parts(searchPanel) };
}

describe("use-search-panel", () => {
  describe("trigger", () => {
    it("takes the first button as its trigger, opening a dialog from a click", async () => {
      const { searchPanel, search, panel } = await renderSearchPanel(html`
        <button type="button">Start timer…</button>
        ${taskOptions}
      `);
      const trigger = searchPanel.querySelector("button") as HTMLButtonElement;

      expect(trigger.slot).toBe("trigger");
      expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(searchPanel.trigger).toBe(trigger);
      expect(searchPanel.options).toHaveLength(3);
      expect(panel.getAttribute("role")).toBe("dialog");
      expect(panel.ariaLabelledByElements).toEqual([trigger]);

      await userEvent.click(trigger);
      await waitFor(() => isOpen(searchPanel), "the panel to open");

      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(focusedInside(searchPanel)).toBe(search);
      expect(searchPanel.matches(":state(open)")).toBe(true);
    });

    it("shows its label on the default trigger and names the panel and list with it", async () => {
      render(html`<use-search-panel label="Start timer">${taskOptions}</use-search-panel>`);
      const searchPanel = document.querySelector("use-search-panel") as UseSearchPanel;
      await searchPanel.updateComplete;
      const { defaultTrigger, panel, listbox } = parts(searchPanel);

      expect(defaultTrigger.textContent?.trim()).toBe("Start timer");
      expect(panel.ariaLabel).toBe("Start timer");
      expect(listbox.ariaLabel).toBe("Start timer");
    });

    it("opens with what was typed on the closed trigger in the search box", async () => {
      const { searchPanel, search } = await renderSearchPanel(html`
        <button type="button">Start timer…</button>
        ${taskOptions}
      `);
      const searches: string[] = [];
      searchPanel.addEventListener("search", () => searches.push(searchPanel.query));
      searchPanel.focus();

      await userEvent.keyboard("s");
      await waitFor(() => isOpen(searchPanel), "the panel to open");

      expect(search.value).toBe("s");
      expect(searches).toEqual(["s"]);
      expect(search.selectionStart).toBe(1);
    });

    it("doesn't open while disabled", async () => {
      const { searchPanel, defaultTrigger } = await renderSearchPanel(taskOptions);
      searchPanel.disabled = true;
      await searchPanel.updateComplete;

      searchPanel.show();

      expect(isOpen(searchPanel)).toBe(false);
      expect(defaultTrigger.disabled).toBe(true);
      expect(searchPanel.matches(":state(disabled)")).toBe(true);
    });
  });

  describe("choosing", () => {
    it("fires use-pick on the chosen option, stores nothing, and closes", async () => {
      const { form, searchPanel, options } = await renderSearchPanel(html`
        <button type="button">Start timer…</button>
        ${taskOptions}
      `);
      const picked: string[] = [];
      searchPanel.addEventListener("use-pick", (event) =>
        picked.push((event.target as UseOption).value ?? ""),
      );

      await openPanel(searchPanel);
      await userEvent.click(options[2]);

      expect(picked).toEqual(["9"]);
      expect(options[2].selected).toBe(false);
      expect(options[2].getAttribute("aria-selected")).not.toBe("true");
      expect([...new FormData(form).keys()]).toEqual([]);
      await waitFor(() => !isOpen(searchPanel), "the panel to close");
      expect(document.activeElement).toBe(searchPanel.trigger);
    });

    it("chooses the first option with Enter in the search box", async () => {
      const { searchPanel } = await renderSearchPanel(taskOptions);
      const picked: string[] = [];
      searchPanel.addEventListener("use-pick", (event) =>
        picked.push((event.target as UseOption).value ?? ""),
      );

      await openPanel(searchPanel);
      await userEvent.keyboard("{Enter}");

      expect(picked).toEqual(["7"]);
      await waitFor(() => !isOpen(searchPanel), "the panel to close");
    });

    it("stays open with the search text selected when use-pick is canceled", async () => {
      const { searchPanel, search } = await renderSearchPanel(taskOptions);
      searchPanel.addEventListener("use-pick", (event) => event.preventDefault());

      await openPanel(searchPanel);
      await userEvent.keyboard("sand");
      await userEvent.keyboard("{Enter}");

      expect(isOpen(searchPanel)).toBe(true);
      expect(focusedInside(searchPanel)).toBe(search);
      expect(search.selectionStart).toBe(0);
      expect(search.selectionEnd).toBe(4);
    });
  });

  describe("links", () => {
    const linkOptions = html`
      <use-option value="settings"><a href="#settings" tabindex="-1">Settings</a></use-option>
      <use-option value="tasks"><a href="#tasks" tabindex="-1">Tasks</a></use-option>
    `;

    function recordLinkClicks(searchPanel: UseSearchPanel) {
      const clicks: MouseEvent[] = [];
      searchPanel.querySelectorAll("a").forEach((link) =>
        link.addEventListener("click", (event) => {
          clicks.push(event);
        }),
      );
      return clicks;
    }

    it("carries the modifier keys of the Enter key press on use-pick", async () => {
      const { searchPanel } = await renderSearchPanel(taskOptions);
      const picks: UsePickEvent[] = [];
      searchPanel.addEventListener("use-pick", (event) => picks.push(event as UsePickEvent));

      await openPanel(searchPanel);
      await userEvent.keyboard("{Shift>}{Enter}{/Shift}");

      expect(picks).toHaveLength(1);
      expect(picks[0]).toBeInstanceOf(UsePickEvent);
      expect(picks[0].shiftKey).toBe(true);
      expect(picks[0].metaKey).toBe(false);
    });

    it("follows the option's link on Enter with the same modifier keys", async () => {
      const { searchPanel } = await renderSearchPanel(linkOptions);
      const clicks = recordLinkClicks(searchPanel);

      await openPanel(searchPanel);
      await userEvent.keyboard("{Shift>}{Enter}{/Shift}");

      expect(clicks).toHaveLength(1);
      expect((clicks[0].target as HTMLAnchorElement).hash).toBe("#settings");
      expect(clicks[0].shiftKey).toBe(true);
      await waitFor(() => !isOpen(searchPanel), "the panel to close");
    });

    it("doesn't follow the link when use-pick is canceled", async () => {
      const { searchPanel, options } = await renderSearchPanel(linkOptions);
      const clicks = recordLinkClicks(searchPanel);
      searchPanel.addEventListener("use-pick", (event) => event.preventDefault());

      await openPanel(searchPanel);
      await userEvent.keyboard("{Enter}");

      expect(clicks).toHaveLength(0);

      const link = options[1].querySelector("a") as HTMLAnchorElement;
      const click = new MouseEvent("click", { bubbles: true, cancelable: true, composed: true });
      link.dispatchEvent(click);

      expect(click.defaultPrevented).toBe(true);
      expect(isOpen(searchPanel)).toBe(true);
    });

    it("leaves a click on the link to the browser, without clicking it again", async () => {
      const { searchPanel, options } = await renderSearchPanel(linkOptions);
      const clicks = recordLinkClicks(searchPanel);
      const picks: string[] = [];
      searchPanel.addEventListener("use-pick", (event) =>
        picks.push((event.target as UseOption).value ?? ""),
      );

      await openPanel(searchPanel);
      const link = options[1].querySelector("a") as HTMLAnchorElement;
      link.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }),
      );

      expect(picks).toEqual(["tasks"]);
      expect(clicks).toHaveLength(1);
      await waitFor(() => !isOpen(searchPanel), "the panel to close");
    });
  });

  describe("keyboard", () => {
    it("keeps focus in the search box while the arrow keys move through the options", async () => {
      const { searchPanel, options, search, listbox } = await renderSearchPanel(taskOptions);
      const picked: string[] = [];
      searchPanel.addEventListener("use-pick", (event) => {
        event.preventDefault();
        picked.push((event.target as UseOption).value ?? "");
      });

      await openPanel(searchPanel);

      expect(search.getAttribute("role")).toBe("combobox");
      expect(listbox.hasAttribute("tabindex")).toBe(false);
      expect(searchPanel.activeOption).toBe(options[0]);
      expect(search.ariaActiveDescendantElement).toBe(options[0]);

      await userEvent.keyboard("{ArrowDown}");

      expect(focusedInside(searchPanel)).toBe(search);
      expect(searchPanel.activeOption).toBe(options[2]);

      await userEvent.keyboard("{ArrowDown}");

      expect(searchPanel.activeOption).toBe(options[0]);

      await userEvent.keyboard("{ArrowUp}{Enter}");

      expect(picked).toEqual(["9"]);
      expect(focusedInside(searchPanel)).toBe(search);
    });

    it("keeps focus in the search box when an option is clicked", async () => {
      const { searchPanel, options, search } = await renderSearchPanel(taskOptions);
      searchPanel.addEventListener("use-pick", (event) => event.preventDefault());

      await openPanel(searchPanel);
      await userEvent.click(options[2]);

      expect(focusedInside(searchPanel)).toBe(search);
      expect(searchPanel.activeOption).toBe(options[2]);
    });

    it("traps Tab in the panel, going round the search box and the tabs", async () => {
      const { searchPanel, search } = await renderSearchPanel(html`
        <div slot="tabs">
          <label><input type="radio" name="scope" value="mine" checked /> Mine</label>
          <label><input type="radio" name="scope" value="all" /> All</label>
        </div>
        ${taskOptions}
      `);
      const mine = searchPanel.querySelector<HTMLInputElement>('input[value="mine"]');
      const all = searchPanel.querySelector<HTMLInputElement>('input[value="all"]');

      await openPanel(searchPanel);
      await userEvent.keyboard("{Tab}");

      expect(document.activeElement).toBe(mine);

      await userEvent.keyboard("{ArrowRight}");

      expect(all?.checked).toBe(true);
      expect(document.activeElement).toBe(all);

      await userEvent.keyboard("{Tab}");

      expect(focusedInside(searchPanel)).toBe(search);

      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");

      expect(document.activeElement).toBe(all);
      expect(isOpen(searchPanel)).toBe(true);
    });

    it("empties the search box with Escape, then closes and returns focus", async () => {
      const { searchPanel, search, defaultTrigger } = await renderSearchPanel(taskOptions);

      await openPanel(searchPanel);
      await userEvent.keyboard("sand");
      await userEvent.keyboard("{Escape}");

      expect(search.value).toBe("");
      expect(isOpen(searchPanel)).toBe(true);

      await userEvent.keyboard("{Escape}");
      await waitFor(() => !isOpen(searchPanel), "the panel to close");

      expect(focusedInside(searchPanel)).toBe(defaultTrigger);
    });
  });

  describe("search box", () => {
    it("names the search box from searchplaceholder, then the search string's own fallbacks", async () => {
      const { searchPanel, search } = await renderSearchPanel(taskOptions);
      const expectName = async (expected: string) => {
        await searchPanel.updateComplete;
        expect(search.placeholder).toBe(expected);
        expect(search.getAttribute("aria-label")).toBe(expected);
      };

      try {
        await expectName("Search");

        setStringResolver((_locale, component, key) =>
          component === "use-search-panel" && key === "search" ? "Rechercher" : undefined,
        );
        notifyStringsChange();
        await expectName("Rechercher");

        searchPanel.strings = { search: "Find" };
        await expectName("Find");

        searchPanel.setAttribute("searchplaceholder", "Search by {name}");
        await expectName("Search by {name}");

        searchPanel.setAttribute("searchplaceholder", "");
        await expectName("Find");

        searchPanel.searchPlaceholder = "Search by email";
        await expectName("Search by email");

        searchPanel.setAttribute("searchplaceholder", "Search by phone");
        await expectName("Search by phone");

        searchPanel.removeAttribute("searchplaceholder");
        await expectName("Find");
      } finally {
        setStringResolver(undefined);
      }
    });

    it("updates the search box's name while open, keeping its text and focus", async () => {
      const { searchPanel, search } = await renderSearchPanel(taskOptions);

      await openPanel(searchPanel);
      await userEvent.keyboard("sa");
      searchPanel.setAttribute("searchplaceholder", "Search everything");
      await searchPanel.updateComplete;

      expect(search.placeholder).toBe("Search everything");
      expect(search.getAttribute("aria-label")).toBe("Search everything");
      expect(search.value).toBe("sa");
      expect(isOpen(searchPanel)).toBe(true);
      expect(searchPanel.shadowRoot?.activeElement).toBe(search);
    });

    it("exposes the search box as searchInput once it has rendered", async () => {
      const searchPanel = new UseSearchPanel();
      expect(searchPanel.searchInput).toBeNull();

      document.body.append(searchPanel);

      try {
        expect(searchPanel.searchInput).toBeNull();
        await searchPanel.updateComplete;
        expect(searchPanel.searchInput).toBeInstanceOf(HTMLInputElement);
        expect(searchPanel.searchInput).toBe(parts(searchPanel).search);
      } finally {
        searchPanel.remove();
      }
    });
  });

  describe("options", () => {
    it("makes the first available option active when the options change", async () => {
      const { searchPanel, options } = await renderSearchPanel(taskOptions);

      await openPanel(searchPanel);
      options[0].hidden = true;
      await waitFor(() => searchPanel.activeOption === options[2], "the next option to be active");

      const added = document.createElement("use-option") as UseOption;
      added.value = "1";
      added.textContent = "JPC-1 Measure twice";
      searchPanel.prepend(added);
      await waitFor(() => searchPanel.activeOption === added, "the added option to be active");
    });
  });

  describe("morphing", () => {
    it("takes back a trigger whose attributes were stripped without a morph hook", async () => {
      const { searchPanel } = await renderSearchPanel(html`
        <button type="button">Start timer…</button>
        ${taskOptions}
      `);
      const trigger = searchPanel.querySelector("button") as HTMLButtonElement;

      removeAttributes([trigger], ["slot", "aria-haspopup", "aria-expanded"]);
      await settle();

      expect(trigger.assignedSlot?.name).toBe("trigger");
      expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
      expect(trigger.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(trigger);
      await waitFor(() => isOpen(searchPanel), "the panel to open");

      expect(trigger.getAttribute("aria-expanded")).toBe("true");
    });
  });
});
