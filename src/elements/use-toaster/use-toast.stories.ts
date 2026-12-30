import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import type { UseToast } from "./use-toast";
import "./use-toaster";

const meta: Meta<UseToast> = {
  component: "use-toast",
  title: "Web Components/use-toast",
  tags: ["autodocs", "!dev", "utility"],
};
export default meta;

type Story = StoryObj<UseToast>;

function showAgain(event: Event) {
  const button = event.currentTarget as HTMLButtonElement;
  button.parentElement?.querySelector("use-toast")?.show();
}

/**
 * A closed toast stays in the page, hidden, and `show()` brings it back. `duration="none"` keeps it
 * until it's dismissed.
 */
export const Default: Story = {
  render: () => html`
    <button type="button" @click=${showAgain}>Show again</button>
    <use-toaster>
      <use-toast duration="none">Your trial ends tomorrow</use-toast>
    </use-toaster>
  `,
};
