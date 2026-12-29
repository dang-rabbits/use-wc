import { html } from "lit";
import type { Meta, StoryObj } from "@storybook/web-components-vite";
import type { UseTabs } from "./use-tabs";
import "./use-tabs";
import "../use-badge/use-badge";

const meta: Meta<UseTabs> = {
  title: "Web Components/use-tabs",
  component: "use-tabs",
  tags: ["autodocs", "!dev", "utility"],
};
export default meta;

type Story = StoryObj<UseTabs>;

function tabs(prefix: string) {
  return html`
    <button type="button" aria-controls="${prefix}-overview">Overview</button>
    <button type="button" aria-controls="${prefix}-activity">Activity</button>
    <button type="button" aria-controls="${prefix}-settings">Settings</button>
    <section id="${prefix}-overview">A walnut desk with two drawers, due in March.</section>
    <section id="${prefix}-activity">
      Ada sanded the top yesterday. <a href="#history">See the full history</a>
    </section>
    <section id="${prefix}-settings">
      <label for="${prefix}-name">Project name</label>
      <input id="${prefix}-name" value="Walnut desk" />
    </section>
  `;
}

export const Default: Story = {
  render: () => html`<use-tabs aria-label="Project">${tabs("default")}</use-tabs>`,
};

export const Theme: Story = {
  parameters: { allowTheme: true },
  render: () => html`<use-tabs aria-label="Project">${tabs("theme")}</use-tabs>`,
};

/**
 * `selected` takes the id of the panel to start with.
 */
export const Selected: Story = {
  render: () => html`
    <use-tabs aria-label="Project" selected="selected-activity">${tabs("selected")}</use-tabs>
  `,
};

/**
 * Vertical tabs sit beside their panel and use the up and down arrow keys.
 */
export const Vertical: Story = {
  parameters: { allowTheme: true },
  render: () => html`
    <use-tabs aria-label="Project" orientation="vertical">${tabs("vertical")}</use-tabs>
  `,
};

/**
 * With `activation="manual"`, the arrow keys only move focus, and Enter or Space selects the
 * focused tab. Use it when showing a panel is slow.
 */
export const ManualActivation: Story = {
  render: () => html`
    <use-tabs aria-label="Project" activation="manual">${tabs("manual")}</use-tabs>
  `,
};

export const DisabledTab: Story = {
  render: () => html`
    <use-tabs aria-label="Order">
      <button type="button" aria-controls="disabled-items">Items</button>
      <button type="button" aria-controls="disabled-shipping" disabled>Shipping</button>
      <button type="button" aria-controls="disabled-billing">Billing</button>
      <section id="disabled-items">Three items</section>
      <section id="disabled-shipping">Not shipped yet</section>
      <section id="disabled-billing">Paid by card</section>
    </use-tabs>
  `,
};

/**
 * A tab is a plain button, so it can hold an icon or a `use-badge`.
 */
export const IconsAndBadges: Story = {
  name: "Icons and badges",
  parameters: { allowTheme: true },
  render: () => html`
    <use-tabs aria-label="Mail">
      <button type="button" aria-controls="icons-inbox">
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z" />
        </svg>
        Inbox <use-badge>3</use-badge>
      </button>
      <button type="button" aria-controls="icons-sent">Sent</button>
      <section id="icons-inbox">Three unread messages</section>
      <section id="icons-sent">Nothing sent today</section>
    </use-tabs>
  `,
};

/**
 * Tabs that don't fit scroll, and the selected tab is scrolled into view.
 */
export const Overflow: Story = {
  parameters: { allowTheme: true },
  render: () => {
    const months = Array.from({ length: 12 }, (_, month) =>
      new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(2026, month, 1)),
    );

    return html`
      <use-tabs aria-label="Month" selected="overflow-September" style="max-inline-size: 24rem">
        ${months.map(
          (month) => html`
            <button type="button" aria-controls="overflow-${month}">${month}</button>
          `,
        )}
        ${months.map((month) => html`<section id="overflow-${month}">Report for ${month}</section>`)}
      </use-tabs>
    `;
  },
};

/**
 * Cancel `use-tab-change` to keep the current tab, such as while a form has unsaved changes.
 */
export const CancelChange: Story = {
  render: () => html`
    <use-tabs
      aria-label="Profile"
      @use-tab-change=${(event: Event) => {
        const element = event.currentTarget as UseTabs;
        const keepEditing = element.querySelector<HTMLInputElement>("#cancel-unsaved")!.checked;

        if (keepEditing) {
          event.preventDefault();
        }
      }}
    >
      <button type="button" aria-controls="cancel-edit">Edit</button>
      <button type="button" aria-controls="cancel-preview">Preview</button>
      <section id="cancel-edit">
        <input type="checkbox" id="cancel-unsaved" checked />
        <label for="cancel-unsaved">I have unsaved changes</label>
      </section>
      <section id="cancel-preview">Preview</section>
    </use-tabs>
  `,
};

export const RightToLeft: Story = {
  parameters: { allowTheme: true },
  render: () => html`
    <div dir="rtl" lang="ar">
      <use-tabs aria-label="المشروع">
        <button type="button" aria-controls="rtl-overview">نظرة عامة</button>
        <button type="button" aria-controls="rtl-activity">النشاط</button>
        <section id="rtl-overview">مكتب من خشب الجوز</section>
        <section id="rtl-activity">لا يوجد نشاط</section>
      </use-tabs>
      <br />
      <use-tabs aria-label="المشروع" orientation="vertical">
        <button type="button" aria-controls="rtl-vertical-overview">نظرة عامة</button>
        <button type="button" aria-controls="rtl-vertical-activity">النشاط</button>
        <section id="rtl-vertical-overview">مكتب من خشب الجوز</section>
        <section id="rtl-vertical-activity">لا يوجد نشاط</section>
      </use-tabs>
    </div>
  `,
};
