import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import type { UseAnnounce } from "./use-announce";
import "./use-announce";
import { announce } from "../../utils/announce";

const visibleLiveRegions = html`
  <style>
    use-announce {
      position: static;
      display: block;
      inline-size: fit-content;
      min-inline-size: 16rem;
      block-size: auto;
      min-block-size: 3lh;
      margin: 1rem 0 0;
      padding: 0.5rem 0.75rem;
      border: 1px dashed GrayText;
      background: Canvas;
      color: CanvasText;
      clip-path: none;
    }

    use-announce::before {
      content: "Live region (normally hidden)" / "";
      color: GrayText;
      font-size: 0.75rem;
    }

    body > use-announce {
      position: fixed;
      inset-block-end: 1rem;
      inset-inline-end: 1rem;
    }
  </style>
`;

const meta: Meta<UseAnnounce> = {
  component: "use-announce",
  title: "Web Components/use-announce",
  tags: ["autodocs", "!dev", "utility"],
  decorators: [(story) => html`${visibleLiveRegions}${story()}`],
  parameters: { docs: { source: { excludeDecorators: true } } },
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
 * The dashed box is the element's live region, which these examples make visible with their own CSS;
 * it's always hidden otherwise. The message appears when it's announced and is cleared after five
 * seconds. Turn on a screen reader to hear it. Pressing the button again reads the same message
 * again.
 */
export const Default: Story = {
  render: () => html`
    <button type="button" @click=${setAnnouncerText}>Save draft</button>
    <use-announce></use-announce>
  `,
};

/**
 * The `announce` function shares one element for the whole page, so there's nothing to place.
 * `urgency: "assertive"` interrupts what's being read; keep it for errors that can't wait. The
 * shared live region appears in the corner of the page after the first message.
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
