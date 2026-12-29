import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import type { UseAnnounce } from "./use-announce";
import "./use-announce";
import { announce } from "../../utils/announce";

const meta: Meta<UseAnnounce> = {
  component: "use-announce",
  title: "Web Components/use-announce",
  tags: ["autodocs", "!dev", "utility"],
};
export default meta;

type Story = StoryObj<UseAnnounce>;

function setAnnouncerText(event: Event) {
  const button = event.currentTarget as HTMLButtonElement;
  const announcer = button.parentElement?.querySelector("use-announce");

  if (announcer) {
    announcer.textContent = "Draft saved";
  }
}

/**
 * Nothing shows when the button is pressed: turn on a screen reader to hear the message. Pressing
 * it again reads the same message again.
 */
export const Default: Story = {
  render: () => html`
    <button type="button" @click=${setAnnouncerText}>Save draft</button>
    <use-announce></use-announce>
  `,
};

/**
 * The `announce` function shares one element for the whole page, so there's nothing to place.
 * `urgency: "assertive"` interrupts what's being read; keep it for errors that can't wait.
 */
export const AnnounceFunction: Story = {
  render: () => html`
    <button type="button" @click=${() => announce("Draft saved")}>Save draft</button>
    <button
      type="button"
      @click=${() => announce("Couldn't save the draft", { urgency: "assertive" })}
    >
      Fail to save
    </button>
  `,
};

function openDialog(event: Event) {
  const button = event.currentTarget as HTMLButtonElement;
  button.parentElement?.querySelector("dialog")?.showModal();
}

/**
 * An open modal `<dialog>` silences live regions outside it. The `announce` function also
 * announces inside the dialog, so the message is heard whether the dialog stays open or closes.
 */
export const InModalDialog: Story = {
  render: () => html`
    <button type="button" @click=${openDialog}>Edit draft</button>
    <dialog aria-label="Edit draft">
      <form method="dialog">
        <button type="button" @click=${() => announce("Draft saved")}>Save</button>
        <button @click=${() => announce("Draft saved")}>Save and close</button>
      </form>
    </dialog>
  `,
};
