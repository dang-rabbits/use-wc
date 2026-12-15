/**
 * Shows the value of the `use-select-panel` it's in, the way a customizable `<select>` shows its
 * picked option in its `<selectedcontent>`. A pick replaces its content with a copy of the picked
 * option, and with nothing picked, the select panel puts its `placeholder` in it.
 *
 * Placed directly inside a `use-select-panel`, it assigns itself to the panel's `selectedcontent`
 * slot, so it shows in the default trigger without a `slot` attribute:
 *
 * ```html
 * <use-select-panel name="person_id" placeholder="Choose a person">
 *   <use-selectedcontent></use-selectedcontent>
 *   <use-option value="1">Ada Lovelace</use-option>
 * </use-select-panel>
 * ```
 *
 * Inside a custom `<button slot="trigger">`, where an element can't be assigned to a slot of its
 * own, it stays where it is and the select panel fills it there:
 *
 * ```html
 * <use-select-panel name="person_id" placeholder="Choose a person">
 *   <button slot="trigger"><use-selectedcontent></use-selectedcontent></button>
 *   <use-option value="1">Ada Lovelace</use-option>
 * </use-select-panel>
 * ```
 *
 * It renders no shadow DOM and nothing of its own, so the page's styles for an option's markup
 * still reach the copy, and descendant selectors can restyle it for the field.
 *
 * @tag use-selectedcontent
 * @slot - The copy of the picked option, or the placeholder, which the select panel puts here.
 */
export class UseSelectedContent extends HTMLElement {
  connectedCallback() {
    if (!this.hasAttribute("slot") && this.parentElement?.localName === "use-select-panel") {
      this.slot = "selectedcontent";
    }
  }
}

if (!customElements.get("use-selectedcontent")) {
  customElements.define("use-selectedcontent", UseSelectedContent);
}

declare global {
  interface HTMLElementTagNameMap {
    "use-selectedcontent": UseSelectedContent;
  }
}
