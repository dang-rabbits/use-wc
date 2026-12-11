import { LitElement } from "lit";
import { customElement } from "lit/decorators.js";

/**
 * Groups adjacent controls — buttons and text-style inputs alike — into one visual unit: shared
 * borders between touching children, rounded corners only on the two outer ends, and a hovered
 * or focused child's border lifted above its neighbors so the whole border reads clearly.
 *
 * `use-control-set` renders no shadow DOM and no template of its own — it exists only as a
 * dedicated tag for `theme/control-set.css` to style, the same way `use-layout` is a bare
 * primitive rather than a specific look. A classic split button is a text button followed by an
 * icon-only trigger for a `use-menu`:
 *
 * ```html
 * <use-control-set>
 *   <button type="button">Save</button>
 *   <button type="button" popovertarget="save-options" aria-label="More save options">
 *     <use-caret></use-caret>
 *   </button>
 * </use-control-set>
 * <use-menu id="save-options" popover aria-label="More save options">
 *   <button role="menuitem">Save as&hellip;</button>
 * </use-menu>
 * ```
 *
 * A search box with an attached submit button follows the same shape, mixing a text input with a
 * button:
 *
 * ```html
 * <use-control-set>
 *   <input type="search" placeholder="Search" />
 *   <button type="submit">Go</button>
 * </use-control-set>
 * ```
 *
 * A child is a `<button>`, anything wearing `.appearance-button`, an `<input>` (other than a
 * checkbox/radio/range/file), a `<select>`, a `<textarea>`, or anything wearing
 * `.appearance-input` — see `theme/control-set.css` for exactly which selectors read which
 * radius/border tokens. A plain `span` renders as a static text cell between controls.
 *
 * Pagination follows the same shape, with `a.appearance-button` links and `aria-current="page"`
 * holding the current page in its pressed look:
 *
 * ```html
 * <nav aria-label="Pagination">
 *   <use-control-set>
 *     <a class="appearance-button" href="?page=1">1</a>
 *     <a class="appearance-button" href="?page=2" aria-current="page">2</a>
 *     <span aria-hidden="true">&hellip;</span>
 *     <a class="appearance-button" href="?page=10">10</a>
 *   </use-control-set>
 * </nav>
 * ```
 *
 * A formatting toolbar works the same way with toggle buttons: `aria-pressed="true"` (or `"mixed"`,
 * for a selection it only partly covers) holds a format that's on in its pressed look.
 *
 * A `label.appearance-button` wrapping a radio is a button-styled choice: the radio is clipped
 * out of sight but stays focusable, and a checked radio holds its label in the pressed look. A set
 * of them is a radio group that holds a form value, keeps one choice selected, and moves the
 * selection with the arrow keys, with no script.
 *
 * The `segmented` class turns a set into a segmented control: a sunken track whose selected
 * segment is raised as a thumb (see `theme/control-set-segmented.css`). Radio labels are the
 * native form:
 *
 * ```html
 * <fieldset>
 *   <legend>View</legend>
 *   <use-control-set class="segmented">
 *     <label class="appearance-button"><input type="radio" name="view" value="list" checked /> List</label>
 *     <label class="appearance-button"><input type="radio" name="view" value="board" /> Board</label>
 *   </use-control-set>
 * </fieldset>
 * ```
 *
 * Buttons with `aria-pressed` or links with `aria-current` work as segments too, when a script or
 * the URL decides which one is selected. Adding `small` to the set (`class="segmented small"`)
 * sizes every segment and the track like a small button, and adding `primary` or `danger` fills
 * the selected thumb with that button variant's colors. An icon-only segment squares itself — a
 * button with an `aria-label`, or a label whose radio carries the `aria-label`.
 *
 * How the touching sides render is themeable rather than fixed: `--usewc-layout-control-set-gap`
 * (default: a negative overlap equal to the child's own border, for a seamless merged line) and
 * `--usewc-effect-control-set-border-radius-sequential` (default: `0`, for square touching
 * corners) can both be overridden to tune how tightly the seam reads.
 *
 * A set holding any shadowed button (every variant but `clear` and `auxiliary`) casts one outset
 * shadow from the set itself, tinted by its most prominent button (primary, then danger, then
 * base) and shaped by the same `--usewc-effect-button-shadow-outset-*` geometry tokens a lone
 * button reads, so per-child shadows don't overlap at the seams.
 *
 * @slot - The grouped controls.
 */
@customElement("use-control-set")
export class UseControlSet extends LitElement {
  createRenderRoot() {
    return this;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-control-set": UseControlSet;
  }
}
