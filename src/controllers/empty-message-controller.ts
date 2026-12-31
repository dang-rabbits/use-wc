import type { ReactiveController, ReactiveControllerHost } from "lit";

const MESSAGE_SELECTOR = ':scope > [slot="empty"]';

export interface EmptyMessageOptions {
  /** The host's `ElementInternals`, for the `empty` custom state. */
  internals: ElementInternals;
  /** Returns every option in the list, including hidden and disabled ones. */
  getOptions: () => HTMLElement[];
  /** Returns the search box, which takes focus when the message goes away with focus inside it. */
  getSearch: () => HTMLElement | null;
}

/**
 * The message in a list's `empty` slot, shown while no option is visible: shared by
 * `use-select-panel-input` and `use-search-panel`.
 *
 * It reads the options and the message whenever it's asked and writes nothing to them, so a morph
 * or re-render can replace either. The host renders the slot while `shown` is `true`, and calls
 * `requestUpdate()` when its options or its `empty` slot change.
 */
export class EmptyMessageController implements ReactiveController {
  #host: ReactiveControllerHost & HTMLElement;
  #options: EmptyMessageOptions;

  constructor(host: ReactiveControllerHost & HTMLElement, options: EmptyMessageOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  hostUpdate() {
    if (this.empty) {
      this.#options.internals.states.add("empty");
    } else {
      this.#options.internals.states.delete("empty");
    }
  }

  hostUpdated() {
    if (!this.shown && this.#messages.some((message) => message.matches(":focus-within"))) {
      this.#options.getSearch()?.focus();
    }
  }

  /** Whether no option is visible. A disabled option is visible; one in a hidden group isn't. */
  get empty() {
    return !this.#options.getOptions().some((option) => {
      const hidden = option.closest("[hidden]");
      return !hidden || hidden.contains(this.#host);
    });
  }

  /** Whether there's a message and no option is visible. */
  get shown() {
    return this.#messages.length > 0 && this.empty;
  }

  /** The message's text, for announcing it. */
  get text() {
    return this.#messages
      .map((message) => message.textContent ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  get #messages() {
    return Array.from(this.#host.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR));
  }
}
