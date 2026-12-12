import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseDatalist } from "./use-datalist";
import type { UseOption } from "../use-option/use-option";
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

function showTaskId(form: HTMLFormElement) {
  const output = form.querySelector("output");

  if (output) {
    output.value = new FormData(form).get("task_id")?.toString() ?? "";
  }
}

function keepPickedId(event: Event) {
  const option = event.target as UseOption;
  const form = option.closest("form");
  const taskId = form?.elements.namedItem("task_id") as HTMLInputElement | null;

  if (form && taskId) {
    taskId.value = option.value ?? "";
    showTaskId(form);
  }
}

function filterAndForgetId(event: Event) {
  filterOptions(event);

  if ((event as InputEvent).inputType === "insertReplacementText") {
    return;
  }

  const input = event.target as HTMLInputElement;
  const taskId = input.form?.elements.namedItem("task_id") as HTMLInputElement | null;

  if (input.form && taskId) {
    taskId.value = "";
    showTaskId(input.form);
  }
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
 * its results underneath, such as a picker inside a dialog. A pick fires `use-pick` on the
 * option, and the page keeps its value, the task id, in a hidden input read back below, while
 * `fill="none"` keeps the search text as typed. The default `fill="value"` puts the picked value
 * in the input, `fill="label"` the picked option's text, and `fill="clear"` empties it after each
 * pick.
 */
export const AlwaysVisible: Story = {
  render: () => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <input type="search" name="q" aria-label="Search tasks" @input=${filterOptions} />
      <input type="hidden" name="task_id" />
      <use-datalist fill="none" aria-label="Tasks" @use-pick=${keepPickedId}>
        ${tasks.map(
          (task) => html`<use-option value=${task.id}>${task.code} ${task.name}</use-option>`,
        )}
      </use-datalist>
      <p>task_id: <output></output></p>
    </form>
  `,
};

/**
 * A search box that picks a record by id. The datalist holds no value, so the page keeps the
 * picked option's value in a hidden input on `use-pick`, and `fill="none"` leaves the search text
 * as typed, so the id never shows in the input. The output below reads the form data back after
 * each pick.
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
      <input type="hidden" name="task_id" />
      <use-datalist
        id="${context.id}-search-list"
        popover
        fill="none"
        aria-label="Tasks"
        @use-pick=${keepPickedId}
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
 * `fill="label"` shows the picked option's text in the input while the page keeps its value in a
 * hidden input. The page forgets the id when the user types again, since the text no longer names
 * it, and skips the `input` event a pick fires, whose `inputType` is `"insertReplacementText"`.
 */
export const FillLabel: Story = {
  render: (_args, context) => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="${context.id}-task">Task</label>
      <input id="${context.id}-task" list="${context.id}-task-list" @input=${filterAndForgetId} />
      <input type="hidden" name="task_id" />
      <use-datalist
        id="${context.id}-task-list"
        popover
        fill="label"
        aria-label="Tasks"
        @use-pick=${keepPickedId}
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
 * `fill="clear"` empties the input after each pick, ready for the next search, while the page
 * keeps the picked value in a hidden input. The datalist fires `input` and `change` on the input
 * when it clears it, so the page's filter resets and every option shows again.
 */
export const FillClear: Story = {
  render: (_args, context) => html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="${context.id}-task">Task</label>
      <input id="${context.id}-task" list="${context.id}-task-list" @input=${filterOptions} />
      <input type="hidden" name="task_id" />
      <use-datalist
        id="${context.id}-task-list"
        popover
        fill="clear"
        aria-label="Tasks"
        @use-pick=${keepPickedId}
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
