import type { ReactiveController, ReactiveControllerHost } from "lit";
import { LightDomAttributesController } from "./light-dom-attributes-controller";

const UNAVAILABLE_OPTION_SELECTOR = `:is([hidden], [inert], [disabled], [aria-disabled="true"], [aria-hidden="true"])`;

export interface ActiveDescendantOptions {
  /** The element that keeps DOM focus and receives `aria-activedescendant`, such as a combobox input. */
  focusOwner: HTMLElement;
  /** The element the options live in. Pointer movement over it activates the option under the pointer. */
  container: HTMLElement;
  /** Returns every option in order, including ones that can't be activated right now. */
  getOptions: () => HTMLElement[];
  /** Whether an option can be activated. Defaults to skipping hidden, inert and disabled options. */
  isAvailable?: (option: HTMLElement) => boolean;
  /** Whether ArrowUp and ArrowDown wrap around the ends of the list. Defaults to `true`. */
  wrap?: boolean;
  /**
   * Whether Home and End move to the first and last option. Defaults to `true`; turn it off for an
   * editable combobox, where Home and End move the text cursor instead.
   */
  homeAndEnd?: boolean;
  /** Called after the active option changes, with the new option or `null`. */
  onActiveChange?: (option: HTMLElement | null) => void;
}

interface ActivatableOption extends HTMLElement {
  setActive?: (value: boolean) => void;
}

function isAvailableByDefault(option: HTMLElement) {
  if (option.matches(UNAVAILABLE_OPTION_SELECTOR)) {
    return false;
  }

  try {
    return !option.matches(":state(disabled)");
  } catch {
    return true;
  }
}

/**
 * Keyboard and pointer navigation for a list of options that never take DOM focus themselves:
 * focus stays on one element, the focus owner, and `aria-activedescendant` on it names the option
 * the user is on. This is the pattern for a listbox, a combobox popup, or a grid of choices; a menu
 * moves real focus onto its items instead (see `use-menu`).
 *
 * It handles ArrowUp and ArrowDown (wrapping by default), Home and End, activating the option
 * under the pointer, scrolling a keyboard-activated option into view, and marking the active
 * option: `use-option` gets its `active` custom state, and any other element gets a
 * `data-active` attribute to style.
 *
 * It does not choose, filter or select anything. The element using it decides what Enter, Space,
 * Escape and typing do, reading `activeOption` to find the option the user is on.
 *
 * The focus owner points at the active option with `ariaActiveDescendantElement`, so options need
 * no ids, and it can point from a shadow root out to its host's light DOM. The reference and
 * `data-active` are kept through `LightDomAttributesController`, so a morph or re-render that
 * strips them from the author's nodes doesn't lose the active option.
 *
 * Lit elements pass themselves as the host and the controller connects and disconnects with
 * them. Anything else, including plain scripts, calls `connect()` and `disconnect()` itself:
 *
 * ```ts
 * const navigation = new ActiveDescendantController(null, {
 *   focusOwner: input,
 *   container: list,
 *   getOptions: () => [...list.querySelectorAll('[role="option"]')],
 *   homeAndEnd: false,
 * });
 * navigation.connect();
 * ```
 */
export class ActiveDescendantController implements ReactiveController {
  #options: Required<Omit<ActiveDescendantOptions, "onActiveChange">> &
    Pick<ActiveDescendantOptions, "onActiveChange">;
  #activeOption: HTMLElement | null = null;
  #connected = false;
  #attributes = new LightDomAttributesController(null);

  constructor(host: ReactiveControllerHost | null, options: ActiveDescendantOptions) {
    this.#options = {
      isAvailable: isAvailableByDefault,
      wrap: true,
      homeAndEnd: true,
      ...options,
    };
    host?.addController(this);
  }

  hostConnected() {
    this.connect();
  }

  hostDisconnected() {
    this.disconnect();
  }

  connect() {
    if (this.#connected) {
      return;
    }

    this.#connected = true;
    this.#options.focusOwner.addEventListener("keydown", this.#handleKeyDown);
    this.#options.container.addEventListener("pointermove", this.#handlePointerMove);

    if (this.#activeOption) {
      this.#markActive(this.#activeOption, true);
      this.#pointFocusOwnerAt(this.#activeOption);
    }
  }

  disconnect() {
    if (!this.#connected) {
      return;
    }

    this.#connected = false;
    this.#options.focusOwner.removeEventListener("keydown", this.#handleKeyDown);
    this.#options.container.removeEventListener("pointermove", this.#handlePointerMove);
    this.#attributes.releaseAll();
  }

  /** Every option that can be activated right now, in order. */
  get availableOptions() {
    return this.#options.getOptions().filter((option) => this.#options.isAvailable(option));
  }

  get activeOption() {
    return this.#activeOption;
  }

  set activeOption(option: HTMLElement | null) {
    this.#setActiveOption(option, false);
  }

  first() {
    this.#setActiveOption(this.availableOptions.at(0) ?? null, true);
  }

  last() {
    this.#setActiveOption(this.availableOptions.at(-1) ?? null, true);
  }

  next() {
    const options = this.availableOptions;
    const index = this.#activeIndex(options);

    if (index === -1) {
      this.#setActiveOption(options.at(0) ?? null, true);
    } else if (index < options.length - 1) {
      this.#setActiveOption(options[index + 1], true);
    } else if (this.#options.wrap) {
      this.#setActiveOption(options.at(0) ?? null, true);
    }
  }

  previous() {
    const options = this.availableOptions;
    const index = this.#activeIndex(options);

    if (index === -1) {
      this.#setActiveOption(options.at(-1) ?? null, true);
    } else if (index > 0) {
      this.#setActiveOption(options[index - 1], true);
    } else if (this.#options.wrap) {
      this.#setActiveOption(options.at(-1) ?? null, true);
    }
  }

  /**
   * Clears the active option when it has left the list or can no longer be activated, such as
   * after the options were filtered or replaced. Call it whenever the options change.
   */
  sync() {
    if (this.#activeOption && !this.availableOptions.includes(this.#activeOption)) {
      this.#setActiveOption(null, false);
    }
  }

  #activeIndex(options: HTMLElement[]) {
    return this.#activeOption ? options.indexOf(this.#activeOption) : -1;
  }

  #setActiveOption(option: HTMLElement | null, scroll: boolean) {
    const previous = this.#activeOption as ActivatableOption | null;

    if (previous === option) {
      return;
    }

    if (previous) {
      this.#markActive(previous, false);
    }

    this.#activeOption = option;
    this.#pointFocusOwnerAt(option);

    if (option) {
      this.#markActive(option, true);

      if (scroll) {
        option.scrollIntoView({ block: "nearest" });
      }
    }

    this.#options.onActiveChange?.(option);
  }

  #markActive(option: ActivatableOption, value: boolean) {
    if (typeof option.setActive === "function") {
      option.setActive(value);
    } else if (value) {
      this.#attributes.set(option, { "data-active": "" });
    } else {
      this.#attributes.release(option);
    }
  }

  #pointFocusOwnerAt(option: HTMLElement | null) {
    const focusOwner = this.#options.focusOwner;

    if (option) {
      this.#attributes.setReferences(focusOwner, { ariaActiveDescendantElement: option });
    } else {
      this.#attributes.release(focusOwner);
      focusOwner.ariaActiveDescendantElement = null;
    }
  }

  #handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        this.next();
        break;
      case "ArrowUp":
        this.previous();
        break;
      case "Home":
        if (!this.#options.homeAndEnd) {
          return;
        }
        this.first();
        break;
      case "End":
        if (!this.#options.homeAndEnd) {
          return;
        }
        this.last();
        break;
      default:
        return;
    }

    event.preventDefault();
    event.stopPropagation();
  };

  #handlePointerMove = (event: PointerEvent) => {
    const target = event.target as Node;
    const option = this.availableOptions.find(
      (candidate) => candidate === target || candidate.contains(target),
    );

    if (option && option !== this.#activeOption) {
      this.#setActiveOption(option, false);
    }
  };
}
