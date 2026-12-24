import { LitElement, css, html } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import createId from "../../utils/create-id";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { UseTreeitem } from "../use-treeitem/use-treeitem";

const FORM_DATA_KEY = "__value";

// TODO `mode?: 'single' | 'multiple' | 'leaf'`

/**
 * Custom input control for managing selected values in a hierarchy.
 *
 * A convenience for distributing a custom indicator to every item at once: slot an icon into
 * `use-tree` itself under `expanded-indicator`, `collapsed-indicator`, `selected-indicator`, or
 * `deselected-indicator`, and each `use-treeitem` renders a copy of it in its own shadow root in
 * place of that default indicator, where a morph or re-render of the page can't remove it. Style
 * the copies through the item's `::part(*-indicator)`, or with inline styles on the icon, since a
 * page stylesheet doesn't reach into the item's shadow root. An item's own slotted indicator still
 * wins, and `use-treeitem`'s static hooks (`expandedIcon`, `collapsedIcon`, `selectedIcon`,
 * `deselectedIcon`) still apply for indicators the tree doesn't provide.
 *
 * @slot default NodeList of `use-treeitem` elements
 * @slot expanded-indicator - Copied into every item in place of its default `expanded-indicator`.
 * @slot collapsed-indicator - Copied into every item in place of its default `collapsed-indicator`.
 * @slot selected-indicator - Copied into every item in place of its default `selected-indicator`.
 * @slot deselected-indicator - Copied into every item in place of its default `deselected-indicator`.
 * @fires input - Fired when the user changes the selection; read the new `value` from the element.
 * @fires change - Fired after `input` when the user changes the selection.
 */
@customElement("use-tree")
export class UseTree extends LitElement {
  static formAssociated = true;

  #id: string;
  #internals: ElementInternals;
  #value = new FormData();
  #attributes = new LightDomAttributesController(this);

  @property()
  name?: string;

  @property({ type: Boolean, reflect: true })
  multiple = false;

  @property({ type: Boolean })
  set disabled(flag) {
    if (flag) {
      this.#internals.states.add("disabled");
    } else {
      this.#internals.states.delete("disabled");
    }

    if (this.hasUpdated) {
      this.#updateTabStop();
    }
  }

  get disabled() {
    return this.#internals.states.has("disabled");
  }

  /**
   * UseTreeItem[]
   * @readonly
   */
  get selected() {
    return this.lazyQueryItems().filter((item) => item.selected);
  }

  get firstSelected() {
    return this.lazyQueryItems().find((item) => item.selected);
  }

  @query("use-treeitem")
  items!: Array<UseTreeitem>;

  @query('[part="tree"]', true)
  tree!: HTMLDivElement;

  lazyItems: Array<UseTreeitem> = [];

  constructor() {
    super();
    this.#id = createId();
    this.#internals = this.attachInternals();
    this.#internals.role = "tree";

    if (this.hasAttribute("disabled")) {
      this.#internals.states.add("disabled");
    }

    this.addEventListener("focusin", this.#handleFocusIn);
    this.addEventListener("focusout", this.#handleFocusOut);
  }

  connectedCallback() {
    super.connectedCallback();

    if (this.hasUpdated) {
      this.#initializeActiveOption();
    }
  }

  focus(options?: FocusOptions) {
    this.#initializeActiveOption();
    this.activeOption?.focus(options);
  }

  #handleMouseDown(event: MouseEvent) {
    const item = (event.target as HTMLElement).closest?.("use-treeitem");

    if (item && !this.disabled) {
      this.activeOption = item;
    }
  }

  #handleFocusIn(event: HTMLElementEventMap["focusin"]) {
    this.tree.tabIndex = -1;

    if (event.composedPath()[0] === this.tree) {
      this.focus();
      return;
    }

    const item = (event.target as HTMLElement).closest("use-treeitem");

    if (item) {
      this.activeOption = item;
    }
  }

  #handleFocusOut(event: HTMLElementEventMap["focusout"]) {
    if (!this.contains(event.relatedTarget as Node | null)) {
      this.#updateTabStop();
    }
  }

  #updateTabStop() {
    if (this.disabled) {
      this.tree.removeAttribute("tabindex");
    } else {
      this.tree.tabIndex = 0;
    }
  }

  #initializeActiveOption() {
    if (this.disabled) {
      return;
    }

    const option =
      this.#activeOption && this.contains(this.#activeOption)
        ? this.#activeOption
        : (this.firstSelected ?? this.lazyQueryItems().at(0) ?? null);
    this.activeOption = option;
  }

  #handleClick(event: HTMLElementEventMap["click"]) {
    if (this.disabled) {
      return;
    }

    const target = event.target as HTMLElement;
    const selectOption = target?.closest<UseTreeitem>("use-treeitem");

    if (selectOption?.disabled) {
      return;
    }

    if (selectOption?.value != null) {
      event.preventDefault();
      // this.activeOption = selectOption;
      const isToggleIndicator = event
        .composedPath()
        .some((el) =>
          el instanceof HTMLElement ? el.getAttribute("part") === "toggle-indicator" : false,
        );

      if (!isToggleIndicator) {
        this.#toggleOptionValue(selectOption);
      }
    }
  }

  getId() {
    return this.id ? this.id : this.#id;
  }

  #toggleOptionValue(target: UseTreeitem) {
    let newValue = this.#value.getAll(this.#dataKey) as string[];
    const targetValue = target.value;
    if (targetValue == null || target.disabled) {
      return;
    }

    if (target.selected) {
      newValue = newValue.filter((value) => value !== targetValue);
    } else if (this.multiple) {
      newValue.push(targetValue);
    } else {
      newValue = [targetValue];
    }

    this.value = newValue;
    this.#dispatchChange();
  }

  #dispatchChange() {
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #initializeValue() {
    const selectedValues = this.selected.map(
      (option) => option.getAttribute("value") ?? option.textContent,
    );
    if (this.multiple) {
      this.value = selectedValues.map((value) => value ?? null).filter((value) => value != null);
    } else if (selectedValues[0] && selectedValues[0].length > 0) {
      this.value = selectedValues[0];
    }
  }

  /**
   * The element the author slotted into one of the tree's indicator slots, if any. Each item
   * renders a copy of it in its own shadow root in place of its default indicator.
   */
  indicatorSource(
    slotName:
      | "expanded-indicator"
      | "collapsed-indicator"
      | "selected-indicator"
      | "deselected-indicator",
  ) {
    return (
      this.shadowRoot
        ?.querySelector<HTMLSlotElement>(`slot[name="${slotName}"]`)
        ?.assignedElements()[0] ?? null
    );
  }

  #refreshItemIndicators() {
    this.lazyQueryItems().forEach((item) => item.requestUpdate());
  }

  #activeOption: UseTreeitem | null = null;
  get activeOption() {
    return this.#activeOption;
  }
  set activeOption(option: UseTreeitem | null) {
    this.#activeOption = option;
    this.#attributes.releaseExcept(option ? [option] : []);

    if (option) {
      this.#attributes.set(option, { tabindex: "-1" });
    }
  }

  firstUpdated() {
    this.#initializeValue();
    this.#refreshItemIndicators();
    this.#initializeActiveOption();
    this.#updateTabStop();
  }

  updated() {
    this.#internals.ariaMultiSelectable = this.multiple ? "true" : null;
  }

  get #dataKey() {
    return this.name ?? FORM_DATA_KEY;
  }

  set value(value: string[] | string) {
    this.#value.delete(this.#dataKey);

    if (this.multiple) {
      if (Array.isArray(value)) {
        value.forEach((v) => {
          this.#value.append(this.#dataKey, v);
        });
      } else {
        this.#value.append(this.#dataKey, value);
      }
    } else if (Array.isArray(value) && value.length > 0) {
      this.#value.set(this.#dataKey, value[0]);
    } else if (typeof value === "string" && value.length > 0) {
      this.#value.set(this.#dataKey, value);
    }

    const values = this.#value.getAll(this.#dataKey);
    const options = this.queryLazyAvailableItems();

    options.forEach((option) => {
      option.selected = values.includes(option.getAttribute("value") ?? option.textContent ?? "");
    });

    this.#internals.setFormValue(this.#value);
  }

  get value(): string[] | string | null {
    const values = this.#value.getAll(this.#dataKey) as string[];
    return this.multiple ? values : (values[0] ?? null);
  }

  lazyQueryItems() {
    return Array.from(this.querySelectorAll("use-treeitem"));
  }

  queryLazyAvailableItems() {
    return this.lazyQueryItems().filter((item) => {
      if (item.disabled) {
        return false;
      }

      if (this.parentElement === item) {
        return true;
      }

      const parent = item.parentElement?.closest("use-treeitem") as UseTreeitem;

      if (parent && parent.expanded) {
        return true;
      }

      return item.parentElement === this || item.parentElement?.closest("use-treeitem")?.expanded;
    });
  }

  #handleKeyDown(event: KeyboardEvent) {
    if (this.disabled) {
      return;
    }

    if (["Enter", " "].includes(event.key) && this.activeOption) {
      event.preventDefault();
      this.#toggleOptionValue(this.activeOption);
      return;
    }

    const options = this.queryLazyAvailableItems();
    const activeIndex = this.activeOption ? options.indexOf(this.activeOption) : -1;

    let moveTo: UseTreeitem | undefined;
    switch (event.key) {
      case "ArrowUp":
        event.preventDefault();
        event.stopPropagation();
        if (activeIndex > 0) {
          moveTo = options.at(activeIndex - 1);
        }
        break;
      case "ArrowDown":
        event.preventDefault();
        event.stopPropagation();
        moveTo = options.at(activeIndex + 1);
        break;
      // TODO RTL support
      case "ArrowRight":
        event.preventDefault();
        event.stopPropagation();
        if (this.activeOption && !this.activeOption.expanded) {
          this.activeOption.toggle();
        }
        break;
      // TODO RTL support
      case "ArrowLeft":
        event.preventDefault();
        event.stopPropagation();
        if (this.activeOption && this.activeOption.expanded) {
          this.activeOption.toggle();
        } else if (this.activeOption?.parentElement instanceof UseTreeitem) {
          this.activeOption.parentElement.toggle();
          moveTo = this.activeOption.parentElement;
        }
        break;
      case "Home":
        event.preventDefault();
        event.stopPropagation();
        moveTo = options.at(0);
        break;
      case "End":
        event.preventDefault();
        event.stopPropagation();
        moveTo = options.at(options.length - 1);
        break;
    }

    if (moveTo) {
      this.activeOption = moveTo;
      this.activeOption.focus();
    }
  }

  render() {
    return html`
      <div
        role="tree"
        part="tree"
        @mousedown=${this.#handleMouseDown}
        @click=${this.#handleClick}
        @keydown=${this.#handleKeyDown}
      >
        <slot
          name="expanded-indicator"
          part="expanded-indicator"
          @slotchange=${this.#refreshItemIndicators}
        ></slot>
        <slot
          name="collapsed-indicator"
          part="collapsed-indicator"
          @slotchange=${this.#refreshItemIndicators}
        ></slot>
        <slot
          name="selected-indicator"
          part="selected-indicator"
          aria-hidden="true"
          @slotchange=${this.#refreshItemIndicators}
        ></slot>
        <slot
          name="deselected-indicator"
          part="deselected-indicator"
          aria-hidden="true"
          @slotchange=${this.#refreshItemIndicators}
        ></slot>
        <slot @slotchange=${this.#initializeActiveOption}></slot>
      </div>
    `;
  }

  /**
   * Consumers will need to override the `::after` pseudo-element if they want
   * to customize it until `:has-slotted` pseudo-class is available
   *
   * @link https://github.com/w3c/csswg-drafts/issues/6867
   */
  static styles = css`
    :host {
      display: block;
    }

    :host([disabled]) {
      pointer-events: none;
      opacity: 0.5;
    }

    slot[name] {
      display: none;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-tree": UseTree;
  }
}
