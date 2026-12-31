import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { UseNumberInput } from "./use-number-input";

const meta: Meta<UseNumberInput> = {
  component: "use-number-input",
  title: "Web Components/use-number-input",
  tags: ["autodocs", "!dev", "input"],
  args: {
    value: "1234.5",
    disabled: false,
    readOnly: false,
    required: false,
  },
  render: (args: UseNumberInput, context) => html`
    <label for="${context.id}-number">Amount</label>
    <use-number-input
      id="${context.id}-number"
      value=${args.value}
      min=${ifDefined(args.min)}
      max=${ifDefined(args.max)}
      step=${ifDefined(args.step)}
      placeholder=${ifDefined(args.placeholder)}
      ?disabled=${args.disabled}
      ?readonly=${args.readOnly}
      ?required=${args.required}
    ></use-number-input>
  `,
};

export default meta;
type Story = StoryObj<UseNumberInput>;

export const Default: Story = {};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

/** The field only handles the number, so a currency symbol or a unit goes next to it. */
export const WithSymbol: Story = {
  render: () => html`
    <label for="with-symbol-price">Price</label>
    <use-control-set>
      <span>€</span>
      <use-number-input id="with-symbol-price" min="0" value="1250"></use-number-input>
    </use-control-set>
  `,
  parameters: { allowTheme: true },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const ReadOnly: Story = {
  args: { readOnly: true },
};

/**
 * Each field has the same `value`, and reads what you type the way its locale writes numbers:
 * `1.234` is 1234 in German but 1.234 in English.
 */
export const Locales: Story = {
  render: () => {
    function handleInput(event: Event) {
      const target = event.target as UseNumberInput;
      target.parentElement!.querySelector("output")!.textContent = target.value;
    }

    return html`
      ${["en-US", "de-DE", "fr-FR", "sv-SE", "de-CH", "hi-IN", "ar-EG"].map(
        (locale) => html`
          <p>
            <label for="locales-${locale}">${locale}</label>
            <use-number-input
              id="locales-${locale}"
              lang=${locale}
              value="1234567.5"
              @input=${handleInput}
            ></use-number-input>
            <output>1234567.5</output>
          </p>
        `,
      )}
    `;
  },
};

/**
 * The value has to be between `min` and `max` and land on a `step`, and the arrow keys stay within
 * them. Text that isn't a number, such as `12abc`, stays in the field and is invalid too.
 */
export const Validation: Story = {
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
          <label for="validation-tickets">Tickets, from 1 to 10</label>
          <use-number-input
            id="validation-tickets"
            name="tickets"
            min="1"
            max="10"
            step="1"
            required
          ></use-number-input>
        </p>
        <p>
          <label for="validation-donation">Donation</label>
          <use-number-input
            id="validation-donation"
            name="donation"
            min="0"
            value="1250"
          ></use-number-input>
        </p>
        <button>Submit</button>
        <button type="reset">Reset</button>
        <pre><output></output></pre>
      </form>
    `;
  },
};

/** `input` fires while typing and `change` when leaving the field, like a native number input. */
export const Events: Story = {
  render: () => {
    function handleEvent(event: Event) {
      const target = event.target as UseNumberInput;
      const output = document.getElementById(`number-${event.type}-output`) as HTMLOutputElement;
      output.textContent = JSON.stringify(target.value);
    }

    return html`
      <label for="events-number">Amount</label>
      <use-number-input
        id="events-number"
        @input=${handleEvent}
        @change=${handleEvent}
      ></use-number-input>
      <p>input: <output id="number-input-output"></output></p>
      <p>change: <output id="number-change-output"></output></p>
    `;
  },
};
