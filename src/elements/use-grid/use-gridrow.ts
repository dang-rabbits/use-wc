import { html, css, nothing, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { SELECTION_CELL_ATTRIBUTE } from "./constants";
import type { UseGridCell } from "./use-gridcell";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { IndicatorClones } from "../../utils/indicator-clones";
import strings from "./use-grid.strings.json";

/**
 * A row in a `use-grid`. When the grid shows a selection column, the row builds and labels the
 * leading selection control.
 *
 * Its `row` role, `aria-selected`, `aria-disabled` and `aria-rowindex` live in `ElementInternals`,
 * so a morph or re-render that strips the row's attributes doesn't change them.
 *
 * @state selection-column `use-gridrow:state(selection-column)`: The row holds the grid's
 * selection control cell.
 *
 * Its user-facing strings are listed under "strings" in the `use-grid` API table; override them
 * with the `strings` property or the localization add-on.
 */
@customElement("use-gridrow")
export class UseGridRow extends LocalizedElement(UseLocaleElement, strings) {
  static localeRoot = "use-grid";

  @property({ type: Boolean, reflect: true })
  selected = false;

  @property({ type: Boolean, reflect: true })
  disabled = false;

  @property({ type: Boolean, reflect: true })
  readonly = false;

  @property({ type: String, reflect: true })
  value = "";

  #internals: ElementInternals;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.#internals.role = "row";
  }

  /** The row's 1-based position in its grid, exposed as `aria-rowindex`. Set by the grid. */
  set gridRowIndex(index: number | null) {
    this.#internals.ariaRowIndex = index === null ? null : String(index);
  }

  get gridRowIndex() {
    const index = this.#internals.ariaRowIndex;
    return index === null ? null : Number(index);
  }

  firstUpdated() {
    this.reconcileSelectorCell();
  }

  updated(changedProperties: PropertyValues) {
    this.syncSelectedState();
    this.#internals.ariaDisabled = this.disabled ? "true" : null;

    if (
      !this.closest("use-gridhead") ||
      changedProperties.has("locale" as keyof UseGridRow) ||
      changedProperties.has("strings")
    ) {
      this.reconcileSelectorCell();
    }
  }

  /** Exposes `selected` as `aria-selected` while the grid allows selection. Called by the grid. */
  syncSelectedState() {
    const selectmode = this.closest("use-grid")?.selectmode ?? "none";
    this.#internals.ariaSelected = selectmode === "none" ? null : String(this.selected);
  }

  #attributes = new LightDomAttributesController(this);
  #selectionCell: UseGridCell | null = null;
  #selectionInput: HTMLInputElement | null = null;

  /** The leading cell holding the grid's selection checkbox or radio, while the row has one. */
  get selectionCell() {
    return this.#selectionCell;
  }

  /** The checkbox or radio in the row's selection cell, while the row has one. */
  get selectionInput() {
    return this.#selectionInput;
  }

  #forgetSelectionCell() {
    if (this.#selectionCell) {
      this.#attributes.release(this.#selectionCell);
    }

    if (this.#selectionInput) {
      this.#attributes.release(this.#selectionInput);
    }

    this.#selectionCell = null;
    this.#selectionInput = null;
  }

  #removeSelectionCell() {
    const cell = this.#selectionCell;
    const isIntact = !!cell && this.#selectionInput?.parentElement === cell;
    this.#forgetSelectionCell();

    if (isIntact) {
      cell.remove();
    }
  }

  // The grid owns the selection *policy* (`selectmode` / `selectwith`); the row owns its leading
  // selection cell, a `use-gridcell` (`mode="action"`) holding a native checkbox or radio, which it
  // inserts into its own light DOM. A morph or re-render can remove that cell, or reuse its element
  // for one of the author's cells, so the row checks it every time it looks again (a first render,
  // a grid re-initialization, any update and any change to its children) and builds a new one when
  // the one it made is gone, without ever removing an element the author rendered.
  reconcileSelectorCell() {
    const grid = this.closest("use-grid");
    const wantsColumn = grid?.injectsSelectionColumn ?? false;

    if (!wantsColumn) {
      this.#removeSelectionCell();
      this.#internals.states.delete("selection-column");
      return;
    }

    this.#internals.states.add("selection-column");

    const cell = this.#selectionCell;
    const input = this.#selectionInput;

    if (cell && input && (input.parentElement !== cell || cell.parentElement !== this)) {
      this.#forgetSelectionCell();
    }

    if (!this.#selectionCell) {
      const newCell = document.createElement("use-gridcell");
      const newInput = document.createElement("input");
      newCell.append(newInput);
      this.#selectionCell = newCell;
      this.#selectionInput = newInput;
    }

    const selectionInput = this.#selectionInput as HTMLInputElement;
    const type = grid?.isMultiSelect ? "checkbox" : "radio";
    if (selectionInput.type !== type) {
      selectionInput.type = type;
    }

    const selectionCell = this.#selectionCell as UseGridCell;
    this.#attributes.set(selectionCell, { [SELECTION_CELL_ATTRIBUTE]: "", mode: "action" });
    this.#attributes.set(selectionInput, { tabindex: "-1" });

    if (this.firstElementChild !== selectionCell) {
      this.prepend(selectionCell);
    }

    this.#syncSelectorCell();
  }

  #syncSelectorCell() {
    const cell = this.#selectionCell;
    const grid = this.closest("use-grid");
    const input = this.#selectionInput;
    if (!cell || !grid || !input) {
      return;
    }

    if (this.closest("use-gridhead")) {
      if (grid.isMultiSelect) {
        input.disabled = false;
        input.style.visibility = "";
        this.#attributes.set(input, {
          "aria-label": this.string("selectAllRows"),
          "aria-hidden": null,
          "aria-disabled": grid.disabled ? "true" : null,
          "aria-readonly": !grid.disabled && grid.readonly ? "true" : null,
        });
      } else {
        // Radio selection has no "select all"; this input is an inert, hidden spacer whose only
        // job is to size the header cell to match the radio column below it.
        input.disabled = true;
        input.style.visibility = "hidden";
        this.#attributes.set(input, {
          "aria-label": null,
          "aria-hidden": "true",
          "aria-disabled": null,
          "aria-readonly": null,
        });
      }
      return;
    }

    if (!grid.isMultiSelect) {
      input.name = grid.selectionGroupName;
    }

    const labelCell = Array.from(this.querySelectorAll<HTMLElement>("use-gridcell")).find(
      (candidate) => candidate !== cell,
    );
    const label = labelCell?.textContent?.trim();
    const disabled = grid.isRowDisabled(this) || grid.disabled;
    const readonly = !disabled && (this.readonly || grid.readonly);
    const index = Array.from(grid.querySelectorAll("use-gridbody use-gridrow")).indexOf(this);

    this.#attributes.set(input, {
      "aria-label": label
        ? this.string("selectRow", { label })
        : this.string("selectRowNumber", { index: index + 1 }),
      "aria-disabled": disabled ? "true" : null,
      "aria-readonly": readonly ? "true" : null,
    });

    if (input.checked !== this.selected) {
      input.checked = this.selected;
    }
  }

  #handleSlotChange() {
    this.reconcileSelectorCell();
    this.closest("use-grid")?.rowContentChanged();
  }

  #indicatorClones = new IndicatorClones();

  #indicator(indicator: "selected" | "deselected") {
    const grid = this.closest("use-grid");

    if (!grid || this.closest("use-gridhead") || grid.injectsSelectionColumn) {
      return nothing;
    }

    return (
      this.#indicatorClones.for(grid.indicatorSource(indicator)) ??
      html`<span part="${indicator}-indicator-default" aria-hidden="true"
        >${indicator === "selected" ? "✔" : "\u00a0"}</span
      >`
    );
  }

  render() {
    return html`
      <slot name="selected-indicator" part="selected-indicator"
        >${this.#indicator("selected")}</slot
      >
      <slot name="deselected-indicator" part="deselected-indicator"
        >${this.#indicator("deselected")}</slot
      >
      <slot @slotchange=${this.#handleSlotChange}></slot>
    `;
  }

  static styles = css`
    :host {
      display: flex;
    }
    :host(:is([disabled], [aria-disabled="true"])) {
      opacity: 0.5;
    }
    :host-context(use-grid:is(:not([selectmode]), [selectmode="none"]))
      :is([part="deselected-indicator"], [part="selected-indicator"]) {
      display: none;
    }
    :is([part="selected-indicator"], [part="deselected-indicator"]) {
      width: 1lh;
      height: 1lh;
    }
    [part="deselected-indicator"] {
      visibility: visible;
      display: initial;
    }
    [part="selected-indicator"] {
      visibility: hidden;
      display: none;
    }
    :host([selected]) [part="selected-indicator"] {
      visibility: visible;
      display: initial;
    }
    :host([selected]) [part="deselected-indicator"] {
      visibility: hidden;
      display: none;
    }
    /* When the selection control column is present (the row's selection-column state while it
       holds a selection cell), the checkbox/radio is the indicator — collapse the built-in
       indicator slots so an empty 1lh box doesn't render as a ghost column beside the control. */
    :host(:state(selection-column))
      :is([part="deselected-indicator"], [part="selected-indicator"]) {
      display: none;
    }
    ::slotted(use-gridcell) {
      flex: 1 1 0;
    }
    /* The selection-control column sizes to its checkbox/radio, not an equal share — so the column
       stays narrow without the theme layer. The theme adds padding and centering on top. */
    ::slotted(use-gridcell[data-usewc-selection-cell]) {
      flex: 0 0 auto;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-gridrow": UseGridRow;
  }
}
