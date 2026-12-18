import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { LitElement, html } from "lit";

import { LightDomAttributesController } from "../controllers/light-dom-attributes-controller";
import { morph } from "../utils/morph-test-helpers";
import {
  copyOwnedAttributes,
  idiomorphCallbacks,
  isOwnedAttribute,
  preserveForTurbo,
} from "./morph";

class MorphAdapterHost extends LitElement {
  lightDomAttributes = new LightDomAttributesController(this);
}

if (!customElements.get("morph-adapter-host")) {
  customElements.define("morph-adapter-host", MorphAdapterHost);
}

const serverMarkup = `<morph-adapter-host><button type="button" class="server">Open</button></morph-adapter-host>`;

async function renderOwned() {
  render(html`
    <morph-adapter-host><button type="button" class="server">Open</button></morph-adapter-host>
  `);

  const host = document.querySelector("morph-adapter-host") as MorphAdapterHost;
  await host.updateComplete;
  const button = host.querySelector("button") as HTMLButtonElement;
  host.lightDomAttributes.set(button, { slot: "trigger", "aria-expanded": "false" });
  return { host, button };
}

describe("use-wc/morph", () => {
  it("reports which attributes are owned", async () => {
    const { button } = await renderOwned();

    expect(isOwnedAttribute(button, "aria-expanded")).toBe(true);
    expect(isOwnedAttribute(button, "class")).toBe(false);
  });

  it("keeps owned attributes through an idiomorph-style morph and updates the rest", async () => {
    const { host, button } = await renderOwned();

    morph(host, serverMarkup.replace('class="server"', 'class="updated"'), idiomorphCallbacks);

    expect(button.getAttribute("slot")).toBe("trigger");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.className).toBe("updated");
  });

  it("keeps element references through an idiomorph-style morph", async () => {
    const { host, button } = await renderOwned();
    const list = document.createElement("div");
    host.after(list);
    host.lightDomAttributes.setReferences(button, { ariaControlsElements: [list] });

    morph(host, serverMarkup, idiomorphCallbacks);

    expect(button.ariaControlsElements).toEqual([list]);
  });

  it("keeps the attributes every owner wrote on a shared node", async () => {
    const { host, button } = await renderOwned();
    const other = new LightDomAttributesController(null);
    const description = document.createElement("div");
    host.after(description);
    other.includeReferences(button, { ariaDescribedByElements: [description] });

    morph(host, serverMarkup, idiomorphCallbacks);

    expect(button.getAttribute("slot")).toBe("trigger");
    expect(button.ariaDescribedByElements).toEqual([description]);
    other.releaseAll();
  });

  it("cancels Turbo's before-morph-attribute event for owned attributes only", async () => {
    const { button } = await renderOwned();
    const stop = preserveForTurbo();
    const dispatch = (attributeName: string) =>
      button.dispatchEvent(
        new CustomEvent("turbo:before-morph-attribute", {
          bubbles: true,
          cancelable: true,
          detail: { attributeName, mutationType: "remove" },
        }),
      );

    expect(dispatch("aria-expanded")).toBe(false);
    expect(dispatch("class")).toBe(true);

    stop();
    expect(dispatch("aria-expanded")).toBe(true);
  });

  it("copies owned attributes onto the markup an Alpine or Livewire morph applies", async () => {
    const { button } = await renderOwned();
    const incoming = document.createElement("button");

    copyOwnedAttributes(button, incoming);

    expect(incoming.getAttribute("slot")).toBe("trigger");
    expect(incoming.getAttribute("aria-expanded")).toBe("false");
  });
});
