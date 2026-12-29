import { FocusableElement, tabbable } from "tabbable";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { InlineDirectionElement } from "../../utils/inline-direction-element";

const rovingOwners = new WeakMap<Element, LightDomAttributesController>();

function isUseFocusgroup(element: HTMLElement): element is UseFocusgroup {
  return element instanceof UseFocusgroup;
}

/**
 * Nested controls are removed from the tab flow until the user navigates the nested controls with arrow keys.
 *
 * `use-focusgroup` is most useful for things like WYSIWYG toolbars, sets of tabs, or lists of navigation links (like a list of emails in a master detail layout).
 *
 * ## Keyboard
 *
 * - `ArrowRight` and `ArrowDown` move focus to the next item, `ArrowLeft` and `ArrowUp` to the previous one
 * - in right-to-left layouts `ArrowLeft` moves to the next item and `ArrowRight` to the previous one; a nested `use-focusgroup` follows its own text direction
 * - `Home` and `End` move focus to the first and last item, whichever arrow keys are enabled; inside a nested `use-focusgroup` they stay in that group
 * - keys pressed with `Alt`, `Control`, `Meta` or `Shift` are left to the browser, and so are all of these keys inside an `input`, `select`, `textarea` or an open popover or dialog
 *
 * ## To do
 *
 * - [ ] add `grid` navigation feature
 * - [ ] add `autofocus` attribute support
 *
 * ## Long term plan
 *
 * This web component was built with the intent to be replaced by browser-native focusgroup support once it becomes baseline. Hopefully migration will be as simple as changing the tag name from `use-focusgroup` to `div` and the `options` attribute to `focusgroup`.
 *
 * <baseline-status featureId="focusgroup"></baseline-status>
 *
 * ## Sources
 *
 * - [Open UI scoped focusgroup Explainer](https://open-ui.org/components/scoped-focusgroup.explainer/)
 * - [Open UI focusgroup Explainer](https://open-ui.org/components/focusgroup.explainer/)
 * - [tabbable](https://www.npmjs.com/package/tabbable)
 * - [Toolbar Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
 * - [@gfellerph/focusgroup-polyfill](https://github.com/gfellerph/focusgroup-polyfill)
 */
export class UseFocusgroup extends InlineDirectionElement(HTMLElement) {
  static observedAttributes = ["features"];

  /**
   * A list of space-separated features that can be used to customize the behavior of the focusgroup.
   *
   * The following options are available:
   *
   * - `inline` opts into keyboard navigation via left and right arrow keys
   * - `block` opts into keyboard navigation via up and down arrow keys
   * - `wrap` arrow navigation should wrap around when reaching the end
   * - `no-memory` whether the focusgroup should not remember the last focused element
   *
   * If nothing if neither `inline` nor `block` is specified, both are assumed.
   *
   * @attr {string} features
   */
  features: string = "";

  /**
   * The most recently focused element in the focusgroup.
   */
  focusedElement: HTMLElement | null = null;

  #tabbables: HTMLElement[] = [];
  #arrowLeftKey!: string;
  #arrowRightKey!: string;
  #arrowDownKey!: string;
  #arrowUpKey!: string;
  #noMemory: boolean = false;
  #wrap: boolean = true;
  #parent: HTMLElement | null | undefined = null;
  #nested: boolean = false;
  #attributes = new LightDomAttributesController(null);

  constructor() {
    super();
  }

  connectedCallback() {
    this.#initializeFeatures();
    this.#parent = this.parentElement?.closest("use-focusgroup");
    this.#nested = this.#parent != null;

    setTimeout(() => {
      this.#initializeTabbables();
    }, 0);
    this.#initializeListeners();
  }

  disconnectedCallback() {
    this.#unwatchMutations();
    this.#restoreTabbables();
  }

  #initializeFeatures() {
    this.features = this.getAttribute("features") ?? "";
    const features = ` ${this.features} `;
    const inline = features.includes(" inline ");
    const block = features.includes(" block ");
    const both = (!block && !inline) || (block && inline);

    this.#arrowLeftKey = both || inline ? "ArrowLeft" : "ArrowLeft-DISABLED";
    this.#arrowRightKey = both || inline ? "ArrowRight" : "ArrowRight-DISABLED";
    this.#arrowDownKey = both || block ? "ArrowDown" : "ArrowDown-DISABLED";
    this.#arrowUpKey = both || block ? "ArrowUp" : "ArrowUp-DISABLED";
    this.#noMemory = features.includes(" no-memory ");
    this.#wrap = features.includes(" wrap ");
  }

  attributeChangedCallback(name: string) {
    if (name === "features") {
      this.#initializeFeatures();
    }
  }

  #initializeListeners() {
    this.addEventListener("keydown", (event) => {
      let moveTo = -1;
      const target = event.target as HTMLElement;

      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      if (target.matches("select, input, textarea") || this.#isInsideOpenOverlay(target)) {
        return;
      }

      const parent = target.closest("use-focusgroup");
      const currentIndex = this.#tabbables.indexOf(
        (this === parent ? target : parent) as HTMLElement,
      );
      const lastIndex = this.#tabbables.length - 1;

      switch (this.inlineArrowKey(event.key)) {
        case this.#arrowRightKey:
        case this.#arrowDownKey:
          if (currentIndex < lastIndex) {
            moveTo = currentIndex + 1;
          } else if (this.#wrap) {
            moveTo = 0;
          }

          break;

        case this.#arrowLeftKey:
        case this.#arrowUpKey:
          if (currentIndex > 0) {
            moveTo = currentIndex - 1;
          } else if (this.#wrap) {
            moveTo = lastIndex;
          }

          break;

        case "Home":
          moveTo = Math.min(0, lastIndex);
          break;

        case "End":
          moveTo = lastIndex;
          break;
      }

      if (moveTo > -1) {
        event.preventDefault();
        event.stopPropagation();

        this.#tabbables[moveTo].focus();
      }
    });

    this.addEventListener("focusout", (event) => {
      if (!this.contains(event.relatedTarget as HTMLElement)) {
        return;
      }

      if (this.#nested && this.#parent?.contains(event.target as HTMLElement)) {
        this.#removeTabbable(event.target as HTMLElement);
      }

      if (!this.#nested) {
        this.#removeTabbable(event.target as HTMLElement);
      }
    });

    this.addEventListener("focusin", (event) => {
      event.stopPropagation();
      event.preventDefault();
      this.#makeTabbable(event.target as HTMLElement);
    });

    this.addEventListener(
      "toggle",
      () => {
        this.#initializeTabbables(true);
      },
      true,
    );
  }

  #isInsideOpenOverlay(element: Element) {
    const root = element.getRootNode();
    const lightElement = root instanceof ShadowRoot ? root.host : element;
    const overlay = lightElement.closest(":popover-open, dialog[open]");

    return overlay != null && overlay !== this && this.contains(overlay);
  }

  #observer: MutationObserver | null = null;
  #watchMutations() {
    if (this.#observer) {
      return;
    }

    this.#observer = new MutationObserver(() => {
      this.#initializeTabbables(true);
    });
    this.#observer.observe(this, { attributes: false, childList: true, subtree: true });
  }

  #unwatchMutations() {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  focus() {
    if (this.focusedElement) {
      this.focusedElement.focus();
    } else {
      this.#tabbables[0].focus();
    }
  }

  #makeTabbable(element?: HTMLElement | null) {
    if (element == null) {
      return;
    }

    if (!this.#noMemory) {
      this.focusedElement = element;
      this.#tabbables.forEach((element) => {
        this.#removeTabbable(element);
      });

      if (!isUseFocusgroup(element)) {
        rovingOwners.get(element)?.release(element);
      }
    }
  }

  #removeTabbable(element: HTMLElement) {
    if (this.#noMemory) {
      return;
    }

    if (!isUseFocusgroup(element)) {
      rovingOwners.get(element)?.set(element, { tabindex: "-1" });
    }
  }

  #findTabbables() {
    const allTabbables = tabbable(this, { getShadowRoot: true });
    const filteredTabbables: FocusableElement[] = [];

    for (const node of allTabbables) {
      if (this.#isInsideOpenOverlay(node)) {
        continue;
      }

      const parent = node.closest("use-focusgroup");
      if (parent && filteredTabbables.includes(parent)) {
        continue;
      }

      filteredTabbables.push(parent && this !== parent ? parent : node);
    }

    return filteredTabbables.map((node) => {
      // @ts-expect-error - `getRootNode` doesn't return an object with `host` but it works in the browser
      return node.getRootNode()?.host ?? node;
    });
  }

  #initializeTabbables(restore = false) {
    if (restore) {
      this.#restoreTabbables();
    }
    this.#enableRovingFocus();
    this.#unwatchMutations();
    this.#watchMutations();
  }

  #promoted = false;

  /**
   * Whether the use-focusgroup is promoted to the top of the tab order inside a parent use-focusgroup.
   *
   * @prop {boolean} promoted
   * @readonly
   * @default false
   */
  get promoted() {
    return this.#promoted;
  }

  /**
   * Promotes the use-focusgroup to the top of the tab order inside a parent use-focusgroup.
   */
  promote() {
    this.#promoted = true;
  }

  #restoreTabbables() {
    for (const element of this.#tabbables) {
      if (rovingOwners.get(element) === this.#attributes) {
        rovingOwners.delete(element);
      }
    }

    this.#attributes.releaseAll();
  }

  #enableRovingFocus() {
    this.#tabbables = this.#findTabbables();
    this.#tabbables.forEach((element, index) => {
      if (isUseFocusgroup(element)) {
        if (index === 0) {
          element.promote();
        }

        return;
      }

      if (!rovingOwners.has(element)) {
        rovingOwners.set(element, this.#attributes);
      }

      if (this.#noMemory || (index === 0 && !this.focusedElement)) {
        this.focusedElement = element;
      }

      if ((this.#nested && !this.#promoted) || index > 0) {
        rovingOwners.get(element)?.set(element, { tabindex: "-1" });
      }
    });
  }
}

customElements.define("use-focusgroup", UseFocusgroup);

declare global {
  interface HTMLElementTagNameMap {
    "use-focusgroup": UseFocusgroup;
  }
}
