import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-select-panel-input/use-select-panel-input";
import "../../elements/use-option/use-option";
import { UseSelectPanelInput } from "../../elements/use-select-panel-input/use-select-panel-input";

function trigger(id: string) {
  const selectPanel = document.getElementById(id) as UseSelectPanelInput;
  return selectPanel.shadowRoot!.querySelector<HTMLButtonElement>('[part="trigger"]')!;
}

function triggerLook(id: string) {
  const style = getComputedStyle(trigger(id));
  return {
    backgroundColor: style.backgroundColor,
    borderColor: style.borderColor,
    borderRadius: style.borderRadius,
    paddingInlineStart: style.paddingInlineStart,
  };
}

async function renderSelectPanels() {
  render(html`
    <use-select-panel-input id="themed" aria-label="Themed">
      <use-option value="1">One</use-option>
    </use-select-panel-input>
    <use-theme-escape>
      <use-select-panel-input id="escaped" aria-label="Escaped">
        <use-option value="1">One</use-option>
      </use-select-panel-input>
      <button id="native" type="button">Native</button>
    </use-theme-escape>
  `);
  await (document.getElementById("themed") as UseSelectPanelInput).updateComplete;
  await (document.getElementById("escaped") as UseSelectPanelInput).updateComplete;
}

describe("select panel", () => {
  it("styles the trigger like an input", async () => {
    await renderSelectPanels();

    expect(triggerLook("themed")).not.toEqual(triggerLook("escaped"));
    expect(triggerLook("themed").borderRadius).not.toBe("0px");
  });

  it("leaves the trigger unthemed inside use-theme-escape, hovered or not", async () => {
    await renderSelectPanels();
    const nativeButton = document.getElementById("native") as HTMLButtonElement;
    const nativeBackground = getComputedStyle(nativeButton).backgroundColor;

    expect(triggerLook("escaped").backgroundColor).toBe(nativeBackground);

    const restingLook = triggerLook("escaped");
    await userEvent.hover(trigger("escaped"));

    expect(trigger("escaped").matches(":hover")).toBe(true);
    expect(triggerLook("escaped").borderRadius).toBe(restingLook.borderRadius);
    expect(triggerLook("escaped").paddingInlineStart).toBe(restingLook.paddingInlineStart);
  });

  it("keeps the themed trigger's look while hovered", async () => {
    await renderSelectPanels();
    const restingLook = triggerLook("themed");

    await userEvent.hover(trigger("themed"));

    expect(trigger("themed").matches(":hover")).toBe(true);
    expect(triggerLook("themed").backgroundColor).toBe(restingLook.backgroundColor);
    expect(triggerLook("themed").borderRadius).toBe(restingLook.borderRadius);
    expect(triggerLook("themed").paddingInlineStart).toBe(restingLook.paddingInlineStart);
  });
});
