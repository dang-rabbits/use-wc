import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import "./use-widget";
import { UseWidget } from "./use-widget";
import { morph, removeAttributes, settle } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";

const markup = `<use-widget>
  <button type="button" id="widget-first">first</button>
  <button type="button" id="widget-second">second</button>
</use-widget>`;

async function renderWidget() {
  const container = document.createElement("div");
  container.innerHTML = `<button type="button" id="widget-before">before</button>${markup}<button type="button" id="widget-after">after</button>`;
  document.body.append(container);
  const widget = container.querySelector("use-widget") as UseWidget;
  await widget.updateComplete;
  const [before, first, second, after] = [
    "widget-before",
    "widget-first",
    "widget-second",
    "widget-after",
  ].map((id) => document.getElementById(id) as HTMLButtonElement);
  return { container, widget, before, first, second, after };
}

describe("use-widget", () => {
  it("is one tab stop until Enter activates its controls", async () => {
    const { container, widget, before, first, second, after } = await renderWidget();

    before.focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(widget);
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(first);
    expect(widget.hasAttribute("active")).toBe(true);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(second);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(widget);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(after);
    container.remove();
  });

  describe("morphing", () => {
    it("stays one tab stop when a morph strips the tabindex it wrote", async () => {
      const { container, widget, before, after } = await renderWidget();

      morph(widget, markup);
      await settle();

      before.focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(widget);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(after);
      container.remove();
    });

    it("takes focus back from a control that lost its tabindex", async () => {
      const { container, widget, before, first, second, after } = await renderWidget();

      removeAttributes([widget, first, second], ["tabindex"]);
      await settle();

      before.focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(widget);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(after);
      container.remove();
    });

    it("renders its slot in a shadow root and keeps its tab stop through a morph with the use-wc/morph hook", async () => {
      const { container, widget, first, second } = await renderWidget();

      expect(widget.querySelector("slot")).toBeNull();
      expect(widget.shadowRoot?.querySelector("slot")).not.toBeNull();

      morph(widget, markup, idiomorphCallbacks);
      await settle();
      widget.requestUpdate();
      await widget.updateComplete;

      widget.focus();
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(first);
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(second);
      await userEvent.keyboard("{Escape}");
      expect(document.activeElement).toBe(widget);
      expect(first.assignedSlot).toBe(widget.shadowRoot?.querySelector("slot"));
      container.remove();
    });

    it("keeps its active state and returns focus to itself through a morph with the use-wc/morph hook", async () => {
      const { container, widget, first, second } = await renderWidget();

      widget.focus();
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(first);

      morph(widget, markup, idiomorphCallbacks);
      await settle();

      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(second);
      expect(widget.hasAttribute("active")).toBe(true);
      await userEvent.keyboard("{Escape}");
      expect(document.activeElement).toBe(widget);
      container.remove();
    });
  });
});
