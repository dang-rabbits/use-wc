import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseSelectPanelInput } from "./use-select-panel-input";
import "./use-select-panel-input";
import "../use-option/use-option";
import "../use-selectedcontent/use-selectedcontent";
import "../use-control-set/use-control-set";

const people = [
  { id: "1", name: "Ada Lovelace", company: "Analytical Engines", team: "mine" },
  { id: "2", name: "Grace Hopper", company: "Navy Computing", team: "mine" },
  { id: "3", name: "Katherine Johnson", company: "NASA", team: "all" },
  { id: "4", name: "Margaret Hamilton", company: "MIT Instrumentation Lab", team: "mine" },
  { id: "5", name: "Radia Perlman", company: "Digital Equipment", team: "all" },
  { id: "6", name: "Barbara Liskov", company: "MIT", team: "all" },
];

function personOptions(selectedId = "") {
  return people.map(
    (person) => html`
      <use-option value=${person.id} data-team=${person.team} ?selected=${person.id === selectedId}>
        <span class="person">
          <strong>${person.name}</strong>
          <small>${person.company}</small>
        </span>
      </use-option>
    `,
  );
}

function filterOptions(event: Event) {
  const selectPanel = event.currentTarget as UseSelectPanelInput;
  const query = selectPanel.query.trim().toLowerCase();
  const team =
    selectPanel.querySelector<HTMLInputElement>('[slot="tabs"] input:checked')?.value ?? "all";

  selectPanel.options.forEach((option) => {
    const matchesQuery = option.textContent?.toLowerCase().includes(query) ?? true;
    const matchesTeam = team === "all" || option.dataset.team === team;
    option.hidden = !(matchesQuery && matchesTeam);
  });
}

function filterOnTabChange(event: Event) {
  const target = event.target as HTMLElement;

  if (target.closest('[slot="tabs"]')) {
    filterOptions(event);
  }
}

function showFormData(event: Event) {
  const form = (event.currentTarget as HTMLElement).closest("form");
  const output = form?.querySelector("output");

  if (form && output) {
    output.value = JSON.stringify([...new FormData(form).entries()]);
  }
}

const personStyles = html`
  <style>
    .person {
      display: flex;
      flex-direction: column;
    }

    use-selectedcontent .person {
      flex-direction: row;
      gap: 0.5em;
    }
  </style>
`;

const meta: Meta<UseSelectPanelInput> = {
  component: "use-select-panel-input",
  subcomponents: { "use-selectedcontent": "use-selectedcontent", "use-option": "use-option" },
  title: "Web Components/use-select-panel-input",
  tags: ["autodocs", "!dev", "input"],
  args: {
    placeholder: "Choose a person",
    searchPlaceholder: "Search people",
    disabled: false,
    required: false,
    multiple: false,
    clearable: false,
  },
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      searchplaceholder=${args.searchPlaceholder}
      ?disabled=${args.disabled}
      ?required=${args.required}
      ?multiple=${args.multiple}
      ?clearable=${args.clearable}
      @search=${filterOptions}
    >
      <use-selectedcontent></use-selectedcontent>
      ${personOptions()}
    </use-select-panel-input>
  `,
};

export default meta;
type Story = StoryObj<UseSelectPanelInput>;

/**
 * The trigger shows the placeholder until a pick puts a copy of the option in it. Typing fires
 * `search`, which this story answers by hiding the options
 * that don't match; a page backed by a server would swap in new options instead.
 */
export const Default: Story = {};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

/**
 * Like a `<select>`, it starts with the option marked `selected`, copied into the trigger, and a
 * form reset goes back to it.
 */
export const WithValue: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      ${personOptions("2")}
    </use-select-panel-input>
  `,
};

/**
 * Controls in the `tabs` slot sit between the search box and the options, and Tab goes round them
 * and the search box while the panel is open. Here a segmented control narrows the list to one
 * team; changing it leaves focus on it.
 */
export const Tabs: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
      @change=${filterOnTabChange}
    >
      <use-control-set slot="tabs" class="segmented small">
        <label class="appearance-button">
          <input type="radio" name="${context.id}-team" value="mine" /> My team
        </label>
        <label class="appearance-button">
          <input type="radio" name="${context.id}-team" value="all" checked /> Everyone
        </label>
      </use-control-set>
      ${personOptions()}
    </use-select-panel-input>
  `,
};

/**
 * An element in the `empty` slot shows while no option is visible, and a screen reader announces
 * its text in place of "No results". Search for someone who isn't in the list to see it.
 */
export const EmptyMessage: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      ${personOptions()}
      <div slot="empty">Nobody matches. <a href="#new-person">Add a person</a></div>
    </use-select-panel-input>
  `,
};

/**
 * Any element can show the value by taking `slot="selectedcontent"`, such as a `div` the page
 * styles for the field.
 */
export const SelectedContentSlot: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      <div slot="selectedcontent" class="person-summary"></div>
      ${personOptions()}
    </use-select-panel-input>
  `,
};

function viewPerson(event: Event) {
  const controlSet = (event.currentTarget as HTMLElement).closest("use-control-set");
  const selectPanel = controlSet?.querySelector("use-select-panel-input");
  const output = controlSet?.nextElementSibling;
  const person = people.find((candidate) => candidate.id === selectPanel?.value);

  if (output instanceof HTMLOutputElement) {
    output.value = person ? `Viewing ${person.name}` : "";
  }
}

/**
 * A split button: a page button shows the value through `<use-selectedcontent for>` and runs the
 * page's own action, here viewing the person, beside a select panel whose trigger is a caret, both
 * in a `use-control-set`. `anchoralign="end end"` lines the panel up with the caret's end edge.
 */
export const SplitButton: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <use-control-set>
      <button type="button" @click=${viewPerson}>
        <use-selectedcontent for="${context.id}-person"></use-selectedcontent>
      </button>
      <use-select-panel-input
        id="${context.id}-person"
        name="person_id"
        anchoralign="end end"
        placeholder=${args.placeholder}
        @search=${filterOptions}
      >
        <button type="button" aria-label="Choose a person"><use-caret></use-caret></button>
        ${personOptions("2")}
      </use-select-panel-input>
    </use-control-set>
    <output></output>
  `,
};

/**
 * The first `<button>` inside the select panel replaces the default trigger, with no `slot`
 * needed. A `<use-selectedcontent>` inside it shows the value there.
 */
export const CustomTrigger: Story = {
  render: (args: UseSelectPanelInput) => html`
    ${personStyles}
    <use-select-panel-input
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      <button type="button">Bill to: <use-selectedcontent></use-selectedcontent></button>
      ${personOptions()}
    </use-select-panel-input>
  `,
};

/**
 * A trigger without a `<use-selectedcontent>` copies nothing. With `multiple`, the panel stays
 * open after each pick, for adding several in a row, and the page acts on `change`. A button that
 * runs an action on the chosen option, storing nothing, is `use-search-panel` instead.
 */
export const ActionTrigger: Story = {
  render: () => html`
    ${personStyles}
    <use-select-panel-input multiple @search=${filterOptions}>
      <button type="button" class="small auxiliary">Add people</button>
      ${personOptions()}
    </use-select-panel-input>
  `,
};

/**
 * With `multiple`, each pick adds the option, or removes it when it's already picked, and the
 * panel stays open. It posts `name` once per value.
 */
export const Multiple: Story = {
  render: (_args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <form>
      <label for="${context.id}-people">Attendees</label>
      <use-select-panel-input
        id="${context.id}-people"
        name="person_ids"
        multiple
        placeholder="Choose people"
        @search=${filterOptions}
        @change=${showFormData}
      >
        ${personOptions()}
      </use-select-panel-input>
      <p>Form data: <output></output></p>
    </form>
  `,
};

/**
 * With `clearable`, a button after the trigger empties the value and moves focus to the trigger.
 * It's there only while something is picked. An element with `slot="clear"` replaces its icon.
 */
export const Clearable: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel-input
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      clearable
      @search=${filterOptions}
    >
      ${personOptions("1")}
    </use-select-panel-input>
  `,
};

/**
 * `clear()` empties the value and puts the placeholder back, and so does a button with the
 * `--clear` invoker command, where the browser supports invoker commands. A form reset puts back
 * the value it was rendered with.
 */
export const ClearAndReset: Story = {
  render: (args: UseSelectPanelInput, context) => html`
    ${personStyles}
    <form @reset=${(event: Event) => setTimeout(() => showFormData(event))}>
      <label for="${context.id}-person">Bill to</label>
      <use-select-panel-input
        id="${context.id}-person"
        name="person_id"
        placeholder=${args.placeholder}
        @search=${filterOptions}
        @change=${showFormData}
      >
        ${personOptions("1")}
      </use-select-panel-input>
      <button type="button" commandfor="${context.id}-person" command="--clear">Clear</button>
      <button type="reset">Reset</button>
      <p>Form data: <output></output></p>
    </form>
  `,
};

export const Disabled: Story = {
  args: { disabled: true },
};
