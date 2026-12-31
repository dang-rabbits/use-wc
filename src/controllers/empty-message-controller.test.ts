import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import "../elements/use-search-panel/use-search-panel";
import "../elements/use-select-panel-input/use-select-panel-input";
import "../elements/use-option/use-option";
import type { UseAnnounce } from "../elements/use-announce/use-announce";
import type { UseOption } from "../elements/use-option/use-option";
import type { UseSearchPanel } from "../elements/use-search-panel/use-search-panel";
import type { UseSelectPanelInput } from "../elements/use-select-panel-input/use-select-panel-input";
import { idiomorphCallbacks } from "../morph/morph";
import { accessibilityInfo } from "../utils/accessibility-test-helpers";
import { morph, replaceWithClone, settle } from "../utils/morph-test-helpers";

type Panel = UseSearchPanel | UseSelectPanelInput;

const options = `
  <use-option value="apple">Apple</use-option>
  <use-option value="banana">Banana</use-option>
`;
const message = `<p slot="empty">No fruit matches. <button type="button">Add a fruit</button></p>`;

function emptyPart(panel: Panel) {
  return panel.shadowRoot?.querySelector('[part="empty"]') as HTMLElement;
}

function isShown(panel: Panel) {
  return emptyPart(panel).checkVisibility();
}

function announcedText() {
  const announcer = document.querySelector<UseAnnounce>("body > use-announce");
  return announcer?.shadowRoot?.querySelector('[role="status"]')?.textContent ?? "";
}

function filter(panel: Panel) {
  for (const option of panel.options) {
    option.hidden = !option.textContent?.toLowerCase().includes(panel.query.toLowerCase());
  }
}

async function update(panel: Panel) {
  await settle();
  await panel.updateComplete;
}

describe.each(["use-search-panel", "use-select-panel-input"])("empty message in %s", (tag) => {
  function markup(content: string) {
    return `<${tag}><button type="button">Fruit</button>${content}</${tag}>`;
  }

  async function renderPanel(content: string) {
    const container = document.createElement("div");
    container.innerHTML = markup(content);
    document.body.replaceChildren(container);
    const panel = container.firstElementChild as Panel;
    panel.addEventListener("search", () => filter(panel));
    await update(panel);
    panel.show();
    await vi.waitFor(() => expect(panel.shadowRoot?.activeElement).toBe(panel.searchInput));
    return panel;
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("shows only while no option is visible", async () => {
    const panel = await renderPanel(options + message);
    expect(isShown(panel)).toBe(false);
    expect(panel.matches(":state(empty)")).toBe(false);

    await userEvent.keyboard("x");
    await update(panel);
    expect(isShown(panel)).toBe(true);
    expect(panel.matches(":state(empty)")).toBe(true);

    await userEvent.keyboard("{Backspace}");
    await update(panel);
    expect(isShown(panel)).toBe(false);
    expect(panel.matches(":state(empty)")).toBe(false);
  });

  it("follows options being removed and added", async () => {
    const panel = await renderPanel(options + message);

    panel.options.forEach((option) => option.remove());
    await update(panel);
    expect(isShown(panel)).toBe(true);

    panel.insertAdjacentHTML("beforeend", "<use-option>Cherry</use-option>");
    await update(panel);
    expect(isShown(panel)).toBe(false);
  });

  it("counts a disabled option as visible, but not one in a hidden group", async () => {
    const panel = await renderPanel(
      `<div role="group"><use-option disabled>Apple</use-option></div>${message}`,
    );
    expect(isShown(panel)).toBe(false);

    (panel.querySelector('[role="group"]') as HTMLElement).hidden = true;
    await update(panel);
    expect(isShown(panel)).toBe(true);
  });

  it("isn't empty because the panel itself is hidden", async () => {
    const panel = await renderPanel(options + message);

    panel.hidden = true;
    panel.requestUpdate();
    await update(panel);
    expect(panel.matches(":state(empty)")).toBe(false);
  });

  it("takes no room without a message", async () => {
    const panel = await renderPanel("");

    expect(panel.matches(":state(empty)")).toBe(true);
    expect(isShown(panel)).toBe(false);
    expect(panel.searchInput?.hasAttribute("aria-describedby")).toBe(false);
  });

  it("stays outside the listbox and describes the search box while it shows", async () => {
    const panel = await renderPanel(message);
    const search = panel.searchInput as HTMLInputElement;

    expect(emptyPart(panel).closest('[role="listbox"]')).toBeNull();
    expect((await accessibilityInfo(search)).description).toContain("No fruit matches.");

    panel.insertAdjacentHTML("beforeend", options);
    await update(panel);
    expect((await accessibilityInfo(search)).description ?? "").toBe("");
  });

  it("is announced after a search in place of the results string", async () => {
    const panel = await renderPanel(options + message);

    await userEvent.keyboard("x");
    await vi.waitFor(() => expect(announcedText()).toBe("No fruit matches. Add a fruit"), {
      timeout: 2000,
    });

    await userEvent.keyboard("{Backspace}");
    await vi.waitFor(() => expect(announcedText()).toBe("2 results"), { timeout: 2000 });
    expect(panel.query).toBe("");
  });

  it("isn't announced when the results string is empty", async () => {
    const panel = await renderPanel(options + message);
    panel.strings = { results: "" };

    await userEvent.keyboard("x");
    await update(panel);
    expect(isShown(panel)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(announcedText()).toBe("");
  });

  it("lets Tab reach its controls, and returns focus when options come back", async () => {
    const panel = await renderPanel(message);
    const add = panel.querySelector('[slot="empty"] button') as HTMLButtonElement;
    add.addEventListener("click", () => panel.insertAdjacentHTML("beforeend", options));

    await userEvent.tab();
    expect(document.activeElement).toBe(add);
    await userEvent.tab();
    expect(panel.shadowRoot?.activeElement).toBe(panel.searchInput);

    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await update(panel);
    expect(isShown(panel)).toBe(false);
    expect(panel.shadowRoot?.activeElement).toBe(panel.searchInput);
  });

  it("isn't taken for an option or the trigger", async () => {
    const panel = await renderPanel(
      `${options}<div slot="empty"><use-option>Not in the list</use-option></div>`,
    );

    expect(panel.options.map((option: UseOption) => option.value)).toEqual(["apple", "banana"]);
    expect(panel.trigger?.textContent).toBe("Fruit");
  });

  it("keeps working when a morph or re-render replaces it", async () => {
    const panel = await renderPanel(message);
    const original = panel.querySelector('[slot="empty"]') as HTMLElement;
    expect(original.getAttributeNames()).toEqual(["slot"]);

    morph(panel, markup(message), idiomorphCallbacks);
    await update(panel);
    expect(isShown(panel)).toBe(true);

    const replacement = replaceWithClone(
      panel.querySelector('[slot="empty"]') as HTMLElement,
      '<p slot="empty">Nothing here</p>',
    );
    await update(panel);
    expect(isShown(panel)).toBe(true);
    expect(replacement.checkVisibility()).toBe(true);

    replacement.remove();
    await update(panel);
    expect(isShown(panel)).toBe(false);
  });
});
