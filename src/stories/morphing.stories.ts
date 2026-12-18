import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { ref } from "lit/directives/ref.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { idiomorphCallbacks } from "../morph/morph";
import { morph } from "../utils/morph-markup";
import "../elements/use-select-panel-input/use-select-panel-input";
import "../elements/use-option/use-option";
import "../elements/use-menu/use-menu";

const serverMarkup = `<div class="morph-demo-region">
  <label for="morph-demo-fruit">Fruit</label>
  <use-select-panel-input id="morph-demo-fruit" name="fruit" placeholder="Choose a fruit">
    <button type="button" id="morph-demo-trigger">Pick a fruit</button>
    <use-option value="apple">Apple</use-option>
    <use-option value="banana">Banana</use-option>
    <use-option value="cherry">Cherry</use-option>
  </use-select-panel-input>
  <button type="button" id="morph-demo-invoker" popovertarget="morph-demo-menu">Actions</button>
  <use-menu id="morph-demo-menu" popover aria-label="Actions">
    <button type="button" role="menuitem">Rename</button>
    <button type="button" role="menuitem">Duplicate</button>
    <button type="button" role="menuitem">Delete</button>
  </use-menu>
</div>`;

const watchedAttributes = [
  {
    selector: "#morph-demo-trigger",
    label: "Panel trigger",
    names: ["slot", "aria-haspopup", "aria-expanded"],
  },
  {
    selector: "#morph-demo-invoker",
    label: "Menu invoker",
    names: ["aria-haspopup", "aria-expanded", "aria-controls"],
  },
];

const styles = html`
  <style>
    .morph-demo {
      display: grid;
      gap: 1rem;
    }

    .morph-demo-controls,
    .morph-demo-region {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
    }

    .morph-demo-attributes {
      border-collapse: collapse;
      font-size: 0.875rem;
    }

    .morph-demo-attributes :is(th, td) {
      border: 1px solid #ccc;
      padding: 0.25rem 0.5rem;
      text-align: start;
    }

    .morph-demo-attributes [data-missing] {
      color: #b00020;
    }
  </style>
`;

const histories = new WeakMap<Element, Map<string, string[]>>();
const observers = new WeakMap<Element, MutationObserver>();

function historyKey(node: Element, name: string) {
  return `${node.id} ${name}`;
}

function describeAttributes(demo: Element) {
  const table = demo.querySelector(".morph-demo-attributes tbody");
  const history = histories.get(demo);

  if (!table || !history) {
    return;
  }

  const rows = watchedAttributes.flatMap(({ selector, label, names }) => {
    const node = demo.querySelector(selector);

    return names.map((name) => {
      const value = node?.getAttribute(name) ?? null;
      const valueCell =
        value === null ? `<td data-missing>missing</td>` : `<td><code>"${value}"</code></td>`;
      const changes = node ? history.get(historyKey(node, name)) : undefined;
      const changesCell = changes ? `<td>${changes.join(", then ")}</td>` : `<td>kept</td>`;
      return `<tr><th scope="row">${label}</th><td><code>${name}</code></td>${valueCell}${changesCell}</tr>`;
    });
  });

  table.innerHTML = rows.join("");
}

function recordChanges(demo: Element, records: MutationRecord[]) {
  const history = histories.get(demo);
  const watched = watchedAttributes.flatMap(({ selector, names }) =>
    names.map((name) => ({ node: demo.querySelector(selector), name })),
  );

  for (const record of records) {
    const node = record.target as Element;
    const name = record.attributeName;
    const isWatched = watched.some((entry) => entry.node === node && entry.name === name);

    if (!history || !name || !isWatched) {
      continue;
    }

    const removed = node.getAttribute(name) === null;
    const change = removed ? "stripped" : "written back";
    const key = historyKey(node, name);
    const changes = history.get(key) ?? [];

    if (changes.at(-1) !== change && (removed || record.oldValue === null)) {
      history.set(key, [...changes, change]);
    }
  }

  describeAttributes(demo);
}

function watch(demo: Element | undefined) {
  if (!demo || histories.has(demo)) {
    return;
  }

  histories.set(demo, new Map());
  observeRegion(demo);
}

function observeRegion(demo: Element) {
  observers.get(demo)?.disconnect();

  requestAnimationFrame(() => {
    const region = demo.querySelector(".morph-demo-region");
    const observer = new MutationObserver((records) => recordChanges(demo, records));
    observers.set(demo, observer);

    if (region) {
      observer.observe(region, { attributes: true, attributeOldValue: true, subtree: true });
    }

    describeAttributes(demo);
  });
}

function resetDemo(event: Event) {
  const demo = (event.currentTarget as Element).closest(".morph-demo");
  const region = demo?.querySelector(".morph-demo-region");
  const hookToggle = demo?.querySelector<HTMLInputElement>('input[name="use-hook"]');

  if (!demo || !region) {
    return;
  }

  observers.get(demo)?.disconnect();
  const template = document.createElement("template");
  template.innerHTML = serverMarkup;
  region.replaceWith(template.content);

  if (hookToggle) {
    hookToggle.checked = false;
  }

  histories.set(demo, new Map());
  observeRegion(demo);
}

function morphServerMarkup(event: Event) {
  const demo = (event.currentTarget as Element).closest(".morph-demo");
  const region = demo?.querySelector(".morph-demo-region");
  const useHook = demo?.querySelector<HTMLInputElement>('input[name="use-hook"]')?.checked;

  if (!demo || !region) {
    return;
  }

  histories.set(demo, new Map());
  morph(region, serverMarkup, useHook ? idiomorphCallbacks : {});
  describeAttributes(demo);
}

const meta: Meta = {
  title: "Morphing/Demo",
  tags: ["!dev"],
};

export default meta;

/**
 * The panel's trigger and the menu's invoker start as the plain buttons the server sent, and the
 * elements write `slot` and ARIA onto them. "Morph server markup" morphs that server markup back
 * over them, the way a Turbo refresh or an htmx swap would. Without the hook, the morph strips
 * what the elements wrote: the trigger drops out of the panel's trigger slot until the panel
 * notices and writes it all back, and the invoker loses its ARIA until the menu next opens and writes it back.
 * With "Use use-wc/morph hook" checked, the morph passes `idiomorphCallbacks` and keeps every one.
 * "Reset" renders the server markup again from scratch, with the hook off, to start over.
 */
export const ServerMarkup: StoryObj = {
  name: "Morph server markup",
  render: () => html`
    ${styles}
    <div class="morph-demo" ${ref(watch)}>
      <div class="morph-demo-controls">
        <button type="button" @click=${morphServerMarkup}>Morph server markup</button>
        <label><input type="checkbox" name="use-hook" /> Use use-wc/morph hook</label>
        <button type="button" @click=${resetDemo}>Reset</button>
      </div>
      ${unsafeHTML(serverMarkup)}
      <table class="morph-demo-attributes">
        <thead>
          <tr>
            <th scope="col">Node</th>
            <th scope="col">Attribute</th>
            <th scope="col">Value</th>
            <th scope="col">During the last morph</th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    </div>
  `,
};
