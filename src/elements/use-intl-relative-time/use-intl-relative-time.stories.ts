import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseIntlRelativeTime } from "./use-intl-relative-time";

const meta: Meta<UseIntlRelativeTime> = {
  component: "use-intl-relative-time",
  title: "Web Components/use-intl-relative-time",
  tags: ["autodocs", "!dev", "utility"],
};

export default meta;
type Story = StoryObj<UseIntlRelativeTime>;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function fromNow(milliseconds: number) {
  return new Date(Date.now() + milliseconds).toISOString();
}

/** Hover the text to see the full date and time. */
export const Default: Story = {
  render: () =>
    html`<p>
      <use-intl-relative-time value=${fromNow(-3 * DAY)} lang="en-US"></use-intl-relative-time>
    </p>`,
};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

/** Past and future times pick the largest unit that fits, from seconds to weeks. */
export const Units: Story = {
  render: () => html`
    <p>
      <use-intl-relative-time value=${fromNow(-20 * SECOND)} lang="en-US"></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time value=${fromNow(-5 * MINUTE)} lang="en-US"></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time value=${fromNow(-3 * HOUR)} lang="en-US"></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time value=${fromNow(-30 * HOUR)} lang="en-US"></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time value=${fromNow(-2 * 7 * DAY)} lang="en-US"></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time
        value=${fromNow(2 * HOUR + MINUTE)}
        lang="en-US"
      ></use-intl-relative-time>
    </p>
    <p>
      <use-intl-relative-time
        value=${fromNow(3 * DAY + MINUTE)}
        lang="en-US"
      ></use-intl-relative-time>
    </p>
  `,
};

/** Times 30 days or more away show a medium date instead. */
export const OlderTimes: Story = {
  render: () =>
    html`<p>
      <use-intl-relative-time value=${fromNow(-45 * DAY)} lang="en-US"></use-intl-relative-time>
    </p>`,
};

/** `relativestyle` sets how the units are written: `long`, `short` or `narrow`. */
export const RelativeStyle: Story = {
  render: () => html`
    <p>
      long:
      <use-intl-relative-time
        value=${fromNow(-3 * HOUR)}
        relativestyle="long"
        lang="en-US"
      ></use-intl-relative-time>
    </p>
    <p>
      short:
      <use-intl-relative-time
        value=${fromNow(-3 * HOUR)}
        relativestyle="short"
        lang="en-US"
      ></use-intl-relative-time>
    </p>
    <p>
      narrow:
      <use-intl-relative-time
        value=${fromNow(-3 * HOUR)}
        relativestyle="narrow"
        lang="en-US"
      ></use-intl-relative-time>
    </p>
  `,
};

/** `numeric="auto"` writes words like "yesterday" and "now"; `always` always writes a number. */
export const Numeric: Story = {
  render: () => html`
    <p>
      auto:
      <use-intl-relative-time
        value=${fromNow(-30 * HOUR)}
        numeric="auto"
        lang="en-US"
      ></use-intl-relative-time>
    </p>
    <p>
      always:
      <use-intl-relative-time
        value=${fromNow(-30 * HOUR)}
        numeric="always"
        lang="en-US"
      ></use-intl-relative-time>
    </p>
  `,
};

/** Words and digits follow the element's `lang`. */
export const Localized: Story = {
  render: () => html`
    <p><use-intl-relative-time value=${fromNow(-3 * DAY)} lang="de-DE"></use-intl-relative-time></p>
    <p><use-intl-relative-time value=${fromNow(-3 * DAY)} lang="ja-JP"></use-intl-relative-time></p>
    <p><use-intl-relative-time value=${fromNow(-3 * DAY)} lang="ar-EG"></use-intl-relative-time></p>
  `,
};
