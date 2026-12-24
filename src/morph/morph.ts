import { ownedAttributes } from "../controllers/light-dom-attributes-controller";

/**
 * Hooks for morphing libraries so they leave alone the attributes use-wc elements write into the
 * page's light DOM, such as `slot`, `aria-expanded` and `aria-haspopup` on a trigger `<button>`
 * the server rendered plainly. Without them, a morph strips those attributes, since the server
 * never sent them.
 *
 * ```js
 * import { idiomorphCallbacks, preserveForTurbo, copyOwnedAttributes } from "use-wc/morph";
 *
 * Idiomorph.morph(element, html, { callbacks: idiomorphCallbacks });
 * Object.assign(Idiomorph.defaults.callbacks, idiomorphCallbacks);
 * preserveForTurbo();
 * Alpine.morph(element, html, { updating: (from, to) => copyOwnedAttributes(from, to) });
 * Livewire.hook("morph.updating", ({ el, toEl }) => copyOwnedAttributes(el, toEl));
 * ```
 *
 * @module
 */

/** Whether a use-wc element owns the attribute `name` on `node`. */
export function isOwnedAttribute(node: Node, name: string) {
  return node instanceof Element && ownedAttributes(node).has(name);
}

/**
 * idiomorph's `beforeAttributeUpdated(attributeName, node, mutationType)` callback, which returns
 * `false` to keep an attribute a use-wc element owns, whether the morph would update or remove it.
 * Pass it in `callbacks` to `Idiomorph.morph()`, or add it to `Idiomorph.defaults.callbacks` for
 * htmx's idiomorph extension.
 */
export function beforeAttributeUpdated(attributeName: string, node: Element) {
  return !isOwnedAttribute(node, attributeName);
}

/** Callbacks for `Idiomorph.morph(element, html, { callbacks: idiomorphCallbacks })`. */
export const idiomorphCallbacks = { beforeAttributeUpdated };

interface TurboMorphAttributeEvent extends Event {
  detail: { attributeName: string; mutationType: "update" | "remove" };
}

/**
 * Cancels Turbo's `turbo:before-morph-attribute` event for attributes a use-wc element owns, so
 * Turbo 8 morph refreshes keep them. Call it once; it returns a function that stops it.
 */
export function preserveForTurbo(target: EventTarget = document) {
  const handleBeforeMorphAttribute = (event: Event) => {
    const { attributeName } = (event as TurboMorphAttributeEvent).detail;

    if (event.target && isOwnedAttribute(event.target as Node, attributeName)) {
      event.preventDefault();
    }
  };

  target.addEventListener("turbo:before-morph-attribute", handleBeforeMorphAttribute);
  return () =>
    target.removeEventListener("turbo:before-morph-attribute", handleBeforeMorphAttribute);
}

/**
 * Copies the attributes a use-wc element owns on `from` onto `to`, the new markup a morph is about
 * to apply, so the morph keeps them. Call it from Alpine morph's `updating` hook or Livewire's
 * `morph.updating` hook.
 */
export function copyOwnedAttributes(from: Node, to: Node) {
  if (!(from instanceof Element) || !(to instanceof Element)) {
    return;
  }

  for (const [name, value] of ownedAttributes(from)) {
    to.setAttribute(name, from.getAttribute(name) ?? value);
  }
}
