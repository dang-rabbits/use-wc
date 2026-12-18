import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { LitElement, html } from "lit";

import { LightDomAttributesController, ownedAttributes } from "./light-dom-attributes-controller";

class LightDomAttributesHost extends LitElement {
  lightDomAttributes = new LightDomAttributesController(this);
}

if (!customElements.get("light-dom-attributes-host")) {
  customElements.define("light-dom-attributes-host", LightDomAttributesHost);
}

async function renderHost() {
  render(html`
    <light-dom-attributes-host>
      <button type="button" aria-expanded="false">Open</button>
    </light-dom-attributes-host>
  `);

  const host = document.querySelector("light-dom-attributes-host") as LightDomAttributesHost;
  await host.updateComplete;
  const button = host.querySelector("button") as HTMLButtonElement;
  return { host, button, controller: host.lightDomAttributes };
}

describe("LightDomAttributesController", () => {
  it("writes attributes and records them as owned", async () => {
    const { button, controller } = await renderHost();

    controller.set(button, { slot: "trigger", "aria-expanded": "true" });

    expect(button.slot).toBe("trigger");
    expect(Object.fromEntries(ownedAttributes(button))).toEqual({
      slot: "trigger",
      "aria-expanded": "true",
    });
  });

  it("writes stripped attributes again on the next set", async () => {
    const { button, controller } = await renderHost();

    controller.set(button, { slot: "trigger" });
    button.removeAttribute("slot");
    controller.set(button, { slot: "trigger" });

    expect(button.slot).toBe("trigger");
  });

  it("removes and stops owning an attribute set to null", async () => {
    const { button, controller } = await renderHost();

    controller.set(button, { disabled: "" });
    controller.set(button, { disabled: null });

    expect(button.hasAttribute("disabled")).toBe(false);
    expect(ownedAttributes(button).size).toBe(0);
    expect(controller.nodes).toEqual([]);
  });

  it("puts back what the node had on release", async () => {
    const { button, controller } = await renderHost();

    controller.set(button, { slot: "trigger", "aria-expanded": "true" });
    controller.release(button);

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.hasAttribute("slot")).toBe(false);
    expect(ownedAttributes(button).size).toBe(0);
  });

  it("releases every node when the host disconnects", async () => {
    const { host, button, controller } = await renderHost();

    controller.set(button, { slot: "trigger" });
    host.remove();

    expect(button.hasAttribute("slot")).toBe(false);
    expect(controller.nodes).toEqual([]);
  });

  it("sets element references, owns their attributes and sets them again on the next call", async () => {
    const { host, button, controller } = await renderHost();
    const list = document.createElement("div");
    host.append(list);

    controller.setReferences(button, { ariaControlsElements: [list] });
    expect(button.ariaControlsElements).toEqual([list]);
    expect(ownedAttributes(button).has("aria-controls")).toBe(true);

    button.removeAttribute("aria-controls");
    expect(button.ariaControlsElements).toBeNull();

    controller.setReferences(button, { ariaControlsElements: [list] });
    expect(button.ariaControlsElements).toEqual([list]);
  });

  it("owns the attribute of references it includes", async () => {
    const { host, button, controller } = await renderHost();
    const description = document.createElement("div");
    host.append(description);

    controller.includeReferences(button, { ariaDescribedByElements: [description] });

    expect(ownedAttributes(button).has("aria-describedby")).toBe(true);

    controller.release(button);

    expect(ownedAttributes(button).size).toBe(0);
  });

  it("merges the attributes several controllers own on one node", async () => {
    const { host, button, controller } = await renderHost();
    const other = new LightDomAttributesController(null);
    const first = document.createElement("div");
    const second = document.createElement("div");
    host.append(first, second);

    controller.set(button, { slot: "trigger" });
    controller.includeReferences(button, { ariaDescribedByElements: [first] });
    other.includeReferences(button, { ariaDescribedByElements: [second] });
    other.set(button, { "aria-expanded": "false" });

    expect(Array.from(ownedAttributes(button).keys()).sort()).toEqual([
      "aria-describedby",
      "aria-expanded",
      "slot",
    ]);

    other.releaseAll();

    expect(Array.from(ownedAttributes(button).keys()).sort()).toEqual(["aria-describedby", "slot"]);
    expect(button.ariaDescribedByElements).toEqual([first]);

    controller.releaseAll();

    expect(ownedAttributes(button).size).toBe(0);
  });

  it("puts back the node's own reference attribute on release", async () => {
    const { host, button, controller } = await renderHost();
    const option = document.createElement("div");
    host.append(option);
    button.setAttribute("aria-activedescendant", "own");

    controller.setReferences(button, { ariaActiveDescendantElement: option });
    expect(button.ariaActiveDescendantElement).toBe(option);

    controller.release(button);

    expect(button.getAttribute("aria-activedescendant")).toBe("own");
    expect(controller.nodes).toEqual([]);
  });
});
