import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { isTabbable } from "tabbable";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";

/**
 * Nested controls are removed from the tab flow until the user activates the widget with `Enter` or `F2`. Clicking on a control will also activate the widget. Widgets are deactivated with `Escape` or `F2` keys or when the user clicks outside of the widget.
 *
 * `use-widget` can be used for easily navigating customizable dashboard widgets that contain multiple interactive elements. It can also be used for table and grid cells that contain multiple interactive elements, as described in the [WCAG Grid Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/).
 *
 * ## To do
 *
 * - [ ] Convert to a standard web component instead of LitElement
 * - [ ] implement Arrow Key navigation for tabbable elements when activated
 *
 * ## Sources
 *
 * - [tabbable](https://www.npmjs.com/package/tabbable)
 * - [Grid (Interactive Tabular Data and Layout Containers) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)
 *
 * @slot
 */
@customElement("use-widget")
export class UseWidget extends LitElement {
  #active: boolean = false;
  #tabbables: HTMLElement[] = [];
  #tabbableAttributes = new LightDomAttributesController(this);

  /** Keeps the attributes the widget writes on itself, `tabindex` and `active`, through morphs. */
  protected hostAttributes = new LightDomAttributesController(this);

  #findTabbables() {
    const walker = document.createTreeWalker(this, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (node) => {
        if (node instanceof HTMLElement && (isTabbable(node) || node.shadowRoot?.delegatesFocus)) {
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_SKIP;
      },
    });

    const elements = [];
    while (walker.nextNode()) {
      elements.push(walker.currentNode);
    }

    return elements as HTMLElement[];
  }

  initializeWidget() {
    if (!this.hasAttribute("tabindex")) {
      this.hostAttributes.set(this, { tabindex: this.#active ? "-1" : "0" });
    }

    this.#tabbableAttributes.releaseAll();
    this.#tabbables = this.#findTabbables();

    if (!this.#active) {
      this.#tabbables.forEach((element) => {
        this.#tabbableAttributes.set(element, { tabindex: "-1" });
      });
    }

    this.#unwatchMutations();
    this.#watchMutations();
  }

  enableWidget(autofocus: boolean = true) {
    if (!this.#active) {
      this.#active = true;
      this.hostAttributes.set(this, { active: "" });
      this.#tabbableAttributes.releaseAll();

      if (autofocus) {
        this.#tabbables.at(0)?.focus();
      }

      this.hostAttributes.set(this, { tabindex: "-1" });
    }
  }

  disableWidget(returnFocus: boolean = true) {
    if (this.#active) {
      this.#active = false;
      this.hostAttributes.set(this, { active: null });

      this.#tabbables.forEach((element) => {
        this.#tabbableAttributes.set(element, { tabindex: "-1" });
      });

      this.hostAttributes.set(this, { tabindex: "0" });

      if (returnFocus) {
        this.focus();
      }
    }
  }

  #applyState() {
    this.hostAttributes.set(this, { active: this.#active ? "" : null });

    if (!this.#active) {
      this.#tabbables.forEach((element) => {
        this.#tabbableAttributes.set(element, { tabindex: "-1" });
      });
    }
  }

  #handleFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement;

    if (
      this.#active ||
      !this.#tabbables.includes(target) ||
      target.getAttribute("tabindex") === "-1"
    ) {
      return;
    }

    this.#applyState();

    if (!this.hasAttribute("tabindex")) {
      this.hostAttributes.set(this, { tabindex: "0" });
    }

    this.focus();
  };

  firstUpdated() {
    this.initializeWidget();

    this.addEventListener("focusin", this.#handleFocusIn);

    this.addEventListener("keydown", (event) => {
      const target = event.target as HTMLElement;
      this.#applyState();

      switch (event.key) {
        case "Enter":
          event.stopPropagation();
          event.stopImmediatePropagation();
          event.preventDefault();

          this.enableWidget();
          break;

        case "Escape":
          this.disableWidget();
          break;

        case "F2":
          if (this.#active) {
            this.disableWidget();
          } else {
            this.enableWidget();
          }
          break;
      }

      if (!this.#active) {
        return;
      }

      switch (event.key) {
        case "ArrowRight":
        case "ArrowDown":
          if (target.matches("select, input, textarea")) {
            break;
          }

          const currentIndex = this.#tabbables.indexOf(event.target as HTMLElement);

          if (currentIndex < this.#tabbables.length - 1) {
            this.#tabbables[currentIndex + 1].focus();
          } else {
            this.#tabbables[0].focus();
          }

          event.preventDefault();
          event.stopPropagation();

          break;

        case "ArrowLeft":
        case "ArrowUp":
          if (target.matches("select, input, textarea")) {
            break;
          }

          const currentIndex2 = this.#tabbables.indexOf(event.target as HTMLElement);

          if (currentIndex2 > 0) {
            this.#tabbables[currentIndex2 - 1].focus();
          } else {
            this.#tabbables[this.#tabbables.length - 1].focus();
          }

          event.preventDefault();
          event.stopPropagation();

          break;
      }
    });

    this.addEventListener("click", () => {
      this.enableWidget(false);
    });

    this.addEventListener("focusout", (event) => {
      if (!this.contains(event.relatedTarget as Node)) {
        this.disableWidget(false);
      }
    });

    this.addEventListener(
      "toggle",
      () => {
        this.initializeWidget();
      },
      true,
    );
  }

  connectedCallback() {
    super.connectedCallback();

    if (this.hasUpdated) {
      this.initializeWidget();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#active = false;
    this.#unwatchMutations();
  }

  #observer: MutationObserver | null = null;
  #watchMutations() {
    if (this.#observer) {
      return;
    }

    this.#observer = new MutationObserver(() => {
      this.initializeWidget();
    });
    this.#observer.observe(this, { attributes: false, childList: true, subtree: true });
  }

  #unwatchMutations() {
    this.#observer?.disconnect();
    this.#observer = null;
  }

  render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-widget": UseWidget;
  }
}
