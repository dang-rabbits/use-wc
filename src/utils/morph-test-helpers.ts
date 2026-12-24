/**
 * Test helpers that do to an element's light DOM what a morphing library (Turbo morph refreshes,
 * idiomorph, htmx, Livewire, Alpine morph) or a framework re-render does, without depending on
 * any of them. Each element's tests run them, then check the element still works.
 */

/** Waits for mutation observers and microtasks to run. */
export function settle() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

/** Removes every attribute on `element` and its light-DOM descendants not named in `keep`. */
export function stripAttributes(element: Element, keep: Iterable<string> = []) {
  const kept = new Set(keep);

  for (const node of [element, ...element.querySelectorAll("*")]) {
    for (const name of node.getAttributeNames()) {
      if (!kept.has(name)) {
        node.removeAttribute(name);
      }
    }
  }
}

/** Removes the named attributes from each node. */
export function removeAttributes(nodes: Iterable<Element>, names: Iterable<string>) {
  const attributeNames = Array.from(names);

  for (const node of nodes) {
    for (const name of attributeNames) {
      node.removeAttribute(name);
    }
  }
}

/** Replaces `node` with a deep clone of the markup it was rendered from, and returns the clone. */
export function replaceWithClone<T extends Element>(node: T, markup = node.outerHTML): T {
  const template = document.createElement("template");
  template.innerHTML = markup;
  const replacement = template.content.firstElementChild as T;
  node.replaceWith(replacement);
  return replacement;
}

export { morph, type MorphCallbacks } from "./morph-markup";
