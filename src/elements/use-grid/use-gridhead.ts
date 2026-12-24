export class UseGridHead extends HTMLElement {
  constructor() {
    super();
    const internals = this.attachInternals();
    internals.role = "rowgroup";
  }
}

customElements.define("use-gridhead", UseGridHead);

declare global {
  interface HTMLElementTagNameMap {
    "use-gridhead": UseGridHead;
  }
}
