import { expect, describe, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-select-panel-input/use-select-panel-input";
import "../../elements/use-option/use-option";
import "../../elements/use-search-panel/use-search-panel";
import "../../elements/use-control-set/use-control-set";
import "../../elements/use-caret/use-caret";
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

describe("select panel corners", () => {
  function part(id: string, name: string) {
    return document.getElementById(id)!.shadowRoot!.querySelector<HTMLElement>(`[part="${name}"]`)!;
  }

  function roundSides(element: HTMLElement) {
    const style = getComputedStyle(element);
    return {
      start: style.borderStartStartRadius !== "0px" && style.borderEndStartRadius !== "0px",
      end: style.borderStartEndRadius !== "0px" && style.borderEndEndRadius !== "0px",
    };
  }

  const both = { start: true, end: true };
  const startOnly = { start: true, end: false };
  const endOnly = { start: false, end: true };
  const neither = { start: false, end: false };

  function selectPanel(id: string, selected = true) {
    return html`<use-select-panel-input id=${id} aria-label="Fruit" clearable>
      <use-option value="1" ?selected=${selected}>One</use-option>
    </use-select-panel-input>`;
  }

  async function settled() {
    await Promise.all(
      Array.from(
        document.querySelectorAll<UseSelectPanelInput>("use-select-panel-input, use-search-panel"),
        (element) => element.updateComplete,
      ),
    );
  }

  it("joins the trigger and the clear button only while the clear button shows", async () => {
    render(html`${selectPanel("picked")} ${selectPanel("empty", false)}`);
    await settled();

    expect(roundSides(part("picked", "trigger"))).toEqual(startOnly);
    expect(roundSides(part("picked", "clear"))).toEqual(endOnly);
    expect(roundSides(part("empty", "trigger"))).toEqual(both);

    const triggerBox = part("picked", "trigger").getBoundingClientRect();
    const clearBox = part("picked", "clear").getBoundingClientRect();
    expect(clearBox.height).toBe(triggerBox.height);
    expect(clearBox.left).toBe(triggerBox.right);
  });

  it("draws no line between the trigger and the clear button, and hovers them as one", async () => {
    render(html`${selectPanel("field")}`);
    await settled();
    const trigger = part("field", "trigger");
    const clear = part("field", "clear");

    expect(getComputedStyle(trigger).borderInlineEndWidth).toBe("0px");
    expect(getComputedStyle(clear).borderInlineStartWidth).toBe("0px");

    const restingColor = getComputedStyle(clear).borderTopColor;
    await userEvent.hover(trigger);

    expect(getComputedStyle(clear).borderTopColor).not.toBe(restingColor);
    expect(getComputedStyle(clear).borderTopColor).toBe(getComputedStyle(trigger).borderTopColor);
  });

  it("gives the whole field the hover border while the panel is open", async () => {
    render(html`${selectPanel("opened")}`);
    await settled();
    const trigger = part("opened", "trigger");
    const clear = part("opened", "clear");
    const restingColor = getComputedStyle(clear).borderTopColor;

    (document.getElementById("opened") as UseSelectPanelInput).show();
    await vi.waitFor(() =>
      expect(document.getElementById("opened")!.matches(":state(open)")).toBe(true),
    );
    await userEvent.hover(part("opened", "search"));

    expect(getComputedStyle(clear).borderTopColor).not.toBe(restingColor);
    expect(getComputedStyle(trigger).borderTopColor).toBe(getComputedStyle(clear).borderTopColor);
  });

  it("insets a rounded background behind the hovered clear button", async () => {
    render(html`${selectPanel("chip")}`);
    await settled();
    const clear = part("chip", "clear");
    const restingBackground = getComputedStyle(clear, "::before").backgroundColor;

    await userEvent.hover(clear);

    const style = getComputedStyle(clear, "::before");
    expect(style.backgroundColor).not.toBe(restingBackground);
    expect(style.borderTopLeftRadius).not.toBe("0px");
    expect(parseFloat(style.top)).toBeGreaterThan(0);
    expect(parseFloat(style.right)).toBeGreaterThan(0);
    expect(parseFloat(style.width)).toBeCloseTo(parseFloat(style.height), 0);
  });

  it("keeps the invalid border while hovered", async () => {
    render(html`${selectPanel("invalid")}`);
    await settled();
    document.getElementById("invalid")!.setAttribute("aria-invalid", "true");
    const invalidColor = getComputedStyle(part("invalid", "clear")).borderTopColor;

    await userEvent.hover(part("invalid", "trigger"));

    expect(getComputedStyle(part("invalid", "clear")).borderTopColor).toBe(invalidColor);
    expect(getComputedStyle(part("invalid", "trigger")).borderTopColor).toBe(invalidColor);
  });

  it("keeps a line between a custom trigger and the clear button", async () => {
    render(html`
      <use-select-panel-input id="custom-field" clearable>
        <button type="button" id="custom-trigger">Fruit</button>
        <use-option value="1" selected>One</use-option>
      </use-select-panel-input>
    `);
    await settled();

    expect(getComputedStyle(part("custom-field", "clear")).borderInlineStartWidth).toBe("1px");
    expect(roundSides(document.getElementById("custom-trigger")!)).toEqual(startOnly);
  });

  it("rounds only the outer corners of a control set", async () => {
    render(html`
      <use-control-set>
        ${selectPanel("first")}
        <button type="button">A</button>
        ${selectPanel("middle")}
        <button type="button">B</button>
        ${selectPanel("last")}
      </use-control-set>
      <use-control-set>${selectPanel("lone", false)}</use-control-set>
      <use-control-set>
        <button type="button">A</button>
        ${selectPanel("last-empty", false)}
      </use-control-set>
    `);
    await settled();

    expect(roundSides(part("first", "trigger"))).toEqual(startOnly);
    expect(roundSides(part("first", "clear"))).toEqual(neither);
    expect(roundSides(part("middle", "trigger"))).toEqual(neither);
    expect(roundSides(part("middle", "clear"))).toEqual(neither);
    expect(roundSides(part("last", "trigger"))).toEqual(neither);
    expect(roundSides(part("last", "clear"))).toEqual(endOnly);
    expect(roundSides(part("lone", "trigger"))).toEqual(both);
    expect(roundSides(part("last-empty", "trigger"))).toEqual(endOnly);
  });

  it("matches its neighbors' height in a control set", async () => {
    render(html`
      <use-control-set>
        <button type="button" id="neighbor" style="block-size: 60px">A</button>
        ${selectPanel("tall")}
        <use-search-panel id="search" aria-label="Actions"></use-search-panel>
      </use-control-set>
    `);
    await settled();

    expect(part("tall", "trigger").getBoundingClientRect().height).toBe(60);
    expect(part("tall", "clear").getBoundingClientRect().height).toBe(60);
    expect(part("search", "trigger").getBoundingClientRect().height).toBe(60);
  });

  it("squares a custom trigger and a search panel's trigger in a control set", async () => {
    render(html`
      <use-control-set>
        <button type="button">A</button>
        <use-select-panel-input>
          <button type="button" id="custom" aria-label="Pick"><use-caret></use-caret></button>
        </use-select-panel-input>
      </use-control-set>
      <use-control-set>
        <use-search-panel id="search" aria-label="Actions"></use-search-panel>
        <button type="button">B</button>
      </use-control-set>
    `);
    await settled();

    expect(roundSides(document.getElementById("custom")!)).toEqual(endOnly);
    expect(roundSides(part("search", "trigger"))).toEqual(startOnly);
  });

  it("leaves the parts unthemed inside use-theme-escape", async () => {
    render(html`
      <use-theme-escape>
        <use-control-set style="--usewc-effect-control-set-border-radius-sequential: 7px">
          <button type="button">A</button>
          ${selectPanel("escaped")}
          <button type="button">B</button>
        </use-control-set>
        <button type="button" id="native">Native</button>
      </use-theme-escape>
    `);
    await settled();
    const look = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      return [
        style.borderStartStartRadius,
        style.borderEndEndRadius,
        style.marginInlineStart,
        style.backgroundColor,
      ];
    };
    const nativeLook = look(document.getElementById("native")!);

    expect(look(part("escaped", "trigger"))).toEqual(nativeLook);
    expect(look(part("escaped", "clear"))).toEqual(nativeLook);

    await userEvent.hover(part("escaped", "clear"));

    expect(look(part("escaped", "clear"))).toEqual(nativeLook);
    expect(getComputedStyle(part("escaped", "clear")).zIndex).toBe("auto");
    expect(getComputedStyle(part("escaped", "clear"), "::before").content).toBe("none");
  });
});
