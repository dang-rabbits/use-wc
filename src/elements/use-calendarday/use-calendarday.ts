import { LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";

/**
 * A helper component for customizing specific days within `use-calendar`.
 * Content placed inside this element will replace the default day number display.
 *
 * It places itself in the calendar's `date-{YYYY-MM-DD}` slot by setting its own `slot`, and sets
 * it again whenever something else changes or removes it, such as a morph or re-render of the
 * page that only knows the `date` the server rendered.
 *
 * @slot default - slot for custom day content (replaces the day number)
 */
@customElement("use-calendarday")
export class UseCalendarday extends LitElement {
  static get observedAttributes() {
    return [...super.observedAttributes, "slot"];
  }

  protected createRenderRoot() {
    return this;
  }

  @property()
  date!: string;

  get day() {
    return new Date(this.date).getUTCDate();
  }

  get #slotName() {
    return `date-${this.date}`;
  }

  #placeInSlot() {
    if (this.date && this.slot !== this.#slotName) {
      this.slot = this.#slotName;
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.#placeInSlot();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    super.attributeChangedCallback(name, oldValue, newValue);

    if (this.isConnected && (name === "slot" || name === "date")) {
      this.#placeInSlot();
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-calendarday": UseCalendarday;
  }
}
