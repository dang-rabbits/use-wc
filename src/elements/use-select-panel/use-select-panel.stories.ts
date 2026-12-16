import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseSelectPanel } from "./use-select-panel";
import "./use-select-panel";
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
  const selectPanel = event.currentTarget as UseSelectPanel;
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

const meta: Meta<UseSelectPanel> = {
  component: "use-select-panel",
  subcomponents: { "use-selectedcontent": "use-selectedcontent", "use-option": "use-option" },
  title: "Web Components/use-select-panel",
  tags: ["autodocs", "!dev", "input"],
  args: {
    placeholder: "Choose a person",
    disabled: false,
    required: false,
    multiple: false,
  },
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      ?disabled=${args.disabled}
      ?required=${args.required}
      ?multiple=${args.multiple}
      @search=${filterOptions}
    >
      ${personOptions()}
    </use-select-panel>
  `,
};

export default meta;
type Story = StoryObj<UseSelectPanel>;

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
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      ${personOptions("2")}
    </use-select-panel>
  `,
};

/**
 * Controls in the `tabs` slot sit between the search box and the options, and Tab goes round them
 * and the search box while the panel is open. Here a segmented control narrows the list to one
 * team; changing it leaves focus on it.
 */
export const Tabs: Story = {
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel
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
    </use-select-panel>
  `,
};

/**
 * Any element can show the value by taking `slot="selectedcontent"`, such as a `div` the page
 * styles for the field.
 */
export const SelectedContentSlot: Story = {
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <label for="${context.id}-person">Bill to</label>
    <use-select-panel
      id="${context.id}-person"
      name="person_id"
      placeholder=${args.placeholder}
      @search=${filterOptions}
    >
      <div slot="selectedcontent" class="person-summary"></div>
      ${personOptions()}
    </use-select-panel>
  `,
};

function viewPerson(event: Event) {
  const controlSet = (event.currentTarget as HTMLElement).closest("use-control-set");
  const selectPanel = controlSet?.querySelector("use-select-panel");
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
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <use-control-set>
      <button type="button" @click=${viewPerson}>
        <use-selectedcontent for="${context.id}-person"></use-selectedcontent>
      </button>
      <use-select-panel
        id="${context.id}-person"
        name="person_id"
        anchoralign="end end"
        placeholder=${args.placeholder}
        @search=${filterOptions}
      >
        <button type="button" aria-label="Choose a person"><use-caret></use-caret></button>
        ${personOptions("2")}
      </use-select-panel>
    </use-control-set>
    <output></output>
  `,
};

/**
 * The first `<button>` inside the select panel replaces the default trigger, with no `slot`
 * needed. A `<use-selectedcontent>` inside it shows the value there.
 */
export const CustomTrigger: Story = {
  render: (args: UseSelectPanel) => html`
    ${personStyles}
    <use-select-panel name="person_id" placeholder=${args.placeholder} @search=${filterOptions}>
      <button type="button">Bill to: <use-selectedcontent></use-selectedcontent></button>
      ${personOptions()}
    </use-select-panel>
  `,
};

/**
 * A trigger without a `<use-selectedcontent>` copies nothing, which suits an action button. With
 * `multiple`, the panel stays open after each pick, for adding several in a row, and the page
 * acts on `change`.
 */
export const ActionTrigger: Story = {
  render: () => html`
    ${personStyles}
    <use-select-panel multiple @search=${filterOptions}>
      <button type="button" class="small auxiliary">Add people</button>
      ${personOptions()}
    </use-select-panel>
  `,
};

/**
 * With `multiple`, each pick adds the option, or removes it when it's already picked, and the
 * panel stays open. It posts `name` once per value.
 */
export const Multiple: Story = {
  render: (_args: UseSelectPanel, context) => html`
    ${personStyles}
    <form>
      <label for="${context.id}-people">Attendees</label>
      <use-select-panel
        id="${context.id}-people"
        name="person_ids"
        multiple
        placeholder="Choose people"
        @search=${filterOptions}
        @change=${showFormData}
      >
        ${personOptions()}
      </use-select-panel>
      <p>Form data: <output></output></p>
    </form>
  `,
};

/**
 * `clear()` empties the value and puts the placeholder back, and so does a button with the
 * `--clear` invoker command, where the browser supports invoker commands. A form reset puts back
 * the value it was rendered with.
 */
export const ClearAndReset: Story = {
  render: (args: UseSelectPanel, context) => html`
    ${personStyles}
    <form @reset=${(event: Event) => setTimeout(() => showFormData(event))}>
      <label for="${context.id}-person">Bill to</label>
      <use-select-panel
        id="${context.id}-person"
        name="person_id"
        placeholder=${args.placeholder}
        @search=${filterOptions}
        @change=${showFormData}
      >
        ${personOptions("1")}
      </use-select-panel>
      <button type="button" commandfor="${context.id}-person" command="--clear">Clear</button>
      <button type="reset">Reset</button>
      <p>Form data: <output></output></p>
    </form>
  `,
};

export const Disabled: Story = {
  args: { disabled: true },
};
