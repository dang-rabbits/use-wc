import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";

const stack = "display: flex; flex-direction: column; gap: 1rem; align-items: start;";
const toolbar = "display: flex; gap: 0.5rem; align-items: center;";

const meta: Meta = {
  title: "Design System/use-control-set",
  component: "use-control-set",
  tags: ["autodocs", "!dev", "utility"],
  parameters: {
    allowTheme: true,
    docs: {
      description: {
        component: [
          "`use-control-set` groups adjacent controls into one visual unit: touching sides share a single border, only the two outer ends keep their rounded corners, and a hovered or focused child lifts its border above its neighbors. It renders no markup of its own, so any themed control works as a child, buttons and text inputs alike.",
          "",
          "A set holding any button with a shadow (every variant but `clear` and `auxiliary`) casts one shadow from the set itself instead of one per button, tinted by its most prominent button, so the shadows don't overlap at the seams.",
        ].join("\n"),
      },
    },
  },
};
export default meta;

type Story = StoryObj;

/**
 * A text button followed by an icon-only trigger. The trigger's empty `use-caret` squares itself automatically and opens a `use-menu` of alternate actions. The set casts one shadow for both buttons.
 */
export const SplitButton: Story = {
  name: "Split button",
  render: () => html`
    <use-control-set>
      <button type="button" class="primary">Save</button>
      <button
        type="button"
        class="primary"
        id="use-control-set-split-button-trigger"
        popovertarget="use-control-set-split-button-menu"
        aria-label="More save options"
      >
        <use-caret></use-caret>
      </button>
    </use-control-set>
    <use-menu id="use-control-set-split-button-menu" popover aria-label="More save options">
      <button role="menuitem">Save as&hellip;</button>
      <button role="menuitem">Save a copy</button>
    </use-menu>
  `,
};

/**
 * A `danger` split button takes its shared shadow's tint from the danger button.
 */
export const DangerSplitButton: Story = {
  name: "Danger split button",
  render: () => html`
    <use-control-set>
      <button type="button" class="danger">Delete</button>
      <button
        type="button"
        class="danger"
        popovertarget="use-control-set-danger-split-button-menu"
        aria-label="More delete options"
      >
        <use-caret></use-caret>
      </button>
    </use-control-set>
    <use-menu
      id="use-control-set-danger-split-button-menu"
      popover
      aria-label="More delete options"
    >
      <button role="menuitem">Delete permanently</button>
    </use-menu>
  `,
};

/**
 * A set groups a button with a text input just as readily as with another button.
 */
export const SearchBox: Story = {
  name: "Search box",
  render: () => html`
    <use-control-set>
      <input type="search" placeholder="Search" aria-label="Search" />
      <button type="submit">Go</button>
    </use-control-set>
  `,
};

/**
 * A `use-select-panel-input` joins a set through its trigger and, with `clearable`, its clear button. Only the set's outer corners are round, whichever position the select panel takes and whether or not the clear button is showing.
 */
export const SelectPanel: Story = {
  name: "Select panel",
  render: () => html`
    <div style=${stack}>
      <use-control-set>
        <button type="button">View</button>
        <use-select-panel-input aria-label="Bill to" placeholder="Choose a person" clearable>
          <use-option value="1" selected>Ada Lovelace</use-option>
          <use-option value="2">Grace Hopper</use-option>
        </use-select-panel-input>
      </use-control-set>
      <use-control-set>
        <button type="button">Previous</button>
        <use-select-panel-input aria-label="Attendee" placeholder="Choose a person" clearable>
          <use-option value="1" selected>Ada Lovelace</use-option>
          <use-option value="2">Grace Hopper</use-option>
        </use-select-panel-input>
        <button type="button">Next</button>
      </use-control-set>
      <use-control-set>
        <use-select-panel-input aria-label="Assignee" placeholder="Choose a person" clearable>
          <use-option value="1">Ada Lovelace</use-option>
          <use-option value="2">Grace Hopper</use-option>
        </use-select-panel-input>
        <button type="button">Assign</button>
      </use-control-set>
    </div>
  `,
};

/**
 * Toggle buttons in a set make a formatting toolbar. `aria-pressed="true"` holds a format that's on in its pressed look, and `aria-pressed="mixed"` reads the same way for a selection it only partly covers.
 */
export const Toolbar: Story = {
  render: () => html`
    <div role="toolbar" aria-label="Text formatting">
      <use-control-set>
        <button type="button" aria-label="Bold" aria-pressed="true"><b class="icon">B</b></button>
        <button type="button" aria-label="Italic" aria-pressed="mixed">
          <i class="icon">I</i>
        </button>
        <button type="button" aria-label="Underline" aria-pressed="false">
          <u class="icon">U</u>
        </button>
      </use-control-set>
    </div>
  `,
};

/**
 * A `label.appearance-button` wrapping a radio is a button-styled choice, so a set of them is a radio group: a checked radio holds its label in the pressed look, and the group holds a form value and moves the selection with the arrow keys, with no script. The radio is clipped out of sight but stays focusable, and the label carries its focus ring.
 */
export const RadioGroup: Story = {
  name: "Radio group",
  render: () => html`
    <div role="radiogroup" aria-label="Alignment">
      <use-control-set>
        <label class="appearance-button">
          <input type="radio" name="use-control-set-radio-group-alignment" value="start" checked />
          Start
        </label>
        <label class="appearance-button">
          <input type="radio" name="use-control-set-radio-group-alignment" value="center" /> Center
        </label>
        <label class="appearance-button">
          <input type="radio" name="use-control-set-radio-group-alignment" value="end" /> End
        </label>
      </use-control-set>
    </div>
  `,
};

/**
 * The `segmented` class turns a set into a segmented control: a sunken track whose selected segment is raised as a thumb. `label.appearance-button` radio labels are the native form, so the group holds a form value, keeps exactly one segment selected, and moves the selection with the arrow keys, with no script.
 */
export const Segmented: Story = {
  render: () => html`
    <div role="radiogroup" aria-label="View">
      <use-control-set class="segmented">
        <label class="appearance-button"
          ><input type="radio" name="use-control-set-segmented-view" value="list" checked />
          List</label
        >
        <label class="appearance-button"
          ><input type="radio" name="use-control-set-segmented-view" value="board" /> Board</label
        >
        <label class="appearance-button"
          ><input type="radio" name="use-control-set-segmented-view" value="calendar" />
          Calendar</label
        >
      </use-control-set>
    </div>
  `,
};

/**
 * Adding `primary` or `danger` to a segmented set fills its thumb with that button variant's own fill, border, and text, while the track and the unselected segments stay neutral.
 */
export const SegmentedVariants: Story = {
  name: "Segmented variants",
  render: () => html`
    <div style=${stack}>
      <div role="radiogroup" aria-label="Plan">
        <use-control-set class="segmented primary">
          <label class="appearance-button"
            ><input type="radio" name="use-control-set-segmented-plan" value="monthly" checked />
            Monthly</label
          >
          <label class="appearance-button"
            ><input type="radio" name="use-control-set-segmented-plan" value="yearly" />
            Yearly</label
          >
        </use-control-set>
      </div>
      <div role="radiogroup" aria-label="Retention">
        <use-control-set class="segmented danger">
          <label class="appearance-button"
            ><input type="radio" name="use-control-set-segmented-retention" value="keep" />
            Keep</label
          >
          <label class="appearance-button"
            ><input type="radio" name="use-control-set-segmented-retention" value="purge" checked />
            Purge</label
          >
        </use-control-set>
      </div>
    </div>
  `,
};

/**
 * An icon-only segment squares itself. With `small` it's wider than it is tall, so neighboring segments stay far enough apart to tap. A button needs its own `aria-label`, and a radio label takes its accessible name from an `aria-label` on its radio, since the label has no visible text.
 */
export const SegmentedIcons: Story = {
  name: "Segmented icons",
  render: () => html`
    <div style=${stack}>
      <div role="radiogroup" aria-label="Layout">
        <use-control-set class="segmented">
          <label class="appearance-button">
            <input
              type="radio"
              name="use-control-set-segmented-layout"
              value="list"
              aria-label="List"
              checked
            />
            <span class="icon" aria-hidden="true">&#9776;</span>
          </label>
          <label class="appearance-button">
            <input
              type="radio"
              name="use-control-set-segmented-layout"
              value="grid"
              aria-label="Grid"
            />
            <span class="icon" aria-hidden="true">&#9638;</span>
          </label>
        </use-control-set>
      </div>
      <div role="group" aria-label="Sort direction">
        <use-control-set class="segmented small">
          <button type="button" aria-label="Ascending" aria-pressed="true">
            <span class="icon" aria-hidden="true">&uarr;</span>
          </button>
          <button type="button" aria-label="Descending" aria-pressed="false">
            <span class="icon" aria-hidden="true">&darr;</span>
          </button>
        </use-control-set>
      </div>
    </div>
  `,
};

/**
 * Adding `small` to a segmented set makes the track as tall as a small button, with a small button's radius, and gives every segment a small button's font size and inline padding. The class goes on the set rather than on each segment, since the track's radius has to match its segments.
 */
export const SegmentedSmall: Story = {
  name: "Segmented small",
  render: () => html`
    <div role="radiogroup" aria-label="Density">
      <use-control-set class="segmented small">
        <label class="appearance-button"
          ><input type="radio" name="use-control-set-segmented-density" value="compact" checked />
          Compact</label
        >
        <label class="appearance-button"
          ><input type="radio" name="use-control-set-segmented-density" value="comfortable" />
          Comfortable</label
        >
      </use-control-set>
    </div>
  `,
};

/**
 * A segmented set is as tall as an input, select, or button, so they line up in a toolbar. With `small`, it matches a small button.
 */
export const SegmentedToolbar: Story = {
  name: "Segmented in a toolbar",
  render: () => html`
    <div style=${stack}>
      <div style=${toolbar}>
        <input type="text" aria-label="Search" placeholder="Search" />
        <use-control-set class="segmented" role="group" aria-label="View">
          <button type="button" aria-pressed="true">Board</button>
          <button type="button" aria-pressed="false">List</button>
        </use-control-set>
        <button type="button">Filter</button>
      </div>
      <div style=${toolbar}>
        <use-control-set class="segmented small" role="group" aria-label="Small view">
          <button type="button" aria-pressed="true">Board</button>
          <button type="button" aria-pressed="false">List</button>
        </use-control-set>
        <button type="button" class="small">Filter</button>
      </div>
    </div>
  `,
};

/**
 * Buttons with `aria-pressed` work as segments when a script decides which one is selected, keeping exactly one set to `"true"`. Only `aria-pressed="true"` raises the thumb, since a segmented control is single choice.
 */
export const SegmentedButtons: Story = {
  name: "Segmented buttons",
  render: () => html`
    <div role="group" aria-label="Range">
      <use-control-set class="segmented">
        <button type="button" aria-pressed="true">Day</button>
        <button type="button" aria-pressed="false">Week</button>
        <button type="button" aria-pressed="false">Month</button>
      </use-control-set>
    </div>
  `,
};

/**
 * `a.appearance-button` links work as segments when the URL decides which one is selected: `aria-current="page"` raises the current section's thumb. Wrap the set in a labelled `nav`.
 */
export const SegmentedLinks: Story = {
  name: "Segmented links",
  render: () => html`
    <nav aria-label="Sections">
      <use-control-set class="segmented">
        <a class="appearance-button" href="#" aria-current="page">Overview</a>
        <a class="appearance-button" href="#">Activity</a>
        <a class="appearance-button" href="#">Settings</a>
      </use-control-set>
    </nav>
  `,
};

/**
 * Pagination doesn't need its own class: wrap `a.appearance-button` links in a set inside a labelled `nav`. `aria-current="page"` holds the current page in its pressed look, and a plain `span` renders as a static cell for the gap between page ranges.
 */
export const Pagination: Story = {
  render: () => html`
    <nav aria-label="Pagination">
      <use-control-set>
        <a class="appearance-button" href="#">Previous</a>
        <a class="appearance-button" href="#">1</a>
        <a class="appearance-button" href="#" aria-current="page">2</a>
        <a class="appearance-button" href="#">3</a>
        <span aria-hidden="true">&hellip;</span>
        <a class="appearance-button" href="#">10</a>
        <a class="appearance-button" href="#">Next</a>
      </use-control-set>
    </nav>
  `,
};
