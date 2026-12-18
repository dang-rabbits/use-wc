import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import { userEvent } from "vite-plus/test/browser";
import "./index";
import type { UseGrid } from "./use-grid";
import type { UseGridCell } from "./use-gridcell";
import { morph, settle } from "../../utils/morph-test-helpers";

describe("use-gridcell", () => {
  describe("mode=action", () => {
    it("pulls its control out of the tab sequence before any focus event, not only after one", async () => {
      render(html`<use-gridcell mode="action"><a href="#x">link</a></use-gridcell>`);
      await Promise.resolve();
      const link = document.querySelector("a") as HTMLElement;
      expect(link.tabIndex).toBe(-1);
    });

    it("still forwards real focus to the control once the cell is focused", async () => {
      render(html`<use-gridcell mode="action"><a href="#x">link</a></use-gridcell>`);
      const cell = document.querySelector("use-gridcell") as HTMLElement;
      const link = document.querySelector("a") as HTMLElement;
      cell.focus();
      expect(document.activeElement).toBe(link);
    });
  });

  describe("morphing", () => {
    const markup = `<use-grid aria-label="Actions"><use-gridbody><use-gridrow><use-gridcell>Report</use-gridcell><use-gridcell mode="widget"><button type="button" id="cell-edit">Edit</button><button type="button" id="cell-remove">Remove</button></use-gridcell></use-gridrow></use-gridbody></use-grid>`;

    it("still edits in widget mode after a morph, with its slot in a shadow root", async () => {
      const container = document.createElement("div");
      container.innerHTML = `<button type="button" id="cell-before">before</button>${markup}`;
      document.body.append(container);
      const grid = container.querySelector("use-grid") as UseGrid;
      await grid.updateComplete;
      const [, cell] = Array.from(grid.querySelectorAll<UseGridCell>("use-gridcell"));
      await cell.updateComplete;
      const [edit, remove] = Array.from(cell.querySelectorAll("button"));

      expect(cell.querySelector("slot")).toBeNull();

      morph(grid, markup);
      await settle();
      cell.requestUpdate();
      await cell.updateComplete;

      (document.getElementById("cell-before") as HTMLButtonElement).focus();
      await userEvent.keyboard("{Tab}");
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(cell);
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(edit);
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(remove);
      await userEvent.keyboard("{Escape}");
      expect(document.activeElement).toBe(cell);
      expect(edit.assignedSlot).toBe(cell.shadowRoot?.querySelector("slot"));
      container.remove();
    });
  });
});
