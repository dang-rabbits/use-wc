import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import type { UseToaster } from "./use-toaster";
import "./use-toaster";
import { toast } from "../../utils/toast";

const meta: Meta<UseToaster> = {
  component: "use-toaster",
  title: "Web Components/use-toaster",
  tags: ["autodocs", "!dev", "utility"],
};
export default meta;

type Story = StoryObj<UseToaster>;

/** The `toast` function shows a message, in a toaster it adds to the page if there isn't one. */
export const Default: Story = {
  render: () => html`
    <button type="button" @click=${() => toast("Invoice sent")}>Send invoice</button>
  `,
};

function showWithTitle() {
  const content = document.createElement("use-pattern");
  content.className = "alert info";
  content.innerHTML = `
    <figure>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"></circle>
        <path d="M12 16v-4M12 8h.01"></path>
      </svg>
    </figure>
    <header><h4>New reporting view</h4></header>
    <main><p>Weekly totals now break down by team.</p></main>
  `;
  toast(content);
}

/**
 * `tone` picks the `use-pattern.alert` look. A `danger` toast stays until it's dismissed and
 * interrupts a screen reader. Pass a `use-pattern` instead of a string for a title or an icon.
 */
export const Theme: Story = {
  parameters: { allowTheme: true },
  render: () => html`
    <button type="button" @click=${() => toast("Import queued")}>Neutral</button>
    <button type="button" @click=${() => toast("Invoice sent", { tone: "success" })}>
      Success
    </button>
    <button type="button" @click=${() => toast("Storage is almost full", { tone: "warning" })}>
      Warning
    </button>
    <button
      type="button"
      @click=${() => toast("Couldn't save the invoice. Try again.", { tone: "danger" })}
    >
      Danger
    </button>
    <button type="button" @click=${showWithTitle}>Title and icon</button>
  `,
};

function archive() {
  toast("Invoice archived", {
    action: { label: "Undo", onClick: () => toast("Invoice restored") },
  });
}

/**
 * A toast with an action stays until it's used or dismissed. Press F6 to move focus to it, Tab to
 * reach the action, and Escape to dismiss it and go back.
 */
export const Action: Story = {
  render: () => html`<button type="button" @click=${archive}>Archive invoice</button>`,
};

/**
 * Toasts can be in the page's markup, such as a flash message after a redirect. A script's toasts
 * join them, and follow the toaster's `placement` and `max`.
 */
export const ServerRendered: Story = {
  parameters: { allowTheme: true, docs: { story: { inline: false, height: "200px" } } },
  render: () => html`
    <button type="button" @click=${() => toast("Invoice sent")}>Send invoice</button>
    <use-toaster placement="start center" max="2">
      <use-toast>
        <use-pattern class="alert success"><p>Welcome back</p></use-pattern>
      </use-toast>
    </use-toaster>
  `,
};

function openDialog(event: Event) {
  const button = event.currentTarget as HTMLButtonElement;
  button.parentElement?.querySelector("dialog")?.showModal();
}

/**
 * From an open modal `<dialog>`, the toast shows inside the dialog, where it can be reached. It
 * moves to the page when the dialog closes.
 */
export const InModalDialog: Story = {
  render: () => html`
    <button type="button" @click=${openDialog}>Edit invoice</button>
    <dialog aria-label="Edit invoice">
      <form method="dialog">
        <button type="button" @click=${() => toast("Invoice saved")}>Save</button>
        <button @click=${() => toast("Invoice saved")}>Save and close</button>
      </form>
    </dialog>
  `,
};
