import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseDatalist } from "./use-datalist";
import "../use-option/use-option";

const fruits = ["Apple", "Apricot", "Banana", "Blueberry", "Cherry", "Grape", "Lemon", "Mango"];

function filterOptions(event: Event) {
  const input = event.target as HTMLInputElement;
  const datalist = input.nextElementSibling as UseDatalist;
  const query = input.value.trim().toLowerCase();

  datalist.options.forEach((option) => {
    option.hidden = !option.textContent?.toLowerCase().includes(query);
  });
}

const tasks = [
  { id: "41", code: "JPC-6", name: "Glue the legs" },
  { id: "42", code: "JPC-7", name: "Sand the walnut top" },
  { id: "43", code: "JPC-8", name: "Oil the finish" },
];

function showPickedValue(event: Event) {
  const datalist = event.currentTarget as UseDatalist;

  requestAnimationFrame(() => {
    const output = datalist.parentElement?.querySelector("output");

    if (output && datalist.form && datalist.name) {
      output.value = new FormData(datalist.form).get(datalist.name)?.toString() ?? "";
    }
  });
}

function filterAndActivateFirst(event: Event) {
  filterOptions(event);
  const datalist = (event.target as HTMLElement).nextElementSibling as UseDatalist;
  datalist.activeOption = datalist.options.find((option) => !option.hidden) ?? null;
}

const meta: Meta<UseDatalist> = {
  component: "use-datalist",
  subcomponents: { "use-option": "use-option" },
  title: "Web Components/use-datalist",
  tags: ["autodocs", "!dev", "input"],
  render: (_args, context) => html`
    <label for="${context.id}-fruit">Fruit</label>
    <input id="${context.id}-fruit" list="${context.id}-fruit-list" @input=${filterOptions} />
    <use-datalist id="${context.id}-fruit-list" popover aria-label="Fruits">
      ${fruits.map((fruit) => html`<use-option>${fruit}</use-option>`)}
    </use-datalist>
  `,
};

export default meta;
type Story = StoryObj<UseDatalist>;

/**
 * With the native `popover` attribute the list opens below the input as the user types. Typing
 * filters it by hiding options that don't match, ArrowDown and ArrowUp move through what's left,
 * and hovering an option makes it the active one, while focus stays in the input. The browser
 * closes it on Escape or a click outside.
 */
export const Default: Story = {};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

/**
 * Setting `activeOption` to the first match after filtering lets Enter pick the top result
 * without arrowing to it first.
 */
export const ActivateFirstMatch: Story = {
  render: () => html`
    <label for="use-datalist-first">Fruit</label>
    <input
      id="use-datalist-first"
      list="use-datalist-first-list"
      @input=${filterAndActivateFirst}
    />
    <use-datalist id="use-datalist-first-list" popover aria-label="Fruits">
      ${fruits.map((fruit) => html`<use-option>${fruit}</use-option>`)}
    </use-datalist>
  `,
};

/**
 * Without `popover` the list stays in the page flow and always expanded, for a search box with
 * its results underneath, such as a picker inside a dialog. Picking checks the option and hands
 * over its value, the task id read back below, while `fill="none"` keeps the search text as typed.
 * The default `fill="value"` puts the picked value in the input, `fill="label"` the picked
 * option's text, and `fill="clear"` empties it after each pick.
 */
export const AlwaysVisible: Story = {
  render: () => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <input type="search" name="q" aria-label="Search tasks" @input=${filterOptions} />
      <use-datalist name="task_id" fill="none" aria-label="Tasks" @use-change=${showPickedValue}>
        ${tasks.map(
          (task) => html`<use-option value=${task.id}>${task.code} ${task.name}</use-option>`,
        )}
      </use-datalist>
      <p>task_id: <output></output></p>
    </form>
  `,
};

/**
 * A search box that picks a record by id. The datalist's `name` submits the picked option's
 * value with the form, and `fill="none"` leaves the search text as typed, so the
 * id never shows in the input. The output below reads the form data back after each pick.
 */
export const PickById: Story = {
  render: (_args, context) => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="${context.id}-search">Task</label>
      <input
        id="${context.id}-search"
        list="${context.id}-search-list"
        name="q"
        @input=${filterOptions}
      />
      <use-datalist
        id="${context.id}-search-list"
        popover
        name="task_id"
        fill="none"
        aria-label="Tasks"
        @use-change=${showPickedValue}
      >
        ${tasks.map(
          (task) => html`<use-option value=${task.id}>${task.code} ${task.name}</use-option>`,
        )}
      </use-datalist>
      <p>task_id: <output></output></p>
    </form>
  `,
};

/**
 * `popover="manual"` turns off the browser's own closing. The datalist closes the list itself on
 * Escape, after a pick, and when focus leaves the input.
 */
export const ManualPopover: Story = {
  render: (_args, context) => html`
    <label for="${context.id}-fruit">Fruit</label>
    <input id="${context.id}-fruit" list="${context.id}-fruit-list" @input=${filterOptions} />
    <use-datalist id="${context.id}-fruit-list" popover="manual" aria-label="Fruits">
      ${fruits.map((fruit) => html`<use-option>${fruit}</use-option>`)}
    </use-datalist>
  `,
};

/**
 * `fill="label"` shows the picked option's text in the input while the form still submits its
 * value. Typing again clears the pick, since the text no longer names it.
 */
export const FillLabel: Story = {
  render: (_args, context) => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="${context.id}-task">Task</label>
      <input id="${context.id}-task" list="${context.id}-task-list" @input=${filterOptions} />
      <use-datalist
        id="${context.id}-task-list"
        popover
        name="task_id"
        fill="label"
        aria-label="Tasks"
        @use-change=${showPickedValue}
      >
        ${tasks.map(
          (task) => html`<use-option value=${task.id}>${task.code} ${task.name}</use-option>`,
        )}
      </use-datalist>
      <p>task_id: <output></output></p>
    </form>
  `,
};

/**
 * `fill="clear"` empties the input after each pick, ready for the next search, while the form
 * still submits the picked value. The datalist fires `input` on the input when it clears it, so
 * the page's filter resets and every option shows again.
 */
export const FillClear: Story = {
  render: (_args, context) => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="${context.id}-task">Task</label>
      <input id="${context.id}-task" list="${context.id}-task-list" @input=${filterOptions} />
      <use-datalist
        id="${context.id}-task-list"
        popover
        name="task_id"
        fill="clear"
        aria-label="Tasks"
        @use-change=${showPickedValue}
      >
        ${tasks.map(
          (task) => html`<use-option value=${task.id}>${task.code} ${task.name}</use-option>`,
        )}
      </use-datalist>
      <p>task_id: <output></output></p>
    </form>
  `,
};

/** Disabled options are skipped by the arrow keys and the pointer. */
export const DisabledOption: Story = {
  render: () => html`
    <label for="use-datalist-disabled">Fruit</label>
    <input id="use-datalist-disabled" list="use-datalist-disabled-list" />
    <use-datalist id="use-datalist-disabled-list" popover aria-label="Fruits">
      <use-option>Apple</use-option>
      <use-option disabled>Banana</use-option>
      <use-option>Cherry</use-option>
    </use-datalist>
  `,
};
