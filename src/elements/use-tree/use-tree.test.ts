import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import "./use-tree";
import "../use-treeitem/use-treeitem";
import { UseTree } from "./use-tree";
import { UseTreeitem } from "../use-treeitem/use-treeitem";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, settle } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";

const markup = `<use-tree multiple aria-label="Files">
  <use-treeitem value="docs" expanded>
    Docs
    <use-treeitem value="readme">Readme</use-treeitem>
  </use-treeitem>
  <use-treeitem value="src">Src</use-treeitem>
</use-tree>`;

async function renderTree() {
  const container = document.createElement("div");
  container.innerHTML = `<button type="button">before</button>${markup}<button type="button">after</button>`;
  document.body.append(container);
  const tree = container.querySelector("use-tree") as UseTree;
  await tree.updateComplete;
  const items = Array.from(tree.querySelectorAll<UseTreeitem>("use-treeitem"));
  await Promise.all(items.map((item) => item.updateComplete));
  const [before, after] = Array.from(
    container.querySelectorAll(":scope > button"),
  ) as HTMLButtonElement[];
  return { container, tree, items, before, after };
}

describe("use-tree", () => {
  it("is one tab stop that lands on the active item and moves with arrow keys", async () => {
    const { container, tree, items, before, after } = await renderTree();

    before.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(items[0]);
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items[1]);
    expect(tree.activeOption).toBe(items[1]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(after);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(items[1]);
    container.remove();
  });

  it("makes a clicked item the active tab stop", async () => {
    const { container, tree, items } = await renderTree();

    await userEvent.click(items[2]);

    expect(document.activeElement).toBe(items[2]);
    expect(tree.activeOption).toBe(items[2]);
    expect(items[2].selected).toBe(true);
    expect(items[0].hasAttribute("tabindex")).toBe(false);
    container.remove();
  });

  it("exposes the tree, its items and their states through ElementInternals", async () => {
    const { container, tree, items } = await renderTree();

    expect(await accessibilityInfo(tree)).toMatchObject({
      role: "tree",
      properties: { multiselectable: true },
    });
    expect(await accessibilityInfo(items[0])).toMatchObject({
      role: "treeitem",
      properties: { expanded: true, selected: false },
    });
    expect(tree.hasAttribute("role")).toBe(false);
    expect(items[0].hasAttribute("aria-expanded")).toBe(false);
    container.remove();
  });

  describe("morphing", () => {
    it("keeps roles, states and the nested slot through a morph with the use-wc/morph hook", async () => {
      const { container, tree, items } = await renderTree();

      morph(tree, markup, idiomorphCallbacks);
      await settle();

      expect(container.querySelector("use-tree")).toBe(tree);
      expect(await accessibilityInfo(tree)).toMatchObject({
        role: "tree",
        properties: { multiselectable: true },
      });
      expect(await accessibilityInfo(items[0])).toMatchObject({
        role: "treeitem",
        properties: { expanded: true },
      });
      expect(items[1].assignedSlot?.name).toBe("tree-items");
      container.remove();
    });

    it("still selects items from the keyboard after a morph", async () => {
      const { container, tree, items, before } = await renderTree();

      morph(tree, markup);
      await settle();

      before.focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(items[0]);
      await userEvent.keyboard("{ArrowDown}");
      expect(document.activeElement).toBe(items[1]);
      await userEvent.keyboard("{Enter}");

      expect(items[1].selected).toBe(true);
      expect(tree.value).toEqual(["readme"]);
      expect((await accessibilityInfo(items[1])).properties.selected).toBe(true);
      container.remove();
    });

    it("keeps showing the tree's custom indicators in every item after a morph", async () => {
      const indicatorMarkup = `<use-tree aria-label="Files">
        <span slot="collapsed-indicator">➡️</span>
        <span slot="selected-indicator">✅</span>
        <use-treeitem value="docs">
          Docs
          <use-treeitem value="readme">Readme</use-treeitem>
        </use-treeitem>
        <use-treeitem value="src" selected>Src</use-treeitem>
      </use-tree>`;
      const container = document.createElement("div");
      container.innerHTML = indicatorMarkup;
      document.body.append(container);
      const tree = container.querySelector("use-tree") as UseTree;
      await tree.updateComplete;
      const items = Array.from(tree.querySelectorAll<UseTreeitem>("use-treeitem"));
      await Promise.all(items.map((item) => item.updateComplete));

      morph(tree, indicatorMarkup);
      await settle();
      await Promise.all(items.map((item) => item.updateComplete));

      const indicatorText = (item: UseTreeitem, name: string) =>
        item.shadowRoot!.querySelector(`slot[name="${name}"]`)!.textContent!.trim();
      items.forEach((item) => {
        expect(item.querySelector('[slot$="-indicator"]')).toBeNull();
        expect(indicatorText(item, "collapsed-indicator")).toBe("➡️");
        expect(indicatorText(item, "selected-indicator")).toBe("✅");
        expect(indicatorText(item, "expanded-indicator")).toBe("-");
      });
      expect(
        getComputedStyle(items[2].shadowRoot!.querySelector('slot[name="selected-indicator"]')!)
          .display,
      ).not.toBe("none");
      container.remove();
    });

    it("keeps one tab stop and returns to the last item after a morph", async () => {
      const { container, tree, items, before, after } = await renderTree();

      items[0].focus();
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{ArrowDown}");
      expect(document.activeElement).toBe(items[2]);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(after);

      morph(tree, markup);
      await settle();

      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      expect(document.activeElement).toBe(items[2]);
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      expect(document.activeElement).toBe(before);
      container.remove();
    });
  });
});
