import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { defaultedProperty } from "../../utils/defaulted-property";

/**
 * How soon a message is announced: `polite` waits for the screen reader to finish what it's
 * saying, and `assertive` interrupts it.
 */
export type AnnounceUrgency = "polite" | "assertive";

const ANNOUNCE_DELAYS: Record<AnnounceUrgency, number> = { polite: 500, assertive: 100 };
const CLEAR_DELAY = 5000;

function normalizeWhitespace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * A visually hidden live region that announces status messages to screen reader users without
 * moving focus, such as "Draft saved" or a result count (WCAG 4.1.3, Status Messages).
 *
 * Set its text, from a script or from the server with a stream or a morph, and it's announced.
 * Text it already holds when it connects is announced too, such as a flash message in a
 * server-rendered page. Only the text is read, not the markup around it.
 *
 * ```html
 * <use-announce>Draft saved</use-announce>
 * ```
 *
 * From a script, `announce(message)` does the same without touching its text. To announce without
 * placing an element, import the `announce` function, which shares one for the whole page:
 *
 * ```js
 * import { announce } from "use-wc";
 *
 * announce("Draft saved");
 * announce("Couldn't save the draft", { urgency: "assertive" });
 * ```
 *
 * A message is announced once messages stop arriving, after half a second for `polite` and a tenth
 * of a second for `assertive`, and only the last one is read, so a burst doesn't cut itself off.
 * The two urgencies wait separately. Announcing the same message again reads it again, and a
 * message is cleared after five seconds, so it isn't left behind for someone reading through the
 * page.
 *
 * The text is never shown. When everyone needs to see the message, show it on the page as well.
 * An open modal `<dialog>` silences everything outside it, so place the element inside the dialog
 * for messages about it, or use the `announce` function, which does that itself.
 *
 * @slot - The message. It's announced, not rendered.
 * @attr urgency `"polite" | "assertive"`: `polite`, the default, waits for the screen reader to
 * finish; `assertive` interrupts it, for errors that can't wait.
 */
@customElement("use-announce")
export class UseAnnounce extends LitElement {
  @defaultedProperty("polite")
  declare urgency: AnnounceUrgency;

  @state()
  private messages: Record<AnnounceUrgency, string> = { polite: "", assertive: "" };

  #timers = new Map<AnnounceUrgency, number>();
  #announcedText = "";
  #textObserver = new MutationObserver(() => this.#announceText());

  connectedCallback() {
    super.connectedCallback();
    this.#textObserver.observe(this, { childList: true, characterData: true, subtree: true });

    if (normalizeWhitespace(this.textContent ?? "") !== this.#announcedText) {
      this.#announceText();
    }
  }

  disconnectedCallback() {
    this.#textObserver.disconnect();
    this.#timers.forEach((timer) => window.clearTimeout(timer));
    this.#timers.clear();
    this.messages = { polite: "", assertive: "" };
    super.disconnectedCallback();
  }

  /**
   * Announces `message`, replacing one of the same urgency that hasn't been announced yet. An
   * empty message does nothing. Returns a function that cancels the message if it's still waiting.
   */
  announce(message: string, { urgency = this.urgency }: { urgency?: AnnounceUrgency } = {}) {
    const text = normalizeWhitespace(message);

    if (!text) {
      return () => {};
    }

    this.#setMessage(urgency, "");
    const timer = this.#schedule(urgency, ANNOUNCE_DELAYS[urgency], () => {
      this.#setMessage(urgency, text);
      this.#schedule(urgency, CLEAR_DELAY, () => this.#setMessage(urgency, ""));
    });

    return () => {
      if (this.#timers.get(urgency) === timer) {
        window.clearTimeout(timer);
        this.#timers.delete(urgency);
      }
    };
  }

  #announceText() {
    this.#announcedText = normalizeWhitespace(this.textContent ?? "");
    this.announce(this.#announcedText);
  }

  #schedule(urgency: AnnounceUrgency, delay: number, callback: () => void) {
    window.clearTimeout(this.#timers.get(urgency));
    const timer = window.setTimeout(callback, delay);
    this.#timers.set(urgency, timer);
    return timer;
  }

  #setMessage(urgency: AnnounceUrgency, message: string) {
    this.messages = { ...this.messages, [urgency]: message };
  }

  render() {
    return html`
      <div role="status">${this.messages.polite}</div>
      <div role="alert">${this.messages.assertive}</div>
    `;
  }

  static styles = css`
    :host {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-announce": UseAnnounce;
  }
}
