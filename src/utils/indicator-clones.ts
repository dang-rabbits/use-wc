/**
 * Clones of the indicator an author slots into a container (`use-grid`, `use-tree`) once, for each
 * row or item to render in its own shadow root, where a morph or re-render of the light DOM can't
 * remove them. Each source element gets one clone per owner, so rendering it again keeps the node.
 */
export class IndicatorClones {
  #clones = new WeakMap<Element, Element>();

  for(source: Element | null | undefined) {
    if (!source) {
      return undefined;
    }

    let clone = this.#clones.get(source);

    if (!clone) {
      clone = source.cloneNode(true) as Element;
      clone.removeAttribute("slot");
      this.#clones.set(source, clone);
    }

    return clone;
  }
}
