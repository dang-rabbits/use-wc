import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import type { TemplateResult } from "lit";

import "./use-tabs";
import type { UseTabChangeEvent, UseTabs } from "./use-tabs";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, removeAttributes, replaceWithClone, settle } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";

const children = html`
  <button type="button" aria-controls="overview">Overview</button>
  <button type="button" aria-controls="activity">Activity</button>
  <button type="button" aria-controls="settings">Settings</button>
  <section id="overview"><p>Overview content</p></section>
  <section id="activity"><a href="#activity-link">Activity link</a></section>
  <section id="settings"><p>Settings content</p></section>
`;

async function renderTabs(
  template: TemplateResult = html`<use-tabs aria-label="Project">${children}</use-tabs>`,
) {
  render(template);
  const element = document.querySelector("use-tabs") as UseTabs;
  await element.updateComplete;
  return element;
}

function tab(id: string) {
  return document.querySelector(`[aria-controls="${id}"]`) as HTMLButtonElement;
}

function panel(id: string) {
  return document.getElementById(id) as HTMLElement;
}

function visiblePanels() {
  return Array.from(document.querySelectorAll("section"))
    .filter((section) => section.checkVisibility())
    .map((section) => section.id);
}

function selectedTabs() {
  return Array.from(document.querySelectorAll('[aria-selected="true"]')).map((button) =>
    button.getAttribute("aria-controls"),
  );
}

async function press(element: UseTabs, keys: string) {
  await userEvent.keyboard(keys);
  await element.updateComplete;
}

describe("use-tabs", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  describe("selection", () => {
    it("selects the first enabled tab and shows only its panel", async () => {
      const element = await renderTabs();

      expect(element.selected).toBe("overview");
      expect(selectedTabs()).toEqual(["overview"]);
      expect(visiblePanels()).toEqual(["overview"]);
      expect(warn).not.toHaveBeenCalled();
    });

    it("starts with the tab named by the selected attribute", async () => {
      const element = await renderTabs(
        html`<use-tabs aria-label="Project" selected="activity">${children}</use-tabs>`,
      );

      expect(element.selected).toBe("activity");
      expect(visiblePanels()).toEqual(["activity"]);
    });

    it("selects the clicked tab without writing the selected attribute", async () => {
      const element = await renderTabs(
        html`<use-tabs aria-label="Project" selected="activity">${children}</use-tabs>`,
      );

      await userEvent.click(tab("settings"));
      await element.updateComplete;

      expect(element.selected).toBe("settings");
      expect(element.getAttribute("selected")).toBe("activity");
      expect(selectedTabs()).toEqual(["settings"]);
      expect(visiblePanels()).toEqual(["settings"]);
    });

    it("can be set from script without firing an event", async () => {
      const element = await renderTabs();
      const listener = vi.fn();
      element.addEventListener("use-tab-change", listener);

      element.selected = "settings";
      expect(element.selected).toBe("settings");
      await element.updateComplete;

      expect(visiblePanels()).toEqual(["settings"]);
      expect(listener).not.toHaveBeenCalled();
    });

    it("falls back to the first enabled tab when nothing enabled matches", async () => {
      const element = await renderTabs(html`
        <use-tabs aria-label="Project" selected="two">
          <button type="button" aria-controls="one" disabled>One</button>
          <button type="button" aria-controls="two" aria-disabled="true">Two</button>
          <button type="button" aria-controls="three">Three</button>
          <section id="one">One</section>
          <section id="two">Two</section>
          <section id="three">Three</section>
        </use-tabs>
      `);

      expect(element.selected).toBe("three");
      expect(visiblePanels()).toEqual(["three"]);
    });

    it("doesn't submit a form", async () => {
      const element = await renderTabs(html`
        <form>
          <use-tabs aria-label="Project">
            <button aria-controls="one">One</button>
            <button aria-controls="two">Two</button>
            <section id="one">One</section>
            <section id="two">Two</section>
          </use-tabs>
        </form>
      `);
      const submit = vi.fn((event: Event) => event.preventDefault());
      element.closest("form")!.addEventListener("submit", submit);

      await userEvent.click(tab("two"));
      await element.updateComplete;

      expect(submit).not.toHaveBeenCalled();
      expect(element.selected).toBe("two");
    });

    it("scrolls a selected tab into view inside the tab list", async () => {
      const names = Array.from({ length: 20 }, (_, index) => `tab-${index}`);
      const element = await renderTabs(html`
        <use-tabs aria-label="Many" selected="tab-19" style="inline-size: 200px">
          ${names.map((name) => html`<button type="button" aria-controls=${name}>${name}</button>`)}
          ${names.map((name) => html`<section id=${name}>${name}</section>`)}
        </use-tabs>
      `);
      const list = element.shadowRoot!.querySelector('[part="tablist"]')!;

      expect(list.scrollLeft).toBeGreaterThan(0);
      expect(tab("tab-19").getBoundingClientRect().right).toBeLessThanOrEqual(
        list.getBoundingClientRect().right + 1,
      );
    });
  });

  describe("use-tab-change", () => {
    it("fires before the change with the panel's id", async () => {
      const element = await renderTabs();
      const seen: Array<{ next: string; current: string | null }> = [];
      element.addEventListener("use-tab-change", (event) => {
        seen.push({ next: (event as UseTabChangeEvent).selected, current: element.selected });
      });

      await userEvent.click(tab("activity"));
      await userEvent.click(tab("activity"));

      expect(seen).toEqual([{ next: "activity", current: "overview" }]);
    });

    it("keeps the current tab when canceled", async () => {
      const element = await renderTabs();
      element.addEventListener("use-tab-change", (event) => event.preventDefault());

      await userEvent.click(tab("activity"));
      await element.updateComplete;

      expect(element.selected).toBe("overview");
      expect(visiblePanels()).toEqual(["overview"]);
    });
  });

  describe("keyboard", () => {
    it("moves and selects with the arrow keys, wrapping, and with Home and End", async () => {
      const element = await renderTabs();
      tab("overview").focus();

      await press(element, "{ArrowRight}");
      expect(document.activeElement).toBe(tab("activity"));
      expect(element.selected).toBe("activity");

      await press(element, "{End}");
      expect(element.selected).toBe("settings");
      await press(element, "{ArrowRight}");
      expect(element.selected).toBe("overview");
      await press(element, "{ArrowLeft}");
      expect(element.selected).toBe("settings");
      await press(element, "{Home}");
      expect(element.selected).toBe("overview");
      await press(element, "{ArrowDown}");
      expect(element.selected).toBe("overview");
    });

    it("follows the text direction", async () => {
      const element = await renderTabs(
        html`<use-tabs dir="rtl" aria-label="Project">${children}</use-tabs>`,
      );
      tab("overview").focus();

      await press(element, "{ArrowLeft}");
      expect(element.selected).toBe("activity");
      await press(element, "{ArrowRight}");
      expect(element.selected).toBe("overview");
    });

    it("uses the up and down arrow keys when vertical", async () => {
      const element = await renderTabs(
        html`<use-tabs orientation="vertical" aria-label="Project">${children}</use-tabs>`,
      );
      tab("overview").focus();

      await press(element, "{ArrowRight}");
      expect(element.selected).toBe("overview");
      await press(element, "{ArrowDown}");
      expect(element.selected).toBe("activity");
      await press(element, "{ArrowUp}");
      expect(element.selected).toBe("overview");
    });

    it("skips disabled tabs", async () => {
      const element = await renderTabs();
      tab("activity").disabled = true;
      await settle();
      tab("overview").focus();

      await press(element, "{ArrowRight}");
      expect(element.selected).toBe("settings");
    });

    it("leaves keys with modifiers alone", async () => {
      const element = await renderTabs();
      tab("overview").focus();

      await press(element, "{Shift>}{ArrowRight}{/Shift}");
      expect(element.selected).toBe("overview");
    });

    it("only moves focus with manual activation until Enter or Space", async () => {
      const element = await renderTabs(
        html`<use-tabs activation="manual" aria-label="Project">${children}</use-tabs>`,
      );
      tab("overview").focus();

      await press(element, "{ArrowRight}");
      expect(document.activeElement).toBe(tab("activity"));
      expect(element.selected).toBe("overview");
      expect(tab("activity").tabIndex).toBe(0);
      expect(tab("overview").tabIndex).toBe(-1);

      await press(element, "{Enter}");
      expect(element.selected).toBe("activity");

      await press(element, "{ArrowRight}");
      await press(element, " ");
      expect(element.selected).toBe("settings");
    });

    it("returns to the selected tab after focus leaves", async () => {
      await renderTabs(
        html`<use-tabs activation="manual" aria-label="Project">${children}</use-tabs>`,
      );
      tab("overview").focus();
      await userEvent.keyboard("{ArrowRight}");
      tab("activity").blur();

      expect(tab("overview").tabIndex).toBe(0);
      expect(tab("activity").tabIndex).toBe(-1);
    });

    it("tabs from the selected tab to its panel, or to the first control inside it", async () => {
      const element = await renderTabs();
      tab("overview").focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(panel("overview"));

      element.selected = "activity";
      await element.updateComplete;
      tab("activity").focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(panel("activity").querySelector("a"));
      expect(panel("overview").hasAttribute("tabindex")).toBe(false);
    });
  });

  it("keeps nested tabs separate", async () => {
    const outer = await renderTabs(html`
      <use-tabs aria-label="Outer">
        <button type="button" aria-controls="one">One</button>
        <button type="button" aria-controls="two">Two</button>
        <section id="one">
          <use-tabs aria-label="Inner">
            <button type="button" aria-controls="inner-one">Inner one</button>
            <button type="button" aria-controls="inner-two">Inner two</button>
            <section id="inner-one">Inner one</section>
            <section id="inner-two">Inner two</section>
          </use-tabs>
        </section>
        <section id="two">Two</section>
      </use-tabs>
    `);
    const inner = outer.querySelector("use-tabs") as UseTabs;
    await inner.updateComplete;
    const listener = vi.fn();
    outer.addEventListener("use-tab-change", listener);

    tab("inner-one").focus();
    await press(inner, "{ArrowRight}");

    expect(inner.selected).toBe("inner-two");
    expect(outer.selected).toBe("one");
    expect(listener).not.toHaveBeenCalled();
  });

  describe("accessibility", () => {
    it("exposes a named tab list, tabs and panel", async () => {
      const element = await renderTabs();
      const list = element.shadowRoot!.querySelector('[role="tablist"]')!;

      expect(await accessibilityInfo(list)).toMatchObject({ role: "tablist", name: "Project" });
      expect(await accessibilityInfo(tab("overview"))).toMatchObject({
        role: "tab",
        name: "Overview",
        properties: { selected: true },
      });
      expect(await accessibilityInfo(tab("activity"))).toMatchObject({
        role: "tab",
        properties: { selected: false },
      });
      expect(await accessibilityInfo(panel("overview"))).toMatchObject({
        role: "tabpanel",
        name: "Overview",
      });
    });

    it("takes its name from aria-labelledby", async () => {
      const element = await renderTabs(html`
        <h2 id="heading">Account</h2>
        <use-tabs aria-labelledby="heading" orientation="vertical">${children}</use-tabs>
      `);
      const list = element.shadowRoot!.querySelector('[role="tablist"]')!;

      expect(await accessibilityInfo(list)).toMatchObject({ name: "Account" });
      expect(list.getAttribute("aria-orientation")).toBe("vertical");
    });
  });

  it("warns about a tab without a panel and a child without a tab", async () => {
    await renderTabs(html`
      <use-tabs aria-label="Project">
        <button type="button" aria-controls="missing">Missing</button>
        <section id="stray">Stray</section>
      </use-tabs>
    `);

    expect(warn).toHaveBeenCalledTimes(2);
    expect(visiblePanels()).toEqual([]);
  });

  describe("light DOM changes", () => {
    const markup = `<use-tabs aria-label="Project" selected="overview">
      <button type="button" aria-controls="overview">Overview</button>
      <button type="button" aria-controls="activity">Activity</button>
      <section id="overview"><p>Overview</p></section>
      <section id="activity"><p>Activity</p></section>
    </use-tabs>`;

    async function renderMarkup() {
      const container = document.createElement("div");
      container.innerHTML = markup;
      document.body.append(container);
      const element = container.firstElementChild as UseTabs;
      await element.updateComplete;
      return { container, element };
    }

    it("keeps the user's tab and its attributes through a morph with a hook", async () => {
      const { container, element } = await renderMarkup();
      element.selected = "activity";
      await element.updateComplete;

      morph(element, markup, idiomorphCallbacks);
      await settle();

      expect(element.selected).toBe("activity");
      expect(tab("activity").getAttribute("role")).toBe("tab");
      expect(tab("activity").getAttribute("aria-selected")).toBe("true");
      expect(panel("activity").getAttribute("role")).toBe("tabpanel");
      expect(visiblePanels()).toEqual(["activity"]);
      container.remove();
    });

    it("recovers from a morph without a hook the next time it's used", async () => {
      const { container, element } = await renderMarkup();
      morph(element, markup);
      await settle();
      expect(visiblePanels()).toEqual(["overview"]);

      await userEvent.click(tab("activity"));
      await element.updateComplete;

      expect(tab("overview").getAttribute("role")).toBe("tab");
      expect(tab("activity").getAttribute("aria-selected")).toBe("true");
      expect(panel("activity").getAttribute("role")).toBe("tabpanel");
      expect(visiblePanels()).toEqual(["activity"]);
      container.remove();
    });

    it("follows the server when it changes the selected attribute", async () => {
      const { container, element } = await renderMarkup();
      morph(element, markup.replace('selected="overview"', 'selected="activity"'));
      await settle();

      expect(visiblePanels()).toEqual(["activity"]);
      container.remove();
    });

    it("puts back stripped attributes on the next selection", async () => {
      const { container, element } = await renderMarkup();
      removeAttributes(element.children, ["role", "aria-selected", "aria-labelledby", "tabindex"]);
      element.selected = "activity";
      await element.updateComplete;

      expect(tab("overview").getAttribute("role")).toBe("tab");
      expect(selectedTabs()).toEqual(["activity"]);
      expect(await accessibilityInfo(panel("activity"))).toMatchObject({
        role: "tabpanel",
        name: "Activity",
      });
      container.remove();
    });

    it("puts back stripped attributes when a tab gets focus", async () => {
      const { container, element } = await renderMarkup();
      removeAttributes(element.children, ["role", "aria-selected", "tabindex"]);
      tab("overview").focus();
      await element.updateComplete;

      expect(tab("overview").getAttribute("role")).toBe("tab");
      expect(selectedTabs()).toEqual(["overview"]);
      container.remove();
    });

    it("adopts replaced tabs and panels", async () => {
      const { container } = await renderMarkup();
      replaceWithClone(
        tab("overview"),
        '<button type="button" aria-controls="overview">Overview</button>',
      );
      replaceWithClone(panel("overview"), '<section id="overview">New content</section>');
      await settle();

      expect(selectedTabs()).toEqual(["overview"]);
      expect(panel("overview").checkVisibility()).toBe(true);
      expect(panel("overview").getAttribute("role")).toBe("tabpanel");
      container.remove();
    });

    it("keeps the selection when tabs are added before it, and falls back when it's removed", async () => {
      const element = await renderTabs();
      element.insertAdjacentHTML(
        "afterbegin",
        '<button type="button" aria-controls="new">New</button><section id="new">New</section>',
      );
      await settle();
      expect(element.selected).toBe("overview");

      tab("overview").remove();
      panel("overview").remove();
      await settle();
      expect(element.selected).toBe("new");
      expect(visiblePanels()).toEqual(["new"]);
    });

    it("gives the author's nodes back when disconnected and works again when reconnected", async () => {
      const { container, element } = await renderMarkup();
      const button = tab("overview");
      element.remove();

      expect(button.getAttributeNames().sort()).toEqual(["aria-controls", "type"]);

      container.append(element);
      await element.updateComplete;
      expect(button.getAttribute("role")).toBe("tab");
      expect(visiblePanels()).toEqual(["overview"]);
      container.remove();
    });
  });
});
