import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import type { UseTooltip } from "./use-tooltip";
import "./use-tooltip";
import createId from "../../utils/create-id";

const meta: Meta<UseTooltip> = {
  component: "use-tooltip",
  title: "Web Components/use-tooltip",
  tags: ["autodocs", "!dev", "utility"],
};
export default meta;

type Story = StoryObj<UseTooltip>;

const archiveIcon = html`
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    aria-hidden="true"
  >
    <path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4" />
  </svg>
`;

export const Default: Story = {
  render: () => {
    const targetId = createId();
    return html`
      <button id=${targetId} type="button">Archive</button>
      <use-tooltip target=${targetId}>Moves it out of your inbox</use-tooltip>
    `;
  },
};

export const Theme: Story = {
  parameters: { allowTheme: true },
  render: () => {
    const targetId = createId();
    return html`
      <button id=${targetId} type="button">Archive</button>
      <use-tooltip target=${targetId}>Moves it out of your inbox <kbd>E</kbd></use-tooltip>
    `;
  },
};

/**
 * With `options="label"`, the tooltip is the target's accessible name, so an icon-only button
 * doesn't need an `aria-label`.
 */
export const Label: Story = {
  render: () => {
    const targetId = createId();
    return html`
      <button id=${targetId} type="button">${archiveIcon}</button>
      <use-tooltip target=${targetId} options="label">Archive</use-tooltip>
    `;
  },
};

/**
 * With `options="noaria"`, the tooltip leaves its target's ARIA attributes alone. Use it when the
 * target already has the same name, so screen readers don't announce it twice.
 */
export const NoAria: Story = {
  name: 'Aria wiring opted out (options="noaria")',
  render: () => {
    const targetId = createId();
    return html`
      <button id=${targetId} type="button" aria-label="Archive">${archiveIcon}</button>
      <use-tooltip target=${targetId} options="noaria">Archive</use-tooltip>
    `;
  },
};

/**
 * `anchoralign` is the block side, then the inline alignment. The default is `start center`. A
 * tooltip without room on its side flips to the other one.
 */
export const Alignment: Story = {
  render: () => html`
    <div style="display: flex; flex-wrap: wrap; gap: 1rem; padding-block: 2rem">
      ${["start start", "start center", "start end", "end start", "end center", "end end"].map(
        (anchoralign) => {
          const targetId = createId();
          return html`
            <button id=${targetId} type="button">${anchoralign}</button>
            <use-tooltip target=${targetId} anchoralign=${anchoralign}>
              Lined up with ${anchoralign}
            </use-tooltip>
          `;
        },
      )}
    </div>
  `,
};

/**
 * A `disabled` button can't be focused, so keyboard users would never see its tooltip. Use
 * `aria-disabled="true"` instead, and ignore its clicks.
 */
export const DisabledTarget: Story = {
  render: () => {
    const targetId = createId();
    return html`
      <button id=${targetId} type="button" aria-disabled="true">Publish</button>
      <use-tooltip target=${targetId}>Add a title before publishing</use-tooltip>
    `;
  },
};
