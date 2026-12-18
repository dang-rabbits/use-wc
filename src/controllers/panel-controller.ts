import type { ReactiveController, ReactiveControllerHost } from "lit";
import { createFocusTrap } from "focus-trap";
import type { FocusTrap } from "focus-trap";
import { AnchorController } from "./anchor-controller";
import { LightDomAttributesController } from "./light-dom-attributes-controller";

export interface PanelOptions {
  /** The host's `ElementInternals`, for the anchored state and the `open` custom state. */
  internals: ElementInternals;
  /** The prefix for the generated `anchor-name`, such as `--usewc-search-panel`. */
  anchorPrefix: string;
  /** The `popover="auto"` element with `role="dialog"`. */
  panel: HTMLElement;
  /** The search box, first in the panel. */
  search: HTMLInputElement;
  /** The listbox in the panel, scrolled back to the top whenever the panel opens. */
  listbox: HTMLElement;
  /** The trigger the host renders, used when no `<button>` child replaces it. */
  defaultTrigger: HTMLButtonElement;
  /** Whether the host is disabled, directly or by a disabled `fieldset`. */
  isDisabled: () => boolean;
  /** Called on every change to the search text, so the host can fire `search`. */
  onSearch: () => void;
  /** Called with the key press when Enter is pressed in the search box. */
  onSearchEnter?: (event: KeyboardEvent) => void;
  /** Called just before the panel opens. */
  onBeforeOpen?: () => void;
  /** Called after the panel opens or closes. */
  onOpenChange?: (open: boolean) => void;
}

const TRIGGER_SELECTOR = ':scope > :is(button:not([slot]), button[slot="trigger"])';

function typesCharacter(event: KeyboardEvent) {
  return (
    event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey
  );
}

/**
 * A button that opens an anchored panel holding a search box, optional controls in a `tabs` slot,
 * and a listbox: the shared shape of `use-select-panel-input` and `use-search-panel`.
 *
 * **Trigger.** The first `<button>` child of the host replaces the default trigger; it gets
 * `slot="trigger"`, `aria-haspopup="dialog"` and `aria-expanded`, and is disabled while the host
 * is. Those attributes are kept by a `LightDomAttributesController`, so they come back when a
 * morph or re-render strips them, and the button's own are put back when it stops being the
 * trigger. A click toggles the panel, ArrowDown or ArrowUp opens it, and typing a character opens it
 * with that character in the search box. Call `triggersChanged()` when the host's children change.
 *
 * **Panel.** A popover anchored below whatever opened it. Escape or a click outside closes it, and
 * focus returns to the button that opened it. While it's open, focus is trapped in it, and Tab
 * and Shift+Tab go round the search box and each tabbable control in the `tabs` slot. The listbox
 * is never a stop: the search box keeps focus and moves through the options.
 *
 * **Search.** Every change to the search text calls `onSearch`, with the search box's own `input`
 * and `change` events kept inside the host. Escape empties the search box when it holds text, and
 * closes the panel when it's empty.
 *
 * **Commands.** `--toggle`, `--show` and `--hide` invoker commands open and close the panel,
 * anchored below the button that sent them.
 */
export class PanelController implements ReactiveController {
  #host: ReactiveControllerHost & HTMLElement;
  #options: PanelOptions;
  #anchor: AnchorController;
  #attributes: LightDomAttributesController;
  #trap: FocusTrap;
  #customTrigger: HTMLElement | null = null;
  #disabledCustomTrigger = false;
  #source: HTMLElement | null = null;
  #pressedWhileOpen: EventTarget[] = [];
  #typedWhileClosed = false;
  #open = false;
  #connected = false;

  constructor(host: ReactiveControllerHost & HTMLElement, options: PanelOptions) {
    this.#host = host;
    this.#options = options;
    this.#anchor = new AnchorController(
      host,
      options.internals,
      options.anchorPrefix,
      options.panel,
    );
    this.#attributes = new LightDomAttributesController(host);
    this.#trap = createFocusTrap(options.panel, {
      initialFocus: () => options.search,
      fallbackFocus: () => options.panel,
      delayInitialFocus: false,
      escapeDeactivates: false,
      clickOutsideDeactivates: true,
      returnFocusOnDeactivate: false,
      preventScroll: true,
      tabbableOptions: { getShadowRoot: true },
    });
    host.addController(this);
  }

  hostConnected() {
    if (this.#connected) {
      return;
    }

    this.#connected = true;
    const { panel, search, defaultTrigger } = this.#options;
    this.#host.addEventListener("command", this.#handleCommand as EventListener);
    this.#host.addEventListener("click", this.#handleHostClick);
    document.addEventListener("pointerdown", this.#handleDocumentPointerDown, true);
    defaultTrigger.addEventListener("click", this.#handleTriggerClick);
    defaultTrigger.addEventListener("keydown", this.#handleTriggerKeyDown);
    panel.addEventListener("beforetoggle", this.#handleBeforeToggle as EventListener);
    panel.addEventListener("toggle", this.#handleToggle as EventListener);
    search.addEventListener("input", this.#handleSearchInput);
    search.addEventListener("change", this.#handleSearchChange);
    search.addEventListener("keydown", this.#handleSearchKeyDown);
    this.triggersChanged();
  }

  hostDisconnected() {
    if (!this.#connected) {
      return;
    }

    this.#connected = false;
    const { panel, search, defaultTrigger } = this.#options;
    this.#host.removeEventListener("command", this.#handleCommand as EventListener);
    this.#host.removeEventListener("click", this.#handleHostClick);
    document.removeEventListener("pointerdown", this.#handleDocumentPointerDown, true);
    defaultTrigger.removeEventListener("click", this.#handleTriggerClick);
    defaultTrigger.removeEventListener("keydown", this.#handleTriggerKeyDown);
    panel.removeEventListener("beforetoggle", this.#handleBeforeToggle as EventListener);
    panel.removeEventListener("toggle", this.#handleToggle as EventListener);
    search.removeEventListener("input", this.#handleSearchInput);
    search.removeEventListener("change", this.#handleSearchChange);
    search.removeEventListener("keydown", this.#handleSearchKeyDown);
    this.#trap.deactivate();
    this.#detachCustomTrigger();
  }

  /** Whether the panel is showing. */
  get open() {
    return this.#open;
  }

  /** The button that opens the panel: the first `<button>` child, or the default trigger. */
  get trigger(): HTMLElement {
    return this.#customTrigger ?? this.#options.defaultTrigger;
  }

  /** The `<button>` child that replaced the default trigger, or `null`. */
  get customTrigger() {
    return this.#customTrigger;
  }

  /** Opens the panel, anchored below `source`, or below the trigger. */
  show(source: HTMLElement | null = this.trigger) {
    const panel = this.#options.panel;

    if (this.#options.isDisabled() || panel.matches(":popover-open")) {
      return;
    }

    this.#source = source;
    this.#anchor.anchorElement = source === this.#options.defaultTrigger ? source : null;
    panel.showPopover({ source: source ?? undefined });
  }

  /** Closes the panel, returning focus to the button that opened it if focus was inside. */
  hide() {
    const panel = this.#options.panel;

    if (!panel.matches(":popover-open")) {
      return;
    }

    const focusInPanel = this.#focusInPanel();
    panel.hidePopover();

    if (focusInPanel) {
      this.#returnFocus();
    }
  }

  /** Opens the panel from `source`, or closes it, ignoring the press that just light-dismissed it. */
  toggle(source: HTMLElement | null = this.trigger) {
    const pressedWhileOpen = this.#pressedWhileOpen;
    this.#pressedWhileOpen = [];

    if (this.#options.panel.matches(":popover-open")) {
      this.hide();
    } else if (!source || !pressedWhileOpen.includes(source)) {
      this.show(source);
    }
  }

  /** Finds the `<button>` child that replaces the default trigger. Call it when the children change. */
  triggersChanged() {
    const trigger = this.#host.querySelector<HTMLElement>(TRIGGER_SELECTOR);

    if (trigger !== this.#customTrigger) {
      this.#detachCustomTrigger();
      this.#customTrigger = trigger;
      trigger?.addEventListener("click", this.#handleTriggerClick);
      trigger?.addEventListener("keydown", this.#handleTriggerKeyDown);
    }

    if (trigger) {
      this.#attributes.set(trigger, {
        slot: "trigger",
        "aria-haspopup": "dialog",
        "aria-expanded": String(this.#open),
      });
      this.syncDisabled();
    }
  }

  /** Disables the replacing `<button>` while the host is disabled, and closes the panel. */
  syncDisabled() {
    const disabled = this.#options.isDisabled();
    const trigger = this.#customTrigger;

    if (trigger && disabled && (this.#disabledCustomTrigger || !trigger.hasAttribute("disabled"))) {
      this.#attributes.set(trigger, { disabled: "" });
      this.#disabledCustomTrigger = true;
    } else if (trigger && !disabled && this.#disabledCustomTrigger) {
      this.#attributes.set(trigger, { disabled: null });
      this.#disabledCustomTrigger = false;
    }

    if (disabled) {
      this.hide();
    }
  }

  #detachCustomTrigger() {
    const trigger = this.#customTrigger;

    if (!trigger) {
      return;
    }

    trigger.removeEventListener("click", this.#handleTriggerClick);
    trigger.removeEventListener("keydown", this.#handleTriggerKeyDown);
    this.#attributes.release(trigger);
    this.#disabledCustomTrigger = false;
    this.#customTrigger = null;
  }

  #returnFocus() {
    (this.#source ?? this.trigger).focus();
  }

  #focusInPanel() {
    const focusedInShadow = this.#host.shadowRoot?.activeElement;

    if (focusedInShadow && this.#options.panel.contains(focusedInShadow)) {
      return true;
    }

    const focused = document.activeElement;
    return Boolean(
      focused &&
      focused !== this.#host &&
      this.#host.contains(focused) &&
      !this.#customTrigger?.contains(focused),
    );
  }

  #handleCommand = (event: Event & { command?: string; source?: Element | null }) => {
    const source = event.source instanceof HTMLElement ? event.source : this.trigger;

    switch (event.command) {
      case "--toggle":
        this.toggle(source);
        break;
      case "--show":
        this.show(source);
        break;
      case "--hide":
        this.hide();
        break;
    }
  };

  #handleHostClick = (event: MouseEvent) => {
    if (event.composedPath()[0] === this.#host) {
      this.trigger.focus();
    }
  };

  #handleDocumentPointerDown = (event: PointerEvent) => {
    this.#pressedWhileOpen = this.#options.panel.matches(":popover-open")
      ? event.composedPath()
      : [];
  };

  #handleTriggerClick = (event: MouseEvent) => {
    event.preventDefault();
    this.toggle(this.trigger);
  };

  #handleTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      this.show();
      return;
    }

    if (typesCharacter(event) && !this.#options.isDisabled()) {
      event.preventDefault();
      this.#typeahead(event.key);
    }
  };

  #typeahead(character: string) {
    const search = this.#options.search;

    if (this.#options.panel.matches(":popover-open")) {
      search.value += character;
    } else {
      search.value = character;
      this.#typedWhileClosed = true;
      this.show();
    }

    this.#options.onSearch();
  }

  #handleBeforeToggle = (event: ToggleEvent) => {
    if (event.newState === "open") {
      this.#options.listbox.scrollTop = 0;
      this.#options.onBeforeOpen?.();
    }
  };

  #handleToggle = (event: ToggleEvent) => {
    const open = event.newState === "open";
    const search = this.#options.search;
    this.#open = open;
    this.#setOpenState(open);

    if (this.#customTrigger) {
      this.#attributes.set(this.#customTrigger, { "aria-expanded": String(open) });
    }

    if (open) {
      this.#trap.activate();
      search.focus();

      if (this.#typedWhileClosed) {
        this.#typedWhileClosed = false;
        search.setSelectionRange(search.value.length, search.value.length);
      } else {
        search.select();
      }

      this.#options.onOpenChange?.(true);
      return;
    }

    const focusInPanel = this.#focusInPanel();
    this.#trap.deactivate();
    const focusLeftPage = document.activeElement === document.body || !document.activeElement;

    if (focusLeftPage || focusInPanel) {
      this.#returnFocus();
    }

    this.#options.onOpenChange?.(false);
  };

  #setOpenState(open: boolean) {
    if (open) {
      this.#options.internals.states.add("open");
    } else {
      this.#options.internals.states.delete("open");
    }
  }

  #handleSearchInput = (event: Event) => {
    event.stopPropagation();
    this.#options.onSearch();
  };

  #handleSearchChange = (event: Event) => {
    event.stopPropagation();
  };

  #handleSearchKeyDown = (event: KeyboardEvent) => {
    const search = this.#options.search;

    switch (event.key) {
      case "Enter":
        event.preventDefault();
        this.#options.onSearchEnter?.(event);
        break;
      case "Escape":
        if (search.value) {
          event.preventDefault();
          event.stopPropagation();
          search.value = "";
          this.#options.onSearch();
        }
        break;
    }
  };
}
