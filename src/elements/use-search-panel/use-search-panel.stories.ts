import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseSearchPanel } from "./use-search-panel";
import type { UseOption } from "../use-option/use-option";
import type { UsePickEvent } from "../../utils/use-pick-event";
import "./use-search-panel";
import "../use-option/use-option";
import "../use-control-set/use-control-set";

const tasks = [
  { id: "7", key: "JPC-7", title: "Sand the walnut top", assignee: "mine" },
  { id: "9", key: "JPC-9", title: "Sand drawer fronts", assignee: "mine" },
  { id: "12", key: "JPC-12", title: "Fit the drawer runners", assignee: "all" },
  { id: "14", key: "JPC-14", title: "Oil the legs", assignee: "mine" },
  { id: "15", key: "JPC-15", title: "Cut the back panel", assignee: "all" },
  { id: "18", key: "JPC-18", title: "Order brass pulls", assignee: "all" },
];

function taskOptions(assignee = "all") {
  return tasks.map(
    (task) => html`
      <use-option
        value=${task.id}
        data-assignee=${task.assignee}
        ?hidden=${assignee !== "all" && task.assignee !== assignee}
      >
        <span class="task">
          <small>${task.key}</small>
          <span>${task.title}</span>
        </span>
      </use-option>
    `,
  );
}

const taskStyles = html`
  <style>
    .task {
      display: flex;
      gap: 0.5em;
    }

    .task small {
      font-variant-numeric: tabular-nums;
      opacity: 0.7;
    }

    .hint {
      margin: 0;
      font-size: 0.8em;
      opacity: 0.7;
    }
  </style>
`;

function filterOptions(event: Event) {
  const searchPanel = event.currentTarget as UseSearchPanel;
  const query = searchPanel.query.trim().toLowerCase();
  const assignee =
    searchPanel.querySelector<HTMLInputElement>('[slot="tabs"] input:checked')?.value ?? "all";

  searchPanel.options.forEach((option) => {
    const matchesQuery = option.textContent?.toLowerCase().includes(query) ?? true;
    const matchesAssignee = assignee === "all" || option.dataset.assignee === assignee;
    option.hidden = !(matchesQuery && matchesAssignee);
  });
}

function filterOnTabChange(event: Event) {
  const target = event.target as HTMLElement;

  if (target.closest('[slot="tabs"]')) {
    filterOptions(event);
  }
}

function startTimer(event: Event) {
  const option = event.target as UseOption;
  const searchPanel = event.currentTarget as HTMLElement;
  const output = searchPanel.parentElement?.querySelector("output");
  const task = tasks.find((candidate) => candidate.id === option.value);

  if (output && task) {
    output.value = `Timer started on ${task.key} ${task.title}`;
  }
}

const meta: Meta<UseSearchPanel> = {
  component: "use-search-panel",
  subcomponents: { "use-option": "use-option" },
  title: "Web Components/use-search-panel",
  tags: ["autodocs", "!dev"],
  args: {
    label: "Start timer",
    searchPlaceholder: "Search tasks",
    disabled: false,
  },
  render: (args: UseSearchPanel) => html`
    ${taskStyles}
    <div>
      <use-search-panel
        label=${args.label}
        searchplaceholder=${args.searchPlaceholder}
        ?disabled=${args.disabled}
        @search=${filterOptions}
        @use-pick=${startTimer}
      >
        ${taskOptions()}
      </use-search-panel>
      <output></output>
    </div>
  `,
};

export default meta;
type Story = StoryObj<UseSearchPanel>;

/**
 * The default trigger shows `label`. Choosing a task fires `use-pick` on its option, which this
 * story answers by starting a timer, and the panel closes; nothing is stored or shown as picked.
 * Typing fires `search`, which this story answers by hiding the tasks that don't match.
 */
export const Default: Story = {};

export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
};

/**
 * The first `<button>` inside the search panel replaces the default trigger, with no `slot`
 * needed, and its text names the panel. Controls in the `tabs` slot filter the tasks, and Tab goes
 * round them and the search box. A hint line below the search
 * panel is page markup.
 */
export const StartTimer: Story = {
  render: (_args: UseSearchPanel, context) => html`
    ${taskStyles}
    <div>
      <use-search-panel
        @search=${filterOptions}
        @change=${filterOnTabChange}
        @use-pick=${startTimer}
      >
        <button type="button">Start timer…</button>
        <use-control-set slot="tabs" class="segmented small">
          <label class="appearance-button">
            <input type="radio" name="${context.id}-assignee" value="mine" checked /> Mine
          </label>
          <label class="appearance-button">
            <input type="radio" name="${context.id}-assignee" value="all" /> All
          </label>
        </use-control-set>
        ${taskOptions("mine")}
      </use-search-panel>
      <p class="hint">↑↓ move · ↵ start · esc close</p>
      <output></output>
    </div>
  `,
};

function addLine(event: Event) {
  event.preventDefault();
  const option = event.target as UseOption;
  const searchPanel = event.currentTarget as HTMLElement;
  const list = searchPanel.parentElement?.querySelector("ul");
  const task = tasks.find((candidate) => candidate.id === option.value);

  if (list && task) {
    const item = document.createElement("li");
    item.textContent = `${task.key} ${task.title}`;
    list.append(item);
  }
}

/**
 * Canceling `use-pick` keeps the panel open, for choosing several in a row: here each task adds a
 * line to the invoice. Escape or a click outside closes it.
 */
export const KeepOpen: Story = {
  render: () => html`
    ${taskStyles}
    <div>
      <use-search-panel label="Add a line" @search=${filterOptions} @use-pick=${addLine}>
        ${taskOptions()}
      </use-search-panel>
      <ul></ul>
    </div>
  `,
};

/**
 * An element in the `empty` slot shows while no option is visible, and a screen reader announces
 * its text in place of "No results". Search for something that isn't in the list to see it.
 */
export const EmptyMessage: Story = {
  render: () => html`
    ${taskStyles}
    <div>
      <use-search-panel label="Start timer" @search=${filterOptions} @use-pick=${startTimer}>
        ${taskOptions()}
        <div slot="empty">No tasks match. <a href="#new-task">Add a task</a></div>
      </use-search-panel>
      <output></output>
    </div>
  `,
};

const destinations = [
  { id: "projects", title: "Projects", hash: "#projects" },
  { id: "tasks", title: "Tasks", hash: "#tasks" },
  { id: "invoices", title: "Invoices", hash: "#invoices" },
  { id: "people", title: "People", hash: "#people" },
  { id: "settings", title: "Settings", hash: "#settings" },
];

function showFollowedLink(event: Event) {
  const pick = event as UsePickEvent;
  const option = pick.target as UseOption;
  const searchPanel = pick.currentTarget as HTMLElement;
  const output = searchPanel.parentElement?.querySelector("output");
  const modifiers = (["metaKey", "ctrlKey", "shiftKey", "altKey"] as const)
    .filter((modifier) => pick[modifier])
    .map((modifier) => modifier.replace("Key", ""));
  const link = option.querySelector("a");

  if (output && link) {
    output.value = `Followed ${link.getAttribute("href")}${modifiers.length > 0 ? ` with ${modifiers.join("+")}` : ""}`;
  }
}

/**
 * A command palette for going places: each option holds an `<a href>` with `tabindex="-1"`, since
 * focus stays in the search box. Enter or a click follows the link once `use-pick` isn't canceled,
 * and Cmd/Ctrl+Enter or Cmd/Ctrl-click opens it in a new tab where the browser allows it, because
 * `use-pick` carries the modifier keys and Enter clicks the link with them. The links here only
 * change the hash.
 */
export const Links: Story = {
  render: () => html`
    <div>
      <use-search-panel label="Go to…" @search=${filterOptions} @use-pick=${showFollowedLink}>
        ${destinations.map(
          (destination) => html`
            <use-option value=${destination.id}>
              <a href=${destination.hash} tabindex="-1">${destination.title}</a>
            </use-option>
          `,
        )}
      </use-search-panel>
      <output></output>
    </div>
  `,
};

/**
 * A button anywhere on the page can open the search panel with the `--toggle` invoker command,
 * where the browser supports invoker commands, and the panel anchors below that button.
 */
export const Command: Story = {
  render: (_args: UseSearchPanel, context) => html`
    ${taskStyles}
    <div>
      <button type="button" commandfor="${context.id}-timer" command="--toggle">
        Start timer from anywhere
      </button>
      <use-search-panel
        id="${context.id}-timer"
        label="Start timer"
        @search=${filterOptions}
        @use-pick=${startTimer}
      >
        ${taskOptions()}
      </use-search-panel>
      <output></output>
    </div>
  `,
};

export const Disabled: Story = {
  args: { disabled: true },
};
