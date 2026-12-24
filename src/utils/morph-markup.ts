/**
 * A small morph, enough to show what a morphing library such as idiomorph does to an element's
 * light DOM without depending on one. Tests use it through `morph-test-helpers`, and the morphing
 * stories use it to morph server markup back over live elements.
 */

export interface MorphCallbacks {
  /** Like idiomorph's: return `false` to leave the attribute as it is. */
  beforeAttributeUpdated?: (
    attributeName: string,
    node: Element,
    mutationType: "update" | "remove",
  ) => boolean;
}

/**
 * Morphs `element` and its light DOM to match `markup`, the way idiomorph does: attributes the
 * markup doesn't have are removed, those it has are set, elements with the same tag name and `id`
 * are kept and morphed in place, and everything else is replaced or removed. Shadow roots are
 * left alone. Capture `markup` from the server's point of view, before the element writes to its
 * light DOM, with `element.outerHTML` or the template it was rendered from. `callbacks` takes
 * idiomorph's `beforeAttributeUpdated`, such as the one `use-wc/morph` exports.
 */
export function morph(element: Element, markup: string, callbacks: MorphCallbacks = {}) {
  const template = document.createElement("template");
  template.innerHTML = markup.trim();
  const target = template.content.firstElementChild;

  if (!target) {
    throw new Error("morph() needs markup with an element at its root");
  }

  morphElement(element, target, callbacks);
}

function morphElement(current: Element, target: Element, callbacks: MorphCallbacks) {
  const allowed = (name: string, mutationType: "update" | "remove") =>
    callbacks.beforeAttributeUpdated?.(name, current, mutationType) !== false;

  for (const name of current.getAttributeNames()) {
    if (!target.hasAttribute(name) && allowed(name, "remove")) {
      current.removeAttribute(name);
    }
  }

  for (const name of target.getAttributeNames()) {
    const value = target.getAttribute(name) as string;

    if (current.getAttribute(name) !== value && allowed(name, "update")) {
      current.setAttribute(name, value);
    }
  }

  morphChildren(current, target, callbacks);
}

function matches(current: ChildNode, target: ChildNode) {
  if (current.nodeType !== target.nodeType) {
    return false;
  }

  if (current instanceof Element && target instanceof Element) {
    return current.localName === target.localName && current.id === target.id;
  }

  return true;
}

function morphChildren(current: Element, target: Element, callbacks: MorphCallbacks) {
  const targetChildren = Array.from(target.childNodes);

  targetChildren.forEach((targetChild, index) => {
    const currentChild = current.childNodes[index];

    if (!currentChild) {
      current.append(document.importNode(targetChild, true));
      return;
    }

    if (!matches(currentChild, targetChild)) {
      current.replaceChild(document.importNode(targetChild, true), currentChild);
      return;
    }

    if (currentChild instanceof Element) {
      morphElement(currentChild, targetChild as Element, callbacks);
    } else if (currentChild.nodeValue !== targetChild.nodeValue) {
      currentChild.nodeValue = targetChild.nodeValue;
    }
  });

  while (current.childNodes.length > targetChildren.length) {
    current.lastChild?.remove();
  }
}
