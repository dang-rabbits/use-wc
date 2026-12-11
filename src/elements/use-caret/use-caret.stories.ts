import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { UseCaret } from "./use-caret";
import "../use-menu/use-menu";

const meta: Meta<UseCaret> = {
  component: "use-caret",
  title: "Web Components/use-caret",
  tags: ["autodocs", "!dev", "utility"],
  // icon/nestedIcon are static, page-wide hooks — Storybook doesn't reload the module between
  // sibling stories, so without this reset, viewing GlobalDefaultCaretViaCustomIcon would leave
  // every other story on this page showing its caret too.
  decorators: [
    (story) => {
      UseCaret.icon = undefined;
      UseCaret.nestedIcon = undefined;
      return story();
    },
  ],
  render: () => html`
    <button id="use-caret-demo" popovertarget="use-caret-demo-menu">
      <use-caret>Menu</use-caret>
    </button>
    <use-menu id="use-caret-demo-menu" popover aria-label="Menu">
      <button role="menuitem">menu item 1</button>
      <button role="menuitem">menu item 2</button>
      <button role="menuitem">menu item 3</button>
    </use-menu>
  `,
};

export default meta;
type Story = StoryObj<UseCaret>;

export const Default: Story = {
  parameters: {
    showPanel: false,
  },
};

function themedTrigger(className: string, label: string) {
  const id = `use-caret-theme-${label.toLowerCase().replaceAll(" ", "-")}`;
  return html`
    <button id="${id}-trigger" class=${className} popovertarget="${id}-menu">
      <use-caret>${label}</use-caret>
    </button>
    <use-menu id="${id}-menu" popover aria-label=${label}>
      <button role="menuitem">Open&hellip;</button>
      <button role="menuitem">Save</button>
    </use-menu>
  `;
}

/** The caret scales with each button size and takes its color from each button variant. */
export const Theme: Story = {
  ...Default,
  parameters: { ...Default.parameters, allowTheme: true },
  render: () => html`
    <div style="display: flex; flex-direction: column; gap: 1rem;">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;">
        ${themedTrigger("extra-small", "Extra small")} ${themedTrigger("small", "Small")}
        ${themedTrigger("", "Base")} ${themedTrigger("large", "Large")}
        ${themedTrigger("extra-large", "Extra large")}
      </div>
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;">
        ${themedTrigger("primary", "Primary")} ${themedTrigger("danger", "Danger")}
        ${themedTrigger("clear", "Clear")} ${themedTrigger("auxiliary", "Auxiliary")}
      </div>
    </div>
  `,
};

/** The `icon` slot replaces the default caret glyph entirely. */
export const CustomIconViaSlot: Story = {
  render: () => html`
    <button id="use-caret-custom-icon" popovertarget="use-caret-custom-icon-menu">
      <use-caret>
        Menu
        <span slot="icon" aria-hidden="true">＋</span>
      </use-caret>
    </button>
    <use-menu id="use-caret-custom-icon-menu" popover aria-label="Menu">
      <button role="menuitem">menu item 1</button>
      <button role="menuitem">menu item 2</button>
      <button role="menuitem">menu item 3</button>
    </use-menu>
  `,
};

/**
 * For a caret that isn't just a CSS swap — different markup, an icon font, logic beyond a mask —
 * set the static `UseCaret.icon` hook (and `UseCaret.nestedIcon` for submenu triggers). Every
 * `<use-caret>` in the page picks them up; consumers keep writing the same tag, no new element to
 * register or remember to use. Do this once, as early as possible (an app's entry point, before
 * any triggers connect) — Lit calls `render()` fresh on every update, so an instance only
 * reflects the change once something causes it to re-render, and the hook applies globally for
 * the rest of the page's lifetime, this story included. A bare string, as here, sidesteps any
 * risk of a `TemplateResult` built from a different `lit-html` copy than this component's own —
 * pass a function instead when the icon needs richer logic.
 *
 * ```ts
 * import { UseCaret } from "use-wc";
 *
 * UseCaret.icon = "→";
 * ```
 *
 * Rendered in its own iframe on the Docs page (`docs.story.inline: false`) rather than just
 * relying on the meta-level decorator: the Docs page otherwise mounts every story's markup
 * together, in a batch, into one shared document — so by the time any `<use-caret>` on the page
 * actually connects and reads the static, this story has already flipped it, and every sibling's
 * caret picks up "→" too, regardless of the decorator resetting it before each story *starts*. An
 * iframed story gets its own document and its own fresh module graph, so its static mutation
 * can't reach the rest of the page. Viewed standalone in Canvas, only one story mounts at a time
 * in the first place, so the decorator's reset works as intended there either way.
 */
export const GlobalDefaultCaretViaCustomIcon: Story = {
  parameters: { docs: { story: { inline: false } } },
  render: () => {
    UseCaret.icon = "→";

    return html`
      <button id="use-caret-custom-icon-hook" popovertarget="use-caret-custom-icon-hook-menu">
        <use-caret>Menu</use-caret>
      </button>
      <use-menu id="use-caret-custom-icon-hook-menu" popover aria-label="Menu">
        <button role="menuitem">menu item 1</button>
      </use-menu>
    `;
  },
};
