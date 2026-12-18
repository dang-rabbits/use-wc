/**
 * Shows the value of a `use-select-panel-input`, the way a customizable `<select>` shows its picked
 * option in its `<selectedcontent>`. A pick replaces its content with a copy of the picked option,
 * and with nothing picked, the select panel puts its `placeholder` in it.
 *
 * It assigns itself to the `selectedcontent` slot unless it already has a `slot` or a `for`, so
 * placed directly inside a `use-select-panel-input` it shows in the default trigger without a `slot`
 * attribute:
 *
 * ```html
 * <use-select-panel-input name="person_id" placeholder="Choose a person">
 *   <use-selectedcontent></use-selectedcontent>
 *   <use-option value="1">Ada Lovelace</use-option>
 * </use-select-panel-input>
 * ```
 *
 * Inside the select panel's own `<button>`, which replaces the default trigger, it stays where it
 * is and the select panel fills it there:
 *
 * ```html
 * <use-select-panel-input name="person_id" placeholder="Choose a person">
 *   <button type="button">Bill to: <use-selectedcontent></use-selectedcontent></button>
 *   <use-option value="1">Ada Lovelace</use-option>
 * </use-select-panel-input>
 * ```
 *
 * With `for`, it shows the value of the select panel with that `id` from anywhere in the same
 * document or shadow root, such as the main button of a split button:
 *
 * ```html
 * <button type="button"><use-selectedcontent for="person"></use-selectedcontent></button>
 * ```
 *
 * It renders no shadow DOM and nothing of its own, so the page's styles for an option's markup
 * still reach the copy, and descendant selectors can restyle it for the field.
 *
 * @tag use-selectedcontent
 * @attr for - The `id` of the `use-select-panel-input` whose value it shows, from outside it.
 * @slot - The copy of the picked option, or the placeholder, which the select panel puts here.
 */
export class UseSelectedContent extends HTMLElement {
  static observedAttributes = ["for"];

  connectedCallback() {
    if (!this.hasAttribute("slot") && !this.hasAttribute("for")) {
      this.slot = "selectedcontent";
    }

    this.#announce();
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.#announce();
    }
  }

  #announce() {
    const id = this.getAttribute("for");

    if (!id) {
      return;
    }

    const root = this.getRootNode() as Document | ShadowRoot;
    root.getElementById?.(id)?.dispatchEvent(new Event("use-selectedcontent-connect"));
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
