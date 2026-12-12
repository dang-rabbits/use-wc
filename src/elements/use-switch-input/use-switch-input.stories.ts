import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseSwitchInput } from "./use-switch-input";

const meta: Meta<UseSwitchInput> = {
  component: "use-switch-input",
  title: "Web Components/use-switch-input",
  tags: ["autodocs", "!dev", "input"],
  args: {
    checked: false,
    disabled: false,
    readOnly: false,
    required: false,
    checkedValue: "on",
    uncheckedValue: "off",
  },
  render: (args: UseSwitchInput, context) => html`
    <label for="${context.id}-switch">Notifications</label>
    <use-switch-input
      id="${context.id}-switch"
      ?checked=${args.checked}
      ?disabled=${args.disabled}
      ?readonly=${args.readOnly}
      ?required=${args.required}
      checkedvalue=${args.checkedValue}
      uncheckedvalue=${args.uncheckedValue}
    ></use-switch-input>
  `,
};

export default meta;
type Story = StoryObj<UseSwitchInput>;

export const Default: Story = {};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

export const Checked: Story = {
  args: { checked: true },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const ReadOnly: Story = {
  args: { checked: true, readOnly: true },
};

/** A `<label>` wrapped around the switch names it too, the same as for a native input. */
export const WrappingLabel: Story = {
  render: () => html`
    <label>
      <use-switch-input></use-switch-input>
      Dark mode
    </label>
  `,
};

/**
 * The switch always submits a value: `checkedvalue` when it's on and `uncheckedvalue` when it's off. A
 * native checkbox submits nothing when it's unchecked.
 */
export const OnAndOffValues: Story = {
  render: () => {
    function handleSubmit(event: SubmitEvent) {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const output = form.querySelector("output") as HTMLOutputElement;
      output.textContent = JSON.stringify(Object.fromEntries(new FormData(form)), null, 2);
    }

    return html`
      <form @submit=${handleSubmit}>
        <p>
          <label for="on-and-off-newsletter">Newsletter</label>
          <use-switch-input
            id="on-and-off-newsletter"
            name="newsletter"
            checkedvalue="subscribed"
            uncheckedvalue="unsubscribed"
            checked
          ></use-switch-input>
        </p>
        <p>
          <label for="on-and-off-autoplay">Autoplay</label>
          <use-switch-input
            id="on-and-off-autoplay"
            name="autoplay"
            checkedvalue="true"
            uncheckedvalue="false"
          ></use-switch-input>
        </p>
        <p>
          <label for="on-and-off-native-checkbox">Native checkbox</label>
          <input id="on-and-off-native-checkbox" type="checkbox" name="native-checkbox" />
        </p>
        <button>Submit</button>
        <button type="reset">Reset</button>
        <pre><output></output></pre>
      </form>
    `;
  },
};

/** `required` makes the form invalid until the switch is on. */
export const Required: Story = {
  render: () => {
    function handleSubmit(event: SubmitEvent) {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const output = form.querySelector("output") as HTMLOutputElement;
      output.textContent = "Submitted";
    }

    return html`
      <form @submit=${handleSubmit}>
        <p>
          <label for="required-terms">I accept the terms</label>
          <use-switch-input id="required-terms" name="terms" required></use-switch-input>
        </p>
        <button>Submit</button>
        <output></output>
      </form>
    `;
  },
};

/** Inside a disabled `fieldset`, the switch is disabled too. */
export const DisabledFieldset: Story = {
  render: () => html`
    <fieldset disabled>
      <legend>Settings</legend>
      <label for="disabled-fieldset-location">Location</label>
      <use-switch-input id="disabled-fieldset-location" checked></use-switch-input>
    </fieldset>
  `,
};

/** Like a native checkbox, the switch fires `input` and `change`; read `checked` or `value` from the target. */
export const ChangeEvent: Story = {
  render: () => {
    function handleChange(event: Event) {
      const target = event.target as UseSwitchInput;
      const output = document.getElementById("switch-change-output") as HTMLPreElement;
      output.textContent = JSON.stringify({
        checked: target.checked,
        value: target.value,
      });
    }

    return html`
      <label for="change-event-bluetooth">Bluetooth</label>
      <use-switch-input id="change-event-bluetooth" @change=${handleChange}></use-switch-input>
      <pre id="switch-change-output"></pre>
    `;
  },
};
