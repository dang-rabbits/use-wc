import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseIntlDuration } from "./use-intl-duration";

const meta: Meta<UseIntlDuration> = {
  component: "use-intl-duration",
  title: "Web Components/use-intl-duration",
  tags: ["autodocs", "!dev", "utility"],
};

export default meta;
type Story = StoryObj<UseIntlDuration>;

/** The `short` style is the default. */
export const Short: Story = {
  render: () => html`<p><use-intl-duration value="PT42H30M" lang="en-US"></use-intl-duration></p>`,
};

export const Theme: Story = {
  ...Short,
  parameters: { ...Short.parameters, allowTheme: true },
};

/** `durationstyle` sets how the units are written: `long`, `short`, `narrow` or `digital`. */
export const DurationStyle: Story = {
  render: () => html`
    <p>
      long:
      <use-intl-duration value="PT1H30M" durationstyle="long" lang="en-US"></use-intl-duration>
    </p>
    <p>
      short:
      <use-intl-duration value="PT1H30M" durationstyle="short" lang="en-US"></use-intl-duration>
    </p>
    <p>
      narrow:
      <use-intl-duration value="PT1H30M" durationstyle="narrow" lang="en-US"></use-intl-duration>
    </p>
    <p>
      digital:
      <use-intl-duration value="PT1H30M" durationstyle="digital" lang="en-US"></use-intl-duration>
    </p>
  `,
};

/** `secondsdisplay="auto"` hides seconds when they're zero, so `digital` reads like a clock. `always` shows them. */
export const SecondsDisplay: Story = {
  render: () => html`
    <p>
      auto:
      <use-intl-duration
        value="PT1H5M"
        durationstyle="digital"
        secondsdisplay="auto"
        lang="en-US"
      ></use-intl-duration>
    </p>
    <p>
      auto with seconds:
      <use-intl-duration
        value="PT1H5M30S"
        durationstyle="digital"
        secondsdisplay="auto"
        lang="en-US"
      ></use-intl-duration>
    </p>
    <p>
      auto at zero:
      <use-intl-duration
        value="PT0M"
        durationstyle="digital"
        secondsdisplay="auto"
        lang="en-US"
      ></use-intl-duration>
    </p>
    <p>
      auto in Finnish:
      <use-intl-duration
        value="PT1H5M"
        durationstyle="digital"
        secondsdisplay="auto"
        lang="fi-FI"
      ></use-intl-duration>
    </p>
    <p>
      always:
      <use-intl-duration
        value="PT1H5M"
        durationstyle="digital"
        secondsdisplay="always"
        lang="en-US"
      ></use-intl-duration>
    </p>
  `,
};

/** Units are shown as given, so a total of logged time past 24 hours stays in hours. */
export const LargeTotals: Story = {
  render: () => html`
    <p><use-intl-duration value="PT25H" lang="en-US"></use-intl-duration></p>
    <p><use-intl-duration value="P1DT1H" lang="en-US"></use-intl-duration></p>
  `,
};

/** A zero duration shows the smallest unit given, so it's never blank. */
export const ZeroDuration: Story = {
  render: () => html`
    <p><use-intl-duration value="PT0S" lang="en-US"></use-intl-duration></p>
    <p><use-intl-duration value="PT0M" lang="en-US"></use-intl-duration></p>
    <p><use-intl-duration value="PT0H0M" durationstyle="long" lang="en-US"></use-intl-duration></p>
  `,
};

/** Unit labels, separators and digits follow the element's `lang`. */
export const Localized: Story = {
  render: () => html`
    <p><use-intl-duration value="PT42H30M" lang="de-DE"></use-intl-duration></p>
    <p><use-intl-duration value="PT42H30M" lang="ja-JP"></use-intl-duration></p>
    <p><use-intl-duration value="PT42H30M" lang="ar-EG"></use-intl-duration></p>
  `,
};
