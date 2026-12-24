import { customElement } from "lit/decorators.js";
import { UseWidget } from "../use-widget/use-widget";
import { focusable } from "tabbable";
import { defaultedProperty } from "../../utils/defaulted-property";

/**
 * A cell in a `use-gridrow`. It's a `columnheader` inside `use-gridhead` and a `gridcell`
 * elsewhere, with its role and `aria-colindex` in `ElementInternals`.
 */
@customElement("use-gridcell")
export class UseGridCell extends UseWidget {
  /**
   * Determines how the cell behaves in terms of focus and interaction. The possible values are:
   *
   * - `'none'` - the cell itself is focusable and it does not contain any interactive elements.
   * - `'widget'` - the cell itself is focusable and it contains more than one interactive element. To access the interactive elements, the user must press `Enter` or `F2`, and to restore focus to the cell, the user must press `Esc` or `F2`.
   * - `'action'` - the cell itself is not focusable and it contains a single interactive element. The user can tab to the interactive elements directly.
   */
  @defaultedProperty("default")
  declare mode: "widget" | "action" | "default";
  #action: HTMLElement | null = null;
  #actionsInitialized = false;
  #internals: ElementInternals;

  constructor() {
    super();
    this.#internals = this.attachInternals();
  }

  /** The cell's 1-based column position, exposed as `aria-colindex`. Set by the grid. */
  set gridColumnIndex(index: number | null) {
    this.#internals.ariaColIndex = index === null ? null : String(index);
  }

  get gridColumnIndex() {
    const index = this.#internals.ariaColIndex;
    return index === null ? null : Number(index);
  }

  /** Whether the cell is the grid's one roving tab stop. Set by the grid. */
  set tabStop(isTabStop: boolean) {
    this.hostAttributes.set(this, { tabindex: isTabStop ? "0" : "-1" });
  }

  get tabStop() {
    return this.getAttribute("tabindex") === "0";
  }

  connectedCallback() {
    if (this.mode === "widget") {
      super.connectedCallback();
    }

    this.#internals.role = this.closest("use-gridhead") ? "columnheader" : "gridcell";

    this.tabStop = false;

    if (this.mode === "action") {
      // Pulled out of the tab sequence up front, the same as a control the grid injects itself
      // (`use-gridrow`'s own selection checkbox sets `tabindex="-1"` at creation time) — waiting
      // for a first `focusin` to do it left every action cell's own control at its native
      // tabindex until visited once, so a fresh page load could tab to all of them individually
      // before the roving cell took over.
      queueMicrotask(() => this.#initializeAction());
      this.addEventListener("focusin", this.#handleFocusIn);
      this.addEventListener("focusout", this.#handleFocusOut);
    }
  }

  #initializeAction() {
    if (this.#action && !this.contains(this.#action)) {
      this.#action = null;
      this.#actionsInitialized = false;
    }

    if (this.#actionsInitialized) return;

    // `focusable` rather than `tabbable` so a control that has already been pulled out of the
    // tab sequence (`tabindex="-1"` — e.g. a selection checkbox the grid injects) still counts
    // as this cell's action target.
    focusable(this).forEach((element) => {
      this.hostAttributes.set(element, { tabindex: "-1" });
      if (!this.#action) {
        this.#action = element as HTMLElement;
      }
    });
    this.#actionsInitialized = true;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#action = null;
    this.#actionsInitialized = false;
  }

  #handleFocusIn = () => {
    if (this.mode !== "action") return;

    this.#initializeAction();

    if (this.#action) {
      // Real DOM focus can land here via mouse/script without going through the grid's own
      // arrow-key navigation (a mousedown focuses the control directly, even if the mouse is
      // dragged off before mouseup) — claim the roving tab stop here too, or whichever cell
      // held it before keeps tabIndex 0 alongside this one once focus later leaves the grid.
      this.closest("use-grid")?.claimRovingTabStop(this);
      this.#action.focus();
      this.tabStop = false;
    }
  };

  #handleFocusOut = (e: FocusEvent) => {
    if (this.mode !== "action") return;

    if (!this.closest("use-grid")?.contains(e.relatedTarget as HTMLElement)) {
      this.tabStop = true;
    }
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "use-gridcell": UseGridCell;
  }
}
