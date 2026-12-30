import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { tabbable } from "tabbable";
import type { AnnounceUrgency } from "../use-announce/use-announce";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import strings from "./use-toaster.strings.json";

const DEFAULT_DURATION = 6000;

/** Milliseconds before a toast closes, or `none` to keep it until it's dismissed. */
export type ToastDuration = number | "none";

/**
 * Marks a toast added by the `toast` function, so a copy of it, such as the one in Turbo's page
 * cache or htmx's history, can be told apart from the toast itself.
 */
export const SCRIPT_TOAST_ATTRIBUTE = "data-script-toast";

const durationConverter = {
  fromAttribute(value: string | null): ToastDuration | undefined {
    if (value === "none") {
      return value;
    }

    const duration = value?.trim() ? Number(value) : Number.NaN;
    return Number.isFinite(duration) && duration >= 0 ? duration : undefined;
  },
};

/**
 * One message in a `use-toaster`, which times, stacks and announces it. Put a `use-pattern.alert`
 * inside for the design system's look:
 *
 * ```html
 * <use-toaster>
 *   <use-toast>
 *     <use-pattern class="alert success"><p>Invoice sent</p></use-pattern>
 *   </use-toast>
 * </use-toaster>
 * ```
 *
 * It closes after six seconds. A toast with a button, link or other control in it stays until it's
 * dismissed, whatever its `duration`, so there's always time to reach it (WCAG 2.2.1, Timing
 * Adjustable). So does one holding a `use-pattern.danger`, unless it has a `duration`.
 *
 * Closing a toast hides it and leaves the element in the page. It shows again when its text
 * changes, such as when a morph brings the next flash message.
 *
 * @slot - The message and any actions.
 * @slot close-icon - The close button's icon.
 * @csspart base - The box around the message and the close button, focused by the toaster's hotkey.
 * @csspart message - The slot holding the message.
 * @csspart close - The close button.
 * @cssState closed - The toast has closed.
 * @cssState waiting - The toast is hidden until there's room for it.
 * @fires close - The toast closed, whether it was dismissed, timed out or closed from a script.
 * @fires show - The toast showed again after closing.
 * @attr duration `<milliseconds> | "none"`: How long the toast stays. Defaults to 6000, or `none`
 * for a `use-pattern.danger`.
 * @attr urgency `"polite" | "assertive"`: How the toast is announced. Defaults to `assertive` for a
 * `use-pattern.danger` and `polite` otherwise.
 */
@customElement("use-toast")
export class UseToast extends LocalizedElement(UseLocaleElement, strings) {
  static localeRoot = "use-toaster";

  #internals = this.attachInternals();
  #closed = false;

  @property({ converter: durationConverter })
  duration?: ToastDuration;

  @property()
  urgency?: AnnounceUrgency;

  /**
   * Called when the toast is taken out of the page without being closed.
   * @internal
   */
  handleRemoved?: () => void;

  /** Whether the toast has closed. */
  get closed() {
    return this.#closed;
  }

  /**
   * Whether this is a copy of a toast added by the `toast` function, whose actions don't work.
   * @internal
   */
  get isStaleCopy() {
    return this.hasAttribute(SCRIPT_TOAST_ATTRIBUTE) && !this.handleRemoved;
  }

  /**
   * Whether the toast is hidden until there's room for it. Set by the toaster.
   * @internal
   */
  get waiting() {
    return this.#internals.states.has("waiting");
  }

  set waiting(waiting: boolean) {
    this.#toggleState("waiting", waiting);
  }

  /**
   * Milliseconds the toast stays, `Infinity` when it stays until it's dismissed.
   * @internal
   */
  get timeout(): number {
    if (this.duration === "none" || this.#hasControls) {
      return Infinity;
    }

    return this.duration ?? (this.#isDanger ? Infinity : DEFAULT_DURATION);
  }

  /** @internal */
  get announceUrgency(): AnnounceUrgency {
    return this.urgency ?? (this.#isDanger ? "assertive" : "polite");
  }

  get #hasControls() {
    return Array.from(this.children).some(
      (child) =>
        tabbable(child, { displayCheck: "none", getShadowRoot: true, includeContainer: true })
          .length > 0,
    );
  }

  get #isDanger() {
    return this.querySelector("use-pattern.danger") !== null;
  }

  connectedCallback() {
    super.connectedCallback();

    if (this.isStaleCopy) {
      this.remove();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    queueMicrotask(() => {
      if (!this.isConnected && !this.#closed) {
        this.handleRemoved?.();
      }
    });
  }

  /** Closes the toast. */
  close() {
    if (this.#closed) {
      return;
    }

    this.#closed = true;
    this.dispatchEvent(new Event("close"));
    this.#toggleState("closed", this.#closed);
  }

  /** Shows the toast again after it closed. */
  show() {
    if (!this.#closed) {
      return;
    }

    this.#closed = false;
    this.#toggleState("closed", false);
    this.dispatchEvent(new Event("show"));
  }

  /** Moves focus to the toast, so its message is read and Tab reaches its actions. */
  focus(options?: FocusOptions) {
    this.renderRoot.querySelector<HTMLElement>("[part=base]")?.focus(options);
  }

  #toggleState(state: string, enabled: boolean) {
    if (enabled) {
      this.#internals.states.add(state);
    } else {
      this.#internals.states.delete(state);
    }
  }

  render() {
    return html`
      <div part="base" role="group" aria-labelledby="message" tabindex="-1">
        <slot part="message" id="message"></slot>
        <button
          part="close"
          type="button"
          aria-label=${this.string("close")}
          @click=${() => this.close()}
        >
          <slot name="close-icon">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="m4 4 8 8m0-8-8 8" fill="none" stroke="currentColor" stroke-width="1.5" />
            </svg>
          </slot>
        </button>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
      pointer-events: auto;
    }

    :host([hidden]),
    :host(:state(closed)),
    :host(:state(waiting)) {
      display: none;
    }

    [part="base"] {
      display: grid;
      padding: 0.75rem;
      border: 1px solid;
      background: Canvas;
      color: CanvasText;
    }

    [part="message"] {
      display: block;
      grid-area: 1 / 1;
      min-inline-size: 0;
      padding-inline-end: 2rem;
      overflow-wrap: anywhere;
    }

    [part="close"] {
      display: grid;
      place-items: center;
      grid-area: 1 / 1;
      place-self: start end;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      padding: 0;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-toast": UseToast;
  }
}
