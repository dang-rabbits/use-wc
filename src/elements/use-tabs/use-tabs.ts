import { LitElement, css, html } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { tabbable } from "tabbable";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { defaultedProperty } from "../../utils/defaulted-property";
import { InlineDirectionElement } from "../../utils/inline-direction-element";

const TAB_SELECTOR = "button[aria-controls]";
const DISABLED_SELECTOR = ':disabled, [aria-disabled="true"]';
const WATCHED_ATTRIBUTES = ["id", "aria-controls", "aria-disabled", "disabled"];

/**
 * The `use-tab-change` event `use-tabs` fires when the user picks another tab, before its panel
 * shows. Cancel it to keep the current tab selected. It doesn't bubble, so tabs nested in a panel
 * never reach the outer element's listeners.
 */
export class UseTabChangeEvent extends Event {
  /** The id of the panel about to show. */
  readonly selected: string;

  constructor(selected: string) {
    super("use-tab-change", { cancelable: true });
    this.selected = selected;
  }
}

/**
 * Tabs made of your own buttons and panels, showing one panel at a time. Each direct child
 * `<button>` with `aria-controls` is a tab, and the direct child with that `id` is its panel:
 *
 * ```html
 * <use-tabs aria-label="Project" selected="activity">
 *   <button type="button" aria-controls="overview">Overview</button>
 *   <button type="button" aria-controls="activity">Activity</button>
 *   <section id="overview">…</section>
 *   <section id="activity">…</section>
 * </use-tabs>
 * ```
 *
 * Name the set of tabs with `aria-label` or `aria-labelledby`. The element adds the `tab` and
 * `tabpanel` roles, the selected state and the panel's name, and only renders the selected panel;
 * a direct child that belongs to no tab isn't shown.
 *
 * Pressing <kbd>Tab</kbd> moves to the selected tab, then on to its panel. The arrow keys move between
 * tabs, following the text direction, and <kbd>Home</kbd> and <kbd>End</kbd> go to the first and
 * last. Disabled tabs are skipped. Moving to a tab selects it, unless `activation="manual"` leaves
 * that to <kbd>Enter</kbd> or <kbd>Space</kbd>, which suits panels that are slow to load.
 *
 * Tabs that go to another page are links: put them in a `<nav class="tabs">` instead, which the
 * design system gives the same look.
 *
 * @slot - The tabs and their panels
 * @csspart tablist - The row or column of tabs
 * @csspart panel - The container around the selected panel
 * @attr orientation `"horizontal" | "vertical"`: The direction the tabs run in, `horizontal` by
 * default. Vertical tabs sit beside the panel and use the up and down arrow keys.
 * @attr activation `"auto" | "manual"`: Whether the arrow keys select a tab, the default, or only
 * move focus to it.
 * @fires {UseTabChangeEvent} use-tab-change - Fired when the user picks another tab, before its panel shows, with the
 * panel's id as `event.selected`. Cancel it to keep the current tab.
 */
@customElement("use-tabs")
export class UseTabs extends InlineDirectionElement(LitElement) {
  static shadowRootOptions: ShadowRootInit = {
    ...LitElement.shadowRootOptions,
    slotAssignment: "manual",
  };

  static override get observedAttributes() {
    return [...super.observedAttributes, "aria-label", "aria-labelledby"];
  }

  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    :host([orientation="vertical"]) {
      display: flex;
      align-items: start;
    }

    [part="tablist"] {
      display: flex;
      overflow: auto;
    }

    :host([orientation="vertical"]) [part="tablist"] {
      flex: none;
      flex-direction: column;
    }

    :host([orientation="vertical"]) [part="panel"] {
      flex: 1;
      min-inline-size: 0;
    }

    ::slotted(button) {
      flex: none;
    }

    ::slotted([aria-selected="true"]) {
      text-decoration: underline;
    }
  `;

  @defaultedProperty("horizontal")
  declare orientation: "horizontal" | "vertical";

  @defaultedProperty("auto")
  declare activation: "auto" | "manual";

  @query('[part="tablist"]', true)
  private tabList!: HTMLElement;

  @query("#tabs", true)
  private tabSlot!: HTMLSlotElement;

  @query("#panel", true)
  private panelSlot!: HTMLSlotElement;

  #attributes = new LightDomAttributesController(this);
  #observer = new MutationObserver((records) => this.#handleMutations(records));
  #requested: string | null = null;
  #focusedTab: HTMLButtonElement | null = null;
  #shownTab: HTMLButtonElement | null = null;
  #warned = new WeakSet<Element>();

  /**
   * The id of the selected tab's panel. The attribute sets the tab to start with, and isn't
   * updated when the user picks another; read the property for that. When it matches no enabled
   * tab, the first enabled tab is selected.
   */
  @property()
  get selected(): string | null {
    const tab = this.#selectedTab;
    return tab ? panelId(tab) : this.#requested;
  }

  set selected(selected: string | null) {
    this.#requested = selected;
  }

  get #tabs() {
    return Array.from(this.children).filter((child): child is HTMLButtonElement =>
      child.matches(TAB_SELECTOR),
    );
  }

  get #selectedTab() {
    const enabledTabs = this.#tabs.filter(isEnabled);
    return enabledTabs.find((tab) => panelId(tab) === this.#requested) ?? enabledTabs[0] ?? null;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      attributeFilter: WATCHED_ATTRIBUTES,
    });
    this.requestUpdate();
  }

  disconnectedCallback() {
    this.#observer.disconnect();
    this.#focusedTab = null;
    super.disconnectedCallback();
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    super.attributeChangedCallback(name, oldValue, newValue);

    if (name === "aria-label" || name === "aria-labelledby") {
      this.requestUpdate();
    }
  }

  protected updated() {
    this.tabList.ariaLabel = this.getAttribute("aria-label");
    this.tabList.ariaLabelledByElements = this.ariaLabelledByElements;

    if (this.isConnected) {
      this.#syncTabs();
    }
  }

  #handleMutations(records: MutationRecord[]) {
    const affectsTabs = records.some(
      ({ type, target }) => (type === "childList" ? target : target.parentNode) === this,
    );

    if (affectsTabs) {
      this.requestUpdate();
    }
  }

  #panelFor(tab: HTMLButtonElement) {
    return Array.from(this.children).find(
      (child) => child.id === panelId(tab) && !child.matches(TAB_SELECTOR),
    ) as HTMLElement | undefined;
  }

  #syncTabs() {
    const tabs = this.#tabs;
    const selectedTab = this.#selectedTab;
    const selectedPanel = selectedTab && this.#panelFor(selectedTab);
    const panels = tabs.map((tab) => this.#panelFor(tab)).filter((panel) => panel != null);

    this.#requested ??= selectedTab && panelId(selectedTab);
    this.#attributes.releaseExcept([...tabs, ...panels]);
    this.tabSlot.assign(...tabs);
    this.panelSlot.assign(...(selectedPanel ? [selectedPanel] : []));

    for (const tab of tabs) {
      this.#attributes.set(tab, { role: "tab", "aria-selected": String(tab === selectedTab) });

      const panel = this.#panelFor(tab);

      if (panel) {
        this.#attributes.set(panel, { role: "tabpanel" });
        this.#attributes.setReferences(panel, { ariaLabelledByElements: [tab] });
        this.#syncPanelTabStop(panel, panel === selectedPanel);
      }
    }

    this.#syncTabStops();
    this.#warnAboutUnmatched(tabs, panels);

    if (selectedTab !== this.#shownTab) {
      this.#shownTab = selectedTab;
      this.#revealTab(selectedTab);
    }
  }

  #syncTabStops() {
    const tabs = this.#tabs;
    const tabStop =
      this.#focusedTab && tabs.includes(this.#focusedTab) ? this.#focusedTab : this.#selectedTab;

    for (const tab of tabs) {
      this.#attributes.set(tab, { tabindex: tab === tabStop ? "0" : "-1" });
    }
  }

  #syncPanelTabStop(panel: HTMLElement, selected: boolean) {
    const owned = this.#attributes.has(panel, "tabindex");

    if (!owned && panel.hasAttribute("tabindex")) {
      return;
    }

    if (selected && tabbable(panel, { getShadowRoot: true }).length === 0) {
      this.#attributes.set(panel, { tabindex: "0" });
    } else if (owned) {
      this.#attributes.set(panel, { tabindex: null });
    }
  }

  #revealTab(tab: HTMLButtonElement | null) {
    if (!tab) {
      return;
    }

    const tabBox = tab.getBoundingClientRect();
    const listBox = this.tabList.getBoundingClientRect();

    this.tabList.scrollBy({
      left: Math.min(0, tabBox.left - listBox.left) || Math.max(0, tabBox.right - listBox.right),
      top: Math.min(0, tabBox.top - listBox.top) || Math.max(0, tabBox.bottom - listBox.bottom),
      behavior: "instant",
    });
  }

  #warnAboutUnmatched(tabs: HTMLButtonElement[], panels: HTMLElement[]) {
    if (document.readyState === "loading") {
      return;
    }

    for (const child of this.children) {
      const isTab = tabs.includes(child as HTMLButtonElement);
      const matched = isTab
        ? this.#panelFor(child as HTMLButtonElement) != null
        : panels.includes(child as HTMLElement) || child.matches("script, style, template");

      if (matched || this.#warned.has(child)) {
        continue;
      }

      this.#warned.add(child);
      console.warn(
        isTab
          ? `use-wc: a <use-tabs> tab has aria-controls="${child.getAttribute("aria-controls")}", but no direct child has that id.`
          : "use-wc: a direct child of <use-tabs> isn't shown because it's neither a <button> with aria-controls nor a panel one points to.",
        child,
      );
    }
  }

  #select(tab: HTMLButtonElement) {
    if (tab === this.#selectedTab) {
      return;
    }

    const selected = panelId(tab);

    const change = new UseTabChangeEvent(selected);

    if (this.dispatchEvent(change)) {
      this.selected = selected;
    }
  }

  #tabFromEvent(event: Event) {
    const target = event.target as Element;
    return this.#tabs.find((tab) => tab.contains(target));
  }

  #handleClick(event: MouseEvent) {
    const tab = this.#tabFromEvent(event);

    if (!tab) {
      return;
    }

    event.preventDefault();

    if (isEnabled(tab)) {
      this.#select(tab);
    }
  }

  #handleKeyDown(event: KeyboardEvent) {
    const currentTab = this.#tabFromEvent(event);
    const hasModifier = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

    if (!currentTab || hasModifier || event.defaultPrevented) {
      return;
    }

    const tab = this.#tabForKey(event.key, currentTab);

    if (!tab) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    tab.focus();

    if (this.activation !== "manual") {
      this.#select(tab);
    }
  }

  #tabForKey(key: string, currentTab: HTMLButtonElement) {
    const tabs = this.#tabs.filter((tab) => tab === currentTab || isEnabled(tab));
    const currentIndex = tabs.indexOf(currentTab);
    const isVertical = this.orientation === "vertical";

    switch (isVertical ? key : this.inlineArrowKey(key)) {
      case isVertical ? "ArrowDown" : "ArrowRight":
        return tabs[(currentIndex + 1) % tabs.length];
      case isVertical ? "ArrowUp" : "ArrowLeft":
        return tabs.at(currentIndex - 1);
      case "Home":
        return tabs.find(isEnabled);
      case "End":
        return tabs.filter(isEnabled).at(-1);
      default:
        return undefined;
    }
  }

  #handleFocusIn(event: FocusEvent) {
    this.#focusedTab = this.#tabFromEvent(event) ?? null;
    this.#syncTabStops();
    this.requestUpdate();
  }

  #handleFocusOut() {
    this.#focusedTab = null;
    this.#syncTabStops();
  }

  render() {
    return html`
      <div
        part="tablist"
        role="tablist"
        aria-orientation=${this.orientation}
        @click=${this.#handleClick}
        @keydown=${this.#handleKeyDown}
        @focusin=${this.#handleFocusIn}
        @focusout=${this.#handleFocusOut}
      >
        <slot id="tabs"></slot>
      </div>
      <div part="panel"><slot id="panel"></slot></div>
    `;
  }
}

function panelId(tab: HTMLButtonElement) {
  return tab.getAttribute("aria-controls") ?? "";
}

function isEnabled(tab: HTMLButtonElement) {
  return !tab.matches(DISABLED_SELECTOR);
}

declare global {
  interface HTMLElementTagNameMap {
    "use-tabs": UseTabs;
  }
}
