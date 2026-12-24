import { expect, describe, it } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-switch-input";
import { UseSwitchInput } from "./use-switch-input";
import { morph, settle } from "../../utils/morph-test-helpers";
import { idiomorphCallbacks } from "../../morph/morph";

type AccessibilityNode = {
  role?: { value: string };
  name?: { value: string };
  properties?: Array<{ name: string; value: { value: unknown } }>;
};

async function accessibilityNode(selector: string) {
  const session = cdp();
  await session.send("DOM.getDocument", { depth: -1, pierce: true });
  const { searchId, resultCount } = await session.send("DOM.performSearch", { query: selector });
  const { nodeIds } = await session.send("DOM.getSearchResults", {
    searchId,
    fromIndex: 0,
    toIndex: resultCount,
  });
  await session.send("DOM.discardSearchResults", { searchId });
  const { nodes } = (await session.send("Accessibility.getPartialAXTree", {
    nodeId: nodeIds[0],
    fetchRelatives: false,
  })) as { nodes: Array<AccessibilityNode> };
  const [node] = nodes;
  const checked = node.properties?.find((property) => property.name === "checked")?.value.value;
  return { role: node.role?.value, name: node.name?.value, checked };
}

async function renderForm(
  switchTemplate = html`<label for="switch">Power</label
    ><use-switch-input id="switch" name="power"></use-switch-input>`,
) {
  render(html`
    <form>
      ${switchTemplate}
      <fieldset><legend>Group</legend></fieldset>
    </form>
  `);

  const form = document.querySelector("form") as HTMLFormElement;
  const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
  await switchInput.updateComplete;
  return { form, switchInput };
}

describe("use-switch-input", () => {
  it("is a switch named by its label[for]", async () => {
    await renderForm();

    expect(await accessibilityNode("use-switch-input")).toEqual({
      role: "switch",
      name: "Power",
      checked: "false",
    });
  });

  it("can be created from script", async () => {
    const switchInput = document.createElement("use-switch-input");
    switchInput.ariaLabel = "Scripted";
    document.body.append(switchInput);
    await switchInput.updateComplete;

    expect(switchInput.tabIndex).toBe(0);
    expect(switchInput.value).toBe("off");
    switchInput.remove();
  });

  it("fires a composed input and an uncomposed change", async () => {
    const { switchInput } = await renderForm();
    const composedByType: Record<string, boolean> = {};
    switchInput.addEventListener("input", (event) => (composedByType.input = event.composed));
    switchInput.addEventListener("change", (event) => (composedByType.change = event.composed));

    await userEvent.click(switchInput);

    expect(composedByType).toEqual({ input: true, change: false });
  });

  it("submits and reports uncheckedvalue when off and checkedvalue when on", async () => {
    const { form, switchInput } = await renderForm(
      html`<label for="switch">Power</label
        ><use-switch-input
          id="switch"
          name="power"
          checkedvalue="yes"
          uncheckedvalue="no"
        ></use-switch-input>`,
    );

    expect(new FormData(form).get("power")).toBe("no");

    await userEvent.click(switchInput);
    await switchInput.updateComplete;

    expect(switchInput.checked).toBe(true);
    expect(switchInput.value).toBe("yes");
    expect(new FormData(form).get("power")).toBe("yes");
    expect((await accessibilityNode("use-switch-input")).checked).toBe("true");
  });

  it("reports the current value on the change event's target, off included", async () => {
    const { switchInput } = await renderForm(
      html`<label for="switch">Power</label
        ><use-switch-input id="switch" name="power" checked></use-switch-input>`,
    );
    const values: Array<string> = [];
    switchInput.addEventListener("change", (event) =>
      values.push((event.target as UseSwitchInput).value),
    );

    await userEvent.click(switchInput);
    await userEvent.click(switchInput);

    expect(values).toEqual(["off", "on"]);
  });

  it("toggles with Space and Enter", async () => {
    const { switchInput } = await renderForm();
    switchInput.focus();

    await userEvent.keyboard(" ");
    expect(switchInput.checked).toBe(true);

    await userEvent.keyboard("{Enter}");
    expect(switchInput.checked).toBe(false);
  });

  it("ignores a Space release that wasn't pressed on the switch", async () => {
    const { switchInput } = await renderForm();
    switchInput.focus();

    switchInput.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(switchInput.checked).toBe(false);

    switchInput.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    switchInput.dispatchEvent(new FocusEvent("focusout"));
    switchInput.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(switchInput.checked).toBe(false);
  });

  it("toggles once when Enter is held down", async () => {
    const { switchInput } = await renderForm();
    switchInput.focus();

    switchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    switchInput.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true }),
    );
    switchInput.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true }),
    );

    expect(switchInput.checked).toBe(true);
  });

  it("puts back the page's own tabindex when it's enabled again", async () => {
    const { switchInput } = await renderForm(
      html`<label for="switch">Power</label
        ><use-switch-input id="switch" name="power" tabindex="-1"></use-switch-input>`,
    );
    expect(switchInput.getAttribute("tabindex")).toBe("-1");

    switchInput.disabled = true;
    await switchInput.updateComplete;
    expect(switchInput.hasAttribute("tabindex")).toBe(false);

    switchInput.disabled = false;
    await switchInput.updateComplete;
    expect(switchInput.getAttribute("tabindex")).toBe("-1");
  });

  it("is at least 24 pixels tall", async () => {
    render(html`<use-switch-input aria-label="Unlabeled"></use-switch-input>`);
    const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
    await switchInput.updateComplete;

    const { width, height } = switchInput.getBoundingClientRect();
    expect(width).toBeGreaterThanOrEqual(24);
    expect(height).toBeGreaterThanOrEqual(24);
  });

  it("fires input and change when the user toggles it, but not when set in script", async () => {
    const { switchInput } = await renderForm();
    const events: Array<string> = [];
    switchInput.addEventListener("input", () => events.push("input"));
    switchInput.addEventListener("change", () => events.push("change"));

    switchInput.checked = true;
    await switchInput.updateComplete;
    expect(events).toEqual([]);

    await userEvent.click(switchInput);
    expect(events).toEqual(["input", "change"]);
  });

  it("toggles when its label is clicked", async () => {
    render(html`
      <label for="external">External</label>
      <use-switch-input id="external"></use-switch-input>
    `);
    const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
    await switchInput.updateComplete;

    await userEvent.click(document.querySelector("label")!);

    expect(switchInput.checked).toBe(true);
    expect(await accessibilityNode("use-switch-input")).toEqual({
      role: "switch",
      name: "External",
      checked: "true",
    });
  });

  it("is named and toggled by a label wrapped around it, toggling once per click", async () => {
    render(html`
      <label id="wrapping-label">
        <use-switch-input name="power"></use-switch-input>
        <span id="wrapping-label-text">Wrapped</span>
      </label>
    `);
    const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
    await switchInput.updateComplete;

    expect(await accessibilityNode("use-switch-input")).toEqual({
      role: "switch",
      name: "Wrapped",
      checked: "false",
    });

    await userEvent.click(document.getElementById("wrapping-label-text")!);
    expect(switchInput.checked).toBe(true);

    await userEvent.click(switchInput);
    expect(switchInput.checked).toBe(false);
  });

  it("ignores the user while disabled or readonly, and leaves the tab order while disabled", async () => {
    const { switchInput } = await renderForm();

    switchInput.readOnly = true;
    await switchInput.updateComplete;
    await userEvent.click(switchInput);
    expect(switchInput.checked).toBe(false);

    switchInput.readOnly = false;
    switchInput.disabled = true;
    await switchInput.updateComplete;
    switchInput.click();
    expect(switchInput.checked).toBe(false);
    expect(switchInput.hasAttribute("tabindex")).toBe(false);
  });

  it("is disabled by a disabled fieldset", async () => {
    render(html`
      <fieldset disabled>
        <label for="switch">Power</label
        ><use-switch-input id="switch" name="power"></use-switch-input>
      </fieldset>
    `);
    const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
    await switchInput.updateComplete;

    switchInput.click();

    expect(switchInput.checked).toBe(false);
    expect(switchInput.matches(":state(disabled)")).toBe(true);
  });

  it("is invalid while required and off", async () => {
    const { form, switchInput } = await renderForm(
      html`<label for="switch">Terms</label
        ><use-switch-input id="switch" name="terms" required></use-switch-input>`,
    );

    expect(form.checkValidity()).toBe(false);
    expect(switchInput.validity.valueMissing).toBe(true);

    await userEvent.click(switchInput);
    await switchInput.updateComplete;

    expect(form.checkValidity()).toBe(true);
  });

  it("returns to its checked attribute when the form resets", async () => {
    const { form, switchInput } = await renderForm(
      html`<label for="switch">Power</label
        ><use-switch-input id="switch" name="power" checked></use-switch-input>`,
    );

    await userEvent.click(switchInput);
    expect(switchInput.checked).toBe(false);

    form.reset();
    await switchInput.updateComplete;

    expect(switchInput.checked).toBe(true);
    expect(new FormData(form).get("power")).toBe("on");
  });

  describe("morphing", () => {
    it("stays in the tab order through a morph with the use-wc/morph hook", async () => {
      render(
        html`<button type="button" id="switch-before">before</button
          ><use-switch-input aria-label="Power"></use-switch-input>`,
      );
      const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
      await switchInput.updateComplete;

      morph(
        switchInput,
        '<use-switch-input aria-label="Power"></use-switch-input>',
        idiomorphCallbacks,
      );
      await settle();

      document.getElementById("switch-before")!.focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(switchInput);
      await userEvent.keyboard(" ");
      expect(switchInput.checked).toBe(true);
    });

    it("keeps the page's own tabindex through a morph after it is enabled again", async () => {
      render(html`<use-switch-input aria-label="Power" tabindex="-1"></use-switch-input>`);
      const switchInput = document.querySelector("use-switch-input") as UseSwitchInput;
      await switchInput.updateComplete;

      switchInput.disabled = true;
      await switchInput.updateComplete;
      switchInput.disabled = false;
      await switchInput.updateComplete;

      morph(
        switchInput,
        '<use-switch-input aria-label="Power"></use-switch-input>',
        idiomorphCallbacks,
      );
      await settle();
      expect(switchInput.getAttribute("tabindex")).toBe("-1");
    });
  });
});
