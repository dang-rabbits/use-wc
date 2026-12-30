import "../elements/use-pattern/use-pattern";
import "../elements/use-toaster/use-toaster";
import type { AnnounceUrgency } from "../elements/use-announce/use-announce";
import { UsePattern } from "../elements/use-pattern/use-pattern";
import {
  SCRIPT_TOAST_ATTRIBUTE,
  type ToastDuration,
  type UseToast,
} from "../elements/use-toaster/use-toast";
import type { UseToaster } from "../elements/use-toaster/use-toaster";
import { focusedElement, openModal } from "./announce";

/** The `use-pattern.alert` tone a toast is shown in. */
export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastAction {
  /** The button's text. */
  label: string;
  /** Called when the button is pressed, before the toast closes. */
  onClick: (event: MouseEvent) => void;
}

export interface ToastOptions {
  /** The look of the message, neutral by default. The text has to carry the meaning on its own. */
  tone?: ToastTone;
  /**
   * Milliseconds before the toast closes, 6000 by default, or `none` to keep it until it's
   * dismissed, the default for the `danger` tone. A toast with an action always stays.
   */
  duration?: ToastDuration;
  /** A button shown below the message. */
  action?: ToastAction;
  /** How the toast is announced: `assertive` for the `danger` tone and `polite` otherwise. */
  urgency?: AnnounceUrgency;
  /**
   * The element the toast is about, used to find the modal dialog it's in. Defaults to the focused
   * element.
   */
  from?: Element | null;
}

const observedModals = new WeakSet<Element>();
const openToasts = new Set<UseToast>();

function pageToaster() {
  return Array.from(document.querySelectorAll("use-toaster")).find(
    (toaster) => !toaster.closest("dialog"),
  );
}

function createToaster(container: Element): UseToaster {
  const toaster = document.createElement("use-toaster");
  const page = pageToaster();

  if (page) {
    toaster.placement = page.placement;
    toaster.hotkey = page.hotkey;
    toaster.max = page.max;
    toaster.strings = page.strings;
  }

  container.append(toaster);
  return toaster;
}

function moveToastsWhenClosed(modal: Element) {
  if (observedModals.has(modal)) {
    return;
  }

  observedModals.add(modal);
  modal.addEventListener("close", (event) => {
    if (event.target === modal) {
      Array.from(openToasts)
        .filter((toast) => modal.contains(toast))
        .forEach((toast) => place(toast));
    }
  });
}

function place(toast: UseToast, from: Element | null = focusedElement()) {
  const modal = openModal(from);

  if (modal) {
    moveToastsWhenClosed(modal);
  }

  const toaster = modal ? modal.querySelector("use-toaster") : pageToaster();
  (toaster ?? createToaster(modal ?? document.body)).append(toast);
}

function createParagraph(text: string) {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}

function createContent(message: string | Node, { tone, action }: ToastOptions, toast: UseToast) {
  const pattern = message instanceof UsePattern ? message : document.createElement("use-pattern");

  if (pattern !== message) {
    pattern.classList.add("alert");
    pattern.append(typeof message === "string" ? createParagraph(message) : message);
  }

  if (tone) {
    pattern.classList.add(tone);
  }

  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", action.onClick);
    button.addEventListener("click", () => toast.close());
    const footer = document.createElement("footer");
    footer.append(button);
    pattern.append(footer);
  }

  return pattern;
}

/**
 * Shows `message` as a toast in the page's `use-toaster`, or in one added to the end of `<body>`
 * the first time it's needed. Returns the `use-toast`, which has a `close()` method and fires
 * `close`; close it rather than removing it, since a toast that a morph or re-render removes is put
 * back.
 *
 * A string is shown as text in a `use-pattern.alert`. Pass a node for more, such as a title or an
 * icon: a `use-pattern` is used as it is, and anything else goes inside the alert.
 *
 * An open modal `<dialog>` makes everything outside it inert, so the toast shows in a `use-toaster`
 * in that dialog. If the dialog closes first, the toast moves to the page's with the time it has
 * left.
 */
export function toast(message: string | Node, options: ToastOptions = {}): UseToast {
  const element = document.createElement("use-toast");
  element.setAttribute(SCRIPT_TOAST_ATTRIBUTE, "");
  element.duration = options.duration;
  element.urgency = options.urgency;
  element.append(createContent(message, options, element));
  element.handleRemoved = () => place(element);
  element.addEventListener("close", () => {
    openToasts.delete(element);
    element.remove();
  });

  openToasts.add(element);
  place(element, options.from);
  return element;
}
