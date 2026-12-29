import type { CSSResultGroup, LitElement, PropertyValues } from "lit";
import { property } from "lit/decorators.js";
import { AnchorController } from "../controllers/anchor-controller";
import { anchorPositioningStyles } from "./anchor-positioning-styles";
import { defaultedProperty } from "./defaulted-property";

type Constructor<Instance> = new (...args: any[]) => Instance;

export declare class AnchoredPopoverElementInterface {
  /**
   * Id of the element to anchor to, resolved in the element's own tree. Falls back to
   * `defaultAnchorElement()` when unset.
   */
  anchortarget?: string;
  /**
   * `"<block> <inline>"`, `"start" | "end"` for the block side and `"start" | "center" | "end"` for
   * the inline alignment: aligns the popover relative to its anchor. Defaults to `"end start"`,
   * below the anchor with inline-start edges aligned.
   */
  anchoralign: string;
  /** The element's `ElementInternals`. The mixin attaches them, so the element must not. */
  protected readonly internals: ElementInternals;
  /** The element to anchor to when `anchortarget` is unset. */
  protected defaultAnchorElement(): Element | null;
  /** Resolves the anchor again, after whatever `defaultAnchorElement()` returns has changed. */
  protected updateAnchor(): void;
}

/**
 * Anchors a popover element below another element with CSS anchor positioning, the way `use-menu`
 * anchors to the button that opened it and `use-datalist` to its input.
 *
 * It adds the `anchortarget` and `anchoralign` attributes, keeps an `AnchorController` pointed at
 * the anchor, and supplies the `:popover-open` positioning styles as the class's own `styles`;
 * an element adding styles of its own lists them after `super.styles`. The element overrides
 * `defaultAnchorElement()` to name its anchor when `anchortarget` is unset, and calls
 * `updateAnchor()` whenever that element changes. The anchor is resolved on the first update, and
 * `anchortarget` changes are picked up on their own.
 *
 * It only anchors while the element has the `popover` attribute, since an element in the page flow
 * has nothing to position. Adding or removing `popover` attaches or detaches the anchor.
 *
 * The mixin attaches the element's `ElementInternals`, since `AnchorController` sets the
 * `anchored` custom state through them and an element can attach them only once. The element
 * uses `this.internals` instead of calling `attachInternals()` itself.
 *
 * ```ts
 * class MyPopup extends AnchoredPopoverElement(LitElement, "--my-popup") {
 *   static styles = [super.styles, css`:host { color: red; }`];
 *
 *   protected defaultAnchorElement() {
 *     return this.previousElementSibling;
 *   }
 * }
 * ```
 *
 * @param superClass - The class to extend, `LitElement` or a subclass of it.
 * @param namePrefix - Prefix for the generated `anchor-name`, a dashed ident such as `--usewc-menu`.
 */
export function AnchoredPopoverElement<Base extends Constructor<LitElement>>(
  superClass: Base,
  namePrefix: string,
) {
  class AnchoredPopover extends superClass {
    static styles: CSSResultGroup = anchorPositioningStyles(":popover-open");

    @property({ type: String, reflect: true })
    anchortarget?: string;

    @defaultedProperty("end start")
    declare anchoralign: string;

    static get observedAttributes(): string[] {
      const inherited = Reflect.get(superClass, "observedAttributes", this) as string[];
      return [...inherited, "popover"];
    }

    protected readonly internals: ElementInternals;
    #anchorController: AnchorController;
    #anchorResolved = false;

    constructor(...args: any[]) {
      super(...args);
      this.internals = this.attachInternals();
      this.#anchorController = new AnchorController(this, this.internals, namePrefix);
    }

    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
      super.attributeChangedCallback(name, oldValue, newValue);

      const popoverToggled = name === "popover" && (oldValue === null) !== (newValue === null);

      if (popoverToggled && this.isConnected) {
        this.updateAnchor();
      }
    }

    protected defaultAnchorElement(): Element | null {
      return null;
    }

    protected updateAnchor() {
      this.#anchorResolved = true;
      this.#anchorController.anchorElement = this.#resolveAnchorElement();
    }

    protected updated(changed: PropertyValues) {
      super.updated(changed);

      if (changed.has("anchortarget") || !this.#anchorResolved) {
        this.updateAnchor();
      }
    }

    #resolveAnchorElement(): Element | null {
      if (!this.hasAttribute("popover")) {
        return null;
      }

      if (this.anchortarget) {
        const root = this.getRootNode() as Document | ShadowRoot;
        return root.getElementById(this.anchortarget);
      }

      return this.defaultAnchorElement();
    }
  }

  return AnchoredPopover as unknown as Constructor<AnchoredPopoverElementInterface> &
    Base & { styles: CSSResultGroup };
}
