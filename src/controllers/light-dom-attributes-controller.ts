import type { ReactiveController, ReactiveControllerHost } from "lit";

interface OwnedAttribute {
  value: string;
  original: string | null;
}

const referenceAttributeNames = {
  ariaActiveDescendantElement: "aria-activedescendant",
  ariaControlsElements: "aria-controls",
  ariaDescribedByElements: "aria-describedby",
  ariaLabelledByElements: "aria-labelledby",
} as const;

type SingleReferenceProperty = "ariaActiveDescendantElement";
type ListReferenceProperty = Exclude<keyof typeof referenceAttributeNames, SingleReferenceProperty>;

/** An element reference property, such as `ariaControlsElements`, and the elements it points at. */
export type ElementReferences = {
  [property in SingleReferenceProperty]?: Element | null;
} & {
  [property in ListReferenceProperty]?: Element[] | null;
};

interface OwnedReference {
  property: keyof typeof referenceAttributeNames;
  value: Element | Element[];
  original: string | null;
}

interface IncludedReferences {
  property: ListReferenceProperty;
  elements: Element[];
  original: string | null;
}

type ReferenceTarget = Record<string, Element | readonly Element[] | null | undefined>;

type OwnedAttributeRegistry = WeakMap<Element, Map<string, string>>;
type OwnerRegistry = WeakMap<Element, Map<object, Map<string, string>>>;

const registryKey = Symbol.for("use-wc.owned-attributes");
const ownersKey = Symbol.for("use-wc.owned-attribute-owners");

function shared<T extends object>(key: symbol, create: () => T): T {
  const store = globalThis as unknown as Record<symbol, T | undefined>;
  store[key] ??= create();
  return store[key];
}

function registry() {
  return shared<OwnedAttributeRegistry>(registryKey, () => new WeakMap());
}

function owners() {
  return shared<OwnerRegistry>(ownersKey, () => new WeakMap());
}

/**
 * The attributes use-wc elements own on `node`, by name, with the values they keep there, merged
 * across every element that owns attributes on it.
 */
export function ownedAttributes(node: Element): ReadonlyMap<string, string> {
  return registry().get(node) ?? new Map();
}

/**
 * Owns the attributes an element has to write onto nodes in its author's light DOM, such as
 * `aria-expanded` on a trigger `<button>` the author rendered.
 *
 * `set(node, { name: value })` writes each attribute and records it in a registry shared by every
 * use-wc element, which the `use-wc/morph` hooks read so a morphing library (idiomorph, htmx,
 * Turbo, Alpine, Livewire) leaves those attributes alone. A `null` value removes the attribute
 * and stops owning it. `release(node)` stops owning every attribute on the node and puts back
 * what the node had before. Disconnecting the host releases every node, and connecting it again
 * writes nothing until `set` is called again.
 *
 * `setReferences(node, { ariaControlsElements: [list] })` does the same for an element
 * reference property, which points at elements without ids. Reflection writes the property's
 * attribute, and removing that attribute clears the reference, so the attribute is owned too.
 * `includeReferences(node, { ariaDescribedByElements: [badge] })` instead adds elements to
 * whatever the list already holds, such as the ids the author wrote or another element's
 * references; releasing it removes only those elements. When several controllers own attributes
 * on one node, the registry holds all of them.
 *
 * Setting is idempotent: call `set` whenever the element looks at the node again, even if it's
 * the same node with the same values, so an attribute stripped by something without a
 * `use-wc/morph` hook comes back the next time the element looks.
 *
 * Pass `null` as the host to connect it yourself; call `releaseAll()` when done.
 */
export class LightDomAttributesController implements ReactiveController {
  #owned = new Map<Element, Map<string, OwnedAttribute>>();
  #references = new Map<Element, Map<string, OwnedReference>>();
  #included = new Map<Element, Map<string, IncludedReferences>>();

  constructor(host: ReactiveControllerHost | null) {
    host?.addController(this);
  }

  hostConnected() {}

  hostDisconnected() {
    this.releaseAll();
  }

  /** The nodes with attributes owned on them. */
  get nodes(): Element[] {
    return Array.from(
      new Set([...this.#owned.keys(), ...this.#references.keys(), ...this.#included.keys()]),
    );
  }

  /** Whether the controller owns the attribute `name` on `node`. */
  has(node: Element, name: string) {
    return this.#owned.get(node)?.has(name) ?? false;
  }

  /** Writes each attribute and owns it on `node`; a `null` value removes it and stops owning it. */
  set(node: Element, attributes: Record<string, string | null>) {
    const owned = this.#owned.get(node) ?? new Map<string, OwnedAttribute>();

    for (const [name, value] of Object.entries(attributes)) {
      const current = owned.get(name);

      if (value === null) {
        if (current) {
          owned.delete(name);
          this.#restore(node, name, current.original);
        } else {
          node.removeAttribute(name);
        }
        continue;
      }

      owned.set(name, { value, original: current ? current.original : node.getAttribute(name) });
      this.#write(node, name, value);
    }

    if (owned.size === 0) {
      this.#owned.delete(node);
    } else {
      this.#owned.set(node, owned);
    }

    this.#register(node);
  }

  /**
   * Sets each element reference property and owns its attribute on `node`; a `null` value clears
   * it and stops owning it.
   */
  setReferences(node: Element, references: ElementReferences) {
    const owned = this.#references.get(node) ?? new Map<string, OwnedReference>();

    for (const [property, value] of Object.entries(references) as Array<
      [keyof typeof referenceAttributeNames, Element | Element[] | null | undefined]
    >) {
      const name = referenceAttributeNames[property];
      const current = owned.get(name);

      if (value === null || value === undefined) {
        if (current) {
          owned.delete(name);
          this.#restore(node, name, current.original);
        } else {
          (node as unknown as ReferenceTarget)[property] = null;
        }
        continue;
      }

      owned.set(name, {
        property,
        value,
        original: current ? current.original : node.getAttribute(name),
      });
      this.#writeReference(node, property, value);
    }

    if (owned.size === 0) {
      this.#references.delete(node);
    } else {
      this.#references.set(node, owned);
    }

    this.#register(node);
  }

  /**
   * Adds each element to the reference list property on `node`, keeping whatever it already holds,
   * and owns its attribute; calling it again adds back any that went missing.
   */
  includeReferences(
    node: Element,
    references: { [property in ListReferenceProperty]?: Element[] },
  ) {
    const included = this.#included.get(node) ?? new Map<string, IncludedReferences>();

    for (const [property, elements] of Object.entries(references) as Array<
      [ListReferenceProperty, Element[] | undefined]
    >) {
      if (!elements) {
        continue;
      }

      const name = referenceAttributeNames[property];
      const current = included.get(name);
      included.set(name, {
        property,
        elements,
        original: current ? current.original : node.getAttribute(name),
      });
      this.#writeIncluded(node, property, elements);
    }

    this.#included.set(node, included);
    this.#register(node);
  }

  /** Stops owning every attribute and reference on `node` and puts back what it had before. */
  release(node: Element) {
    const owned = this.#owned.get(node);
    const references = this.#references.get(node);
    const included = this.#included.get(node);

    if (!owned && !references && !included) {
      return;
    }

    this.#owned.delete(node);
    this.#references.delete(node);
    this.#included.delete(node);

    for (const [name, inclusion] of included ?? []) {
      this.#removeIncluded(node, name, inclusion);
    }

    for (const [name, attribute] of owned ?? []) {
      this.#restore(node, name, attribute.original);
    }

    for (const [name, reference] of references ?? []) {
      this.#restore(node, name, reference.original);
    }

    this.#register(node);
  }

  /** Releases every node except those in `keep`. */
  releaseExcept(keep: Iterable<Element>) {
    const kept = new Set(keep);

    for (const node of this.nodes) {
      if (!kept.has(node)) {
        this.release(node);
      }
    }
  }

  /** Releases every node. */
  releaseAll() {
    for (const node of this.nodes) {
      this.release(node);
    }
  }

  #write(node: Element, name: string, value: string) {
    if (node.getAttribute(name) !== value) {
      node.setAttribute(name, value);
    }
  }

  #writeReference(
    node: Element,
    property: keyof typeof referenceAttributeNames,
    value: Element | Element[],
  ) {
    const target = node as unknown as ReferenceTarget;
    const current = target[property];

    if (Array.isArray(value)) {
      const currentList = (current ?? []) as readonly Element[];
      const same =
        currentList.length === value.length &&
        value.every((element, index) => currentList[index] === element);

      if (!same) {
        target[property] = value;
      }
    } else if (current !== value) {
      target[property] = value;
    }
  }

  #writeIncluded(node: Element, property: ListReferenceProperty, elements: Element[]) {
    const target = node as unknown as ReferenceTarget;
    const current = (target[property] ?? []) as readonly Element[];
    const missing = elements.filter((element) => !current.includes(element));

    if (missing.length > 0) {
      target[property] = [...current, ...missing];
    }
  }

  #removeIncluded(node: Element, name: string, inclusion: IncludedReferences) {
    const target = node as unknown as ReferenceTarget;
    const current = (target[inclusion.property] ?? []) as readonly Element[];
    const remaining = current.filter((element) => !inclusion.elements.includes(element));

    if (remaining.length === 0) {
      this.#restore(node, name, inclusion.original === "" ? null : inclusion.original);
    } else if (remaining.every((element) => element.id)) {
      this.#write(node, name, remaining.map((element) => element.id).join(" "));
    } else {
      target[inclusion.property] = remaining;
    }
  }

  #restore(node: Element, name: string, original: string | null) {
    if (original === null) {
      node.removeAttribute(name);
    } else {
      this.#write(node, name, original);
    }
  }

  #register(node: Element) {
    const contribution = new Map<string, string>();

    for (const [name, { value }] of this.#owned.get(node) ?? []) {
      contribution.set(name, value);
    }

    for (const name of [
      ...(this.#references.get(node)?.keys() ?? []),
      ...(this.#included.get(node)?.keys() ?? []),
    ]) {
      contribution.set(name, node.getAttribute(name) ?? "");
    }

    const nodeOwners = owners().get(node) ?? new Map<object, Map<string, string>>();

    if (contribution.size === 0) {
      nodeOwners.delete(this);
    } else {
      nodeOwners.set(this, contribution);
    }

    if (nodeOwners.size === 0) {
      owners().delete(node);
      registry().delete(node);
      return;
    }

    owners().set(node, nodeOwners);
    registry().set(
      node,
      new Map(Array.from(nodeOwners.values()).flatMap((attributes) => Array.from(attributes))),
    );
  }
}
