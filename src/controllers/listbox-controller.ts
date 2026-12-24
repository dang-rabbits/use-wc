import type { ReactiveController, ReactiveControllerHost } from "lit";
import { ActiveDescendantController } from "./active-descendant-controller";
import { isFollowedClick } from "../utils/use-pick-event";

export interface ListboxOptions {
  /** The `role="listbox"` element around the options. It never takes focus. */
  listbox: HTMLElement;
  /** The element that keeps focus and owns `aria-activedescendant`, such as a combobox's search box. */
  focusOwner: HTMLElement;
  /** Returns every option in order, including ones that can't be activated right now. */
  getOptions: () => HTMLElement[];
  /** Called with the option and the click when a click chooses an option. */
  onPick: (option: HTMLElement, click: MouseEvent) => void;
}

/**
 * A listbox driven from an element outside it, such as the search box of `use-select-panel-input`
 * and `use-search-panel`. Focus stays on that element while `aria-activedescendant` on it names
 * the option the user is on, so the options never take focus or join the tab order.
 *
 * ArrowDown and ArrowUp pressed in the focus owner move through the options, wrapping at the ends,
 * while Home and End are left to its text. Moving the pointer over an option makes it active, and
 * a click calls `onPick` with it without taking focus from the focus owner. The host decides what
 * choosing does, and picks the active option on Enter itself.
 *
 * It owns no state about what's picked or selected. Call `optionsChanged()` whenever the options
 * are added, removed, hidden or disabled; it makes the first available option active.
 */
export class ListboxController implements ReactiveController {
  #options: ListboxOptions;
  #navigation: ActiveDescendantController;
  #connected = false;

  constructor(host: ReactiveControllerHost | null, options: ListboxOptions) {
    this.#options = options;
    this.#navigation = new ActiveDescendantController(null, {
      focusOwner: options.focusOwner,
      container: options.listbox,
      getOptions: options.getOptions,
      wrap: true,
      homeAndEnd: false,
    });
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
    const listbox = this.#options.listbox;
    listbox.addEventListener("click", this.#handleClick);
    listbox.addEventListener("mousedown", this.#handleMouseDown);
    this.#navigation.connect();
  }

  disconnect() {
    if (!this.#connected) {
      return;
    }

    this.#connected = false;
    const listbox = this.#options.listbox;
    listbox.removeEventListener("click", this.#handleClick);
    listbox.removeEventListener("mousedown", this.#handleMouseDown);
    this.#navigation.disconnect();
  }

  /** Every option that can be activated right now, in order. */
  get availableOptions() {
    return this.#navigation.availableOptions;
  }

  /** The option the user is on, or `null`. */
  get activeOption() {
    return this.#navigation.activeOption;
  }

  set activeOption(option: HTMLElement | null) {
    this.#navigation.activeOption = option;
  }

  /** Makes the first available option active. Call it whenever the options change. */
  optionsChanged() {
    this.activeOption = this.availableOptions.at(0) ?? null;
  }

  #handleMouseDown = (event: MouseEvent) => {
    event.preventDefault();
  };

  #handleClick = (event: MouseEvent) => {
    if (isFollowedClick(event)) {
      return;
    }

    const path = event.composedPath();
    const option = this.availableOptions.find((candidate) => path.includes(candidate));

    if (option) {
      this.activeOption = option;
      this.#options.onPick(option, event);
    }
  };
}
