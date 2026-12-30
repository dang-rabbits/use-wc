import { css, html, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { announce, focusedElement, modalAround } from "../../utils/announce";
import { ANNOUNCE_DELAYS } from "../../utils/announce-delays";
import { defaultedProperty } from "../../utils/defaulted-property";
import type { AnnounceUrgency } from "../use-announce/use-announce";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { UseToast } from "./use-toast";
import strings from "./use-toaster.strings.json";

const DEFAULT_MAX = 3;
const TICK_INTERVAL = 250;
const MINIMUM_TIME_AFTER_PAUSE = 1000;

interface ToastRecord {
  text: string;
  elapsed: number;
  order: number;
}

const records = new WeakMap<UseToast, ToastRecord>();
const pendingMessages: Record<AnnounceUrgency, Map<UseToast, string>> = {
  polite: new Map(),
  assertive: new Map(),
};
const pendingTimers: Partial<Record<AnnounceUrgency, number>> = {};
let lastOrder = 0;

function textOf(toast: UseToast) {
  return (toast.textContent ?? "").replace(/\s+/g, " ").trim();
}

function spokenText(toast: UseToast) {
  return toast.innerText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(", ");
}

/**
 * Announces a toast, which has to be rendered for its lines to be told apart, along with the others still waiting to be announced, since only the last of
 * several quick messages is read.
 */
function announceToast(toast: UseToast) {
  const text = spokenText(toast);

  if (!text) {
    return;
  }

  const urgency = toast.announceUrgency;
  const messages = pendingMessages[urgency];
  messages.set(toast, text);
  announce(Array.from(messages.values()).join(", "), { urgency, from: toast });
  window.clearTimeout(pendingTimers[urgency]);
  pendingTimers[urgency] = window.setTimeout(() => messages.clear(), ANNOUNCE_DELAYS[urgency]);
}

/**
 * Shows brief messages, such as "Invoice sent", stacked in a corner above the page. Toasts never
 * take focus; they're announced to screen reader users as they appear.
 *
 * From a script, import the `toast` function. It uses the page's `use-toaster`, or adds one:
 *
 * ```js
 * import { toast } from "use-wc";
 *
 * toast("Invoice sent", { tone: "success" });
 * toast("Couldn't save the invoice", { tone: "danger" });
 * toast("Invoice archived", { action: { label: "Undo", onClick: restore } });
 * ```
 *
 * From the server, such as a flash message after a redirect, render the toast in the page:
 *
 * ```html
 * <use-toaster>
 *   <use-toast>
 *     <use-pattern class="alert success"><p>Invoice sent</p></use-pattern>
 *   </use-toast>
 * </use-toaster>
 * ```
 *
 * Every toast's time stops while the pointer or focus is on any of them, while the page is hidden
 * and while a modal dialog covers them. When more than `max` are open, the newest show and the
 * others come back, with the time they had left, as those close.
 *
 * F6 moves focus to the newest toast, and Tab goes on to its actions. Pressing F6 again is left to
 * the browser. Escape closes the focused toast. Focus then goes to the next toast, or back to where
 * it was.
 *
 * An open modal `<dialog>` makes everything outside it inert, so `toast` shows its message in a
 * `use-toaster` inside that dialog, and moves it to the page's when the dialog closes.
 *
 * @slot - `use-toast` elements, oldest first.
 * @attr placement `"<block> <inline>"`, the block side `"start" | "end"` and the inline alignment
 * `"start" | "center" | "end"`: Where the toasts appear. Defaults to `"end end"`.
 * @attr max - How many toasts show at once. Defaults to 3.
 * @attr hotkey - The `KeyboardEvent.key` that moves focus to the newest toast, which should be a
 * function key so it can't be typed. Defaults to `F6`; an empty value turns it off.
 */
@customElement("use-toaster")
export class UseToaster extends LocalizedElement(UseLocaleElement, strings) {
  #internals = this.attachInternals();
  #attributes = new LightDomAttributesController(this);
  #observer = new MutationObserver(() => this.#update());
  #visible: UseToast[] = [];
  #returnFocus: HTMLElement | null = null;
  #ticker: number | undefined;

  @defaultedProperty("end end")
  declare placement: string;

  @defaultedProperty("F6")
  declare hotkey: string;

  @property({ type: Number })
  max: number | null = DEFAULT_MAX;

  constructor() {
    super();
    this.#internals.role = "region";
    this.addEventListener("close", this.#handleToastClose, { capture: true });
    this.addEventListener("show", this.#handleToastShow, { capture: true });
    this.addEventListener("focusin", this.#handleFocusIn);
    this.addEventListener("keydown", this.#handleKeyDown);
  }

  /** The toasts in the toaster that haven't closed, newest first. */
  get toasts(): UseToast[] {
    return this.#allToasts
      .filter((toast) => !toast.closed)
      .sort((first, second) => this.#orderOf(second) - this.#orderOf(first));
  }

  get #allToasts() {
    return Array.from(this.querySelectorAll("use-toast")).filter((toast) => !toast.isStaleCopy);
  }

  get #isCovered() {
    const modal = modalAround(this);
    return (modal ?? document).querySelector("dialog:modal") !== null;
  }

  get #isPaused() {
    return document.hidden || this.matches(":hover, :focus-within") || this.#isCovered;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#observer.observe(this, { childList: true, characterData: true, subtree: true });
    document.addEventListener("keydown", this.#handleHotkey);
    customElements.upgrade(this);
    this.#update();
  }

  disconnectedCallback() {
    this.#observer.disconnect();
    document.removeEventListener("keydown", this.#handleHotkey);
    window.clearInterval(this.#ticker);
    this.#ticker = undefined;
    this.#visible = [];
    this.#returnFocus = null;
    super.disconnectedCallback();
  }

  willUpdate() {
    this.#internals.ariaLabel = this.string("label");
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("max")) {
      this.#arrange();
    }
  }

  #orderOf(toast: UseToast) {
    return records.get(toast)?.order ?? Infinity;
  }

  #update() {
    const renewed: UseToast[] = [];

    for (const toast of this.#allToasts) {
      const record = records.get(toast);

      if (record?.text === textOf(toast)) {
        continue;
      }

      if (toast.closed) {
        toast.show();
      } else {
        this.#renew(toast);
        renewed.push(toast);
      }
    }

    this.#arrange();
    renewed.forEach((toast) => void this.#announce(toast));
  }

  async #announce(toast: UseToast) {
    await Promise.all([this.updateComplete, toast.updateComplete]);
    announceToast(toast);
  }

  #renew(toast: UseToast) {
    records.set(toast, { text: textOf(toast), elapsed: 0, order: ++lastOrder });
  }

  #arrange() {
    if (!this.isConnected) {
      return;
    }

    const toasts = this.toasts;
    const visible = toasts.slice(0, Math.max(1, this.max || DEFAULT_MAX));
    const focused = toasts.find((toast) => toast.matches(":focus-within"));

    if (focused && !visible.includes(focused)) {
      visible[visible.length - 1] = focused;
    }

    for (const toast of toasts) {
      toast.waiting = !visible.includes(toast);
    }

    const hasNewToast = visible.some((toast) => !this.#visible.includes(toast));
    this.#visible = visible;
    this.#present(hasNewToast);
  }

  #present(raise: boolean) {
    const isOpen = this.matches(":popover-open");

    if (this.#visible.length === 0) {
      window.clearInterval(this.#ticker);
      this.#ticker = undefined;

      if (isOpen) {
        this.hidePopover();
      }

      return;
    }

    if (isOpen && raise && !this.matches(":focus-within")) {
      this.hidePopover();
    }

    this.#attributes.set(this, { popover: "manual" });

    if (!this.matches(":popover-open")) {
      this.showPopover();
    }

    this.#ticker ??= window.setInterval(() => this.#tick(), TICK_INTERVAL);
  }

  #tick() {
    const isPaused = this.#isPaused;

    for (const toast of this.#visible) {
      const record = records.get(toast);

      if (!record) {
        continue;
      }

      const timeout = toast.timeout;

      if (isPaused) {
        record.elapsed = Math.max(0, Math.min(record.elapsed, timeout - MINIMUM_TIME_AFTER_PAUSE));
        continue;
      }

      record.elapsed += TICK_INTERVAL;

      if (record.elapsed >= timeout) {
        toast.close();
      }
    }

    this.#arrange();
  }

  #handleToastClose = (event: Event) => {
    if (!(event.target instanceof UseToast)) {
      return;
    }

    if (event.target.matches(":focus-within")) {
      this.#moveFocusFrom(event.target);
    }

    this.#arrange();
  };

  #handleToastShow = (event: Event) => {
    if (event.target instanceof UseToast) {
      this.#renew(event.target);
      this.#arrange();
      void this.#announce(event.target);
    }
  };

  #moveFocusFrom(toast: UseToast) {
    const usesKeyboard = focusedElement()?.matches(":focus-visible");
    const nextToast = usesKeyboard && this.#visible.find((candidate) => candidate !== toast);

    if (nextToast) {
      nextToast.focus();
    } else {
      this.#returnFocus?.focus({ preventScroll: true });
    }
  }

  #handleFocusIn = (event: FocusEvent) => {
    const previous = event.relatedTarget;

    if (!(previous instanceof Node && this.contains(previous))) {
      this.#returnFocus = previous instanceof HTMLElement ? previous : null;
    }
  };

  #handleKeyDown = (event: KeyboardEvent) => {
    const toast = this.#visible.find((candidate) => event.composedPath().includes(candidate));

    if (event.key === "Escape" && toast && !event.defaultPrevented) {
      event.preventDefault();
      event.stopPropagation();
      toast.close();
    }
  };

  #handleHotkey = (event: KeyboardEvent) => {
    const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
    const [newestToast] = this.#visible;

    if (
      event.defaultPrevented ||
      hasModifier ||
      event.key !== this.hotkey ||
      !newestToast ||
      this.#isCovered ||
      this.matches(":focus-within")
    ) {
      return;
    }

    event.preventDefault();
    const previous = focusedElement();
    newestToast.focus();
    this.#returnFocus = previous instanceof HTMLElement ? previous : null;
  };

  render() {
    return html`<slot></slot>`;
  }

  static styles = css`
    :host {
      position: fixed;
      inset: 0;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      inline-size: min(26rem, 100%);
      block-size: fit-content;
      max-block-size: 100%;
      margin-block: auto 0;
      margin-inline: auto 0;
      padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
        max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
      overflow: auto;
      border: 0;
      background: none;
      color: CanvasText;
      pointer-events: none;
    }

    :host(:not(:popover-open)) {
      display: none;
    }

    :host([placement^="start"]) {
      flex-direction: column-reverse;
      margin-block: 0 auto;
    }

    :host([placement$="start"]) {
      margin-inline: 0 auto;
    }

    :host([placement$="center"]) {
      margin-inline: auto;
    }

    ::slotted(*) {
      flex: none;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-toaster": UseToaster;
  }
}
