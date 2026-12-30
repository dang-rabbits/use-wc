import "../elements/use-announce/use-announce";
import type { AnnounceUrgency, UseAnnounce } from "../elements/use-announce/use-announce";

export interface AnnounceOptions {
  /** `polite`, the default, waits for the screen reader to finish; `assertive` interrupts it. */
  urgency?: AnnounceUrgency;
  /**
   * The element the message is about, used to find the modal dialog it's in. Defaults to the
   * focused element.
   */
  from?: Element | null;
}

const announcers = new WeakMap<Element, UseAnnounce>();

/** The focused element, looked up through shadow roots. */
export function focusedElement() {
  let focused = document.activeElement;

  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }

  return focused;
}

function renderedParent(node: Node): Node | null {
  const slot = node instanceof Element ? node.assignedSlot : null;
  return slot ?? (node instanceof ShadowRoot ? node.host : node.parentNode);
}

/** The closest open modal dialog around `node`, looked up through slots and shadow roots. */
export function modalAround(node: Node | null): Element | null {
  for (let current = node; current; current = renderedParent(current)) {
    if (current instanceof Element && current.matches("dialog:modal")) {
      return current;
    }
  }

  return null;
}

/** The open modal dialog around `from`, otherwise the last one in the page. */
export function openModal(from: Element | null): Element | null {
  return modalAround(from) ?? Array.from(document.querySelectorAll("dialog:modal")).at(-1) ?? null;
}

function announcerIn(container: Element) {
  let announcer = announcers.get(container);

  if (announcer?.parentNode !== container) {
    announcer = document.createElement("use-announce");
    announcers.set(container, announcer);
    container.append(announcer);
  }

  return announcer;
}

/**
 * Announces `message` to screen reader users through a `use-announce` shared by the whole page,
 * added to the end of `<body>` the first time it's needed. Returns a function that cancels the
 * message if it hasn't been announced yet.
 *
 * An open modal `<dialog>` makes everything outside it inert, live regions included, so the
 * message also goes to a `use-announce` in that dialog. Only one of the two can be heard, and if
 * the dialog closes before the message is announced, it's the page's.
 */
export function announce(
  message: string,
  { urgency = "polite", from = focusedElement() }: AnnounceOptions = {},
) {
  if (!message.trim()) {
    return () => {};
  }

  const modal = openModal(from);
  const containers = modal ? [document.body, modal] : [document.body];
  const cancels = containers.map((container) =>
    announcerIn(container).announce(message, { urgency }),
  );

  return () => cancels.forEach((cancel) => cancel());
}
