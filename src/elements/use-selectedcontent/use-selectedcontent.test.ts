import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-selectedcontent";
import "../use-select-panel-input/use-select-panel-input";
import { UseSelectPanelInput } from "../use-select-panel-input/use-select-panel-input";

describe("use-selectedcontent", () => {
  it("assigns itself to the selectedcontent slot inside a use-select-panel-input", async () => {
    render(html`
      <use-select-panel-input placeholder="Choose">
        <use-selectedcontent></use-selectedcontent>
      </use-select-panel-input>
    `);
    const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
    await selectPanel.updateComplete;

    const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

    expect(selectedContent.slot).toBe("selectedcontent");
    expect(selectedContent.assignedSlot?.name).toBe("selectedcontent");
  });

  it("keeps a slot the page set", () => {
    render(html`
      <use-select-panel-input>
        <use-selectedcontent slot="other"></use-selectedcontent>
      </use-select-panel-input>
    `);

    expect(document.querySelector("use-selectedcontent")?.slot).toBe("other");
  });

  it("shows the value inside a custom trigger", async () => {
    render(html`
      <use-select-panel-input placeholder="Choose">
        <button type="button"><use-selectedcontent></use-selectedcontent></button>
      </use-select-panel-input>
    `);
    const selectPanel = document.querySelector("use-select-panel-input") as UseSelectPanelInput;
    await selectPanel.updateComplete;

    const selectedContent = selectPanel.querySelector("use-selectedcontent") as HTMLElement;

    expect(selectedContent.assignedSlot).toBeNull();
    expect(selectedContent.textContent).toBe("Choose");
  });

  it("stays unslotted with for", () => {
    render(html`
      <use-select-panel-input>
        <use-selectedcontent for="elsewhere"></use-selectedcontent>
      </use-select-panel-input>
    `);

    expect(document.querySelector("use-selectedcontent")?.hasAttribute("slot")).toBe(false);
  });

  it("renders no shadow root", () => {
    render(html`<use-selectedcontent><b>Ada</b></use-selectedcontent>`);

    const selectedContent = document.querySelector("use-selectedcontent") as HTMLElement;

    expect(selectedContent.shadowRoot).toBeNull();
    expect(selectedContent.innerHTML).toBe("<b>Ada</b>");
  });
});
