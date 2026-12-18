export class UseGridBody extends HTMLElement {
  constructor() {
    super();
    const internals = this.attachInternals();
    internals.role = "rowgroup";
  }
}

customElements.define("use-gridbody", UseGridBody);

declare global {
  interface HTMLElementTagNameMap {
    "use-gridbody": UseGridBody;
  }
}
