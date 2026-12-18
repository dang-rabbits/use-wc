const followedClicks = new WeakSet<Event>();

/**
 * The `use-pick` event `use-search-panel` and `use-select-panel-input` fire on the chosen option.
 * It bubbles, is composed and is cancelable, and it carries the modifier keys held on the Enter
 * key press or the click that chose the option, so a handler can open a link in a new tab on
 * Cmd/Ctrl+Enter.
 */
export class UsePickEvent extends Event {
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;

  constructor(trigger?: KeyboardEvent | MouseEvent | null) {
    super("use-pick", { bubbles: true, composed: true, cancelable: true });
    this.altKey = trigger?.altKey ?? false;
    this.ctrlKey = trigger?.ctrlKey ?? false;
    this.metaKey = trigger?.metaKey ?? false;
    this.shiftKey = trigger?.shiftKey ?? false;
  }
}

/** Whether `event` is a click that `followOptionLink` dispatched, which isn't a new pick. */
export function isFollowedClick(event: Event) {
  return followedClicks.has(event);
}

/**
 * Follows the first `a[href]` inside `option` after an uncanceled `pick`, by clicking it with the
 * pick's modifier keys. A click that already landed on that link is left to the browser.
 */
export function followOptionLink(
  option: HTMLElement,
  pick: UsePickEvent,
  trigger?: KeyboardEvent | MouseEvent | null,
) {
  const link = option.querySelector<HTMLAnchorElement>("a[href]");

  if (!link || (trigger instanceof MouseEvent && trigger.composedPath().includes(link))) {
    return;
  }

  const click = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    altKey: pick.altKey,
    ctrlKey: pick.ctrlKey,
    metaKey: pick.metaKey,
    shiftKey: pick.shiftKey,
  });
  followedClicks.add(click);
  link.dispatchEvent(click);
}
