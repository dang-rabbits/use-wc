import { LitElement, css, html } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { AnchorController } from "../../controllers/anchor-controller";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { anchorPositioningStyles } from "../../utils/anchor-positioning-styles";
import { defaultedProperty } from "../../utils/defaulted-property";

const HOVER_OPEN_DELAY = 250;
const HOVER_CLOSE_DELAY = 150;
const LONG_PRESS_DELAY = 500;
const LONG_PRESS_MOVE_TOLERANCE = 10;
const NATIVE_LONG_PRESS_SELECTOR =
  "a[href], area[href], input, textarea, select, [contenteditable]";

const openTooltips = new Set<UseTooltip>();

/**
 * `use-tooltip` shows a short text hint for another element on hover, keyboard focus and long
 * press, such as what an icon-only button does or its keyboard shortcut:
 *
 * ```html
 * <button type="button" id="archive" aria-label="Archive">…</button>
 * <use-tooltip target="archive">Moves it out of your inbox <kbd>E</kbd></use-tooltip>
 * ```
 *
 * Put it after its target, in the same DOM tree. It's text only: links, buttons and anything else
 * interactive belong in a popover.
 *
 * ## Opening and closing
 *
 * - **Hover:** opens after a short delay, or right away if the pointer comes from a target whose
 *   tooltip is still open. It stays open while the pointer is on the target or the tooltip.
 * - **Keyboard focus:** opens right away, and closes when focus leaves.
 * - **Touch:** holding the target opens it without activating the target, and tapping elsewhere
 *   closes it. Links and form fields keep the browser's own long press.
 * - **Escape** closes it without closing a dialog or popover around it, and activating the target
 *   closes it too. It then stays closed until the user leaves the target and comes back.
 *
 * Only one tooltip is open at a time. It's a `popover="hint"`, so it doesn't close open menus or
 * popovers, and it fires the native `beforetoggle` and `toggle` events. A `disabled` button can't
 * be focused, so use `aria-disabled="true"` on one that needs a tooltip.
 *
 * ## Accessibility
 *
 * Like `use-badge`, the tooltip describes its target by adding itself to the target's
 * `ariaDescribedByElements`, keeping any descriptions already there.
 *
 * - `options="label"` names the target instead, so an icon button doesn't need an `aria-label`.
 *   Everything in the tooltip becomes the name, including a `<kbd>`.
 * - `options="noaria"` leaves the target alone, for a tooltip that repeats its target's name.
 *
 * If something removes that reference, the tooltip adds it back the next time the user hovers,
 * focuses or presses the target. The `use-wc/morph` hooks keep a morph from removing it.
 *
 * @slot - The hint's text.
 * @state anchored `use-tooltip:state(anchored)`: Set once the tooltip is positioned against its
 * target.
 * @attr target - Id of the element the tooltip is for, resolved in the tooltip's own tree.
 * @attr anchoralign `"<block> <inline>"`, the block side `"start" | "end"` and the inline alignment
 * `"start" | "center" | "end"`: Aligns the tooltip relative to its target. Defaults to
 * `"start center"`, centered above it.
 * @attr options - Space-separated feature flags. `label` names the target instead of describing it,
 * and `noaria` does neither.
 */
@customElement("use-tooltip")
export class UseTooltip extends LitElement {
  #internals: ElementInternals;
  #anchorController: AnchorController;
  #attributes = new LightDomAttributesController(this);
  #rootListeners: AbortController | null = null;
  #openListeners: AbortController | null = null;
  #hoverTimer: number | undefined;
  #pressTimer: number | undefined;
  #pressOrigin = { x: 0, y: 0 };
  #hovered = false;
  #hoveredWhileOpen = false;
  #focused = false;
  #dismissed = false;
  #suppressClick = false;

  @property({ type: String, reflect: true })
  target?: string;

  @defaultedProperty("start center")
  declare anchoralign: string;

  @defaultedProperty("")
  declare options: string;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.#internals.role = "tooltip";
    this.#anchorController = new AnchorController(this, this.#internals, "--usewc-tooltip");
    this.addEventListener("beforetoggle", this.#handleBeforeToggle);
  }

  /** The element the tooltip is for, looked up from `target` each time. */
  get targetElement(): HTMLElement | null {
    if (!this.target || !this.isConnected) {
      return null;
    }

    return (this.getRootNode() as Document | ShadowRoot).getElementById(this.target);
  }

  get #isOpen() {
    return this.matches(":popover-open");
  }

  connectedCallback() {
    super.connectedCallback();
    this.#attributes.set(this, { popover: "hint" });
    this.#connectTarget();

    this.#rootListeners = new AbortController();
    const root = this.getRootNode();
    const options = { capture: true, signal: this.#rootListeners.signal };
    const listeners: Record<string, (event: any) => void> = {
      pointerover: this.#handlePointerOver,
      pointerout: this.#handlePointerOut,
      pointerdown: this.#handlePointerDown,
      pointermove: this.#handlePointerMove,
      pointerup: this.#cancelPress,
      pointercancel: this.#cancelPress,
      contextmenu: this.#handleContextMenu,
      click: this.#handleClick,
      focusin: this.#handleFocusIn,
      focusout: this.#handleFocusOut,
    };

    for (const [type, listener] of Object.entries(listeners)) {
      root.addEventListener(type, listener, options);
    }
  }

  disconnectedCallback() {
    this.#rootListeners?.abort();
    this.#cancelPress();
    window.clearTimeout(this.#hoverTimer);
    this.#handleClosed();
    this.#hovered = false;
    this.#focused = false;
    this.#dismissed = false;
    this.#suppressClick = false;
    super.disconnectedCallback();
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("target") || changed.has("options")) {
      this.#attributes.releaseExcept([this]);
      this.#connectTarget();
    }
  }

  #connectTarget() {
    const target = this.targetElement;
    this.#attributes.releaseExcept(target ? [this, target] : [this]);

    if (!target) {
      return;
    }

    const options = this.options.split(/\s+/);

    if (options.includes("noaria")) {
      return;
    }

    if (options.includes("label")) {
      this.#attributes.setReferences(target, { ariaLabelledByElements: [this] });
    } else {
      this.#attributes.includeReferences(target, { ariaDescribedByElements: [this] });
    }
  }

  #show(popover: "hint" | "manual" = "hint") {
    const target = this.targetElement;

    if (!target || this.#isOpen) {
      return;
    }

    openTooltips.forEach((tooltip) => tooltip.hidePopover());
    this.#attributes.set(this, { popover });
    this.#anchorController.anchorElement = target;
    this.showPopover();
  }

  #hide() {
    window.clearTimeout(this.#hoverTimer);

    if (this.#isOpen) {
      this.hidePopover();
    }
  }

  #dismiss() {
    this.#dismissed = true;
    this.#hide();
  }

  #handleBeforeToggle = (event: ToggleEvent) => {
    if (event.newState === "open") {
      this.#handleOpened();
    } else {
      this.#handleClosed();
    }
  };

  #handleOpened() {
    openTooltips.add(this);
    this.#hoveredWhileOpen = this.#hovered;
    this.#openListeners?.abort();
    this.#openListeners = new AbortController();
    const options = { capture: true, signal: this.#openListeners.signal };
    this.ownerDocument.addEventListener("keydown", this.#handleKeyDown, options);
    this.ownerDocument.addEventListener("pointerdown", this.#handleOutsidePointerDown, options);
  }

  #handleClosed() {
    this.#openListeners?.abort();
    this.#openListeners = null;
    openTooltips.delete(this);
    this.#hoveredWhileOpen = false;
  }

  #isOnTarget(event: Event) {
    const target = this.targetElement;
    return target !== null && event.composedPath().includes(target);
  }

  #isWithin(node: EventTarget | null) {
    return node instanceof Node && (this.contains(node) || !!this.targetElement?.contains(node));
  }

  #handlePointerOver = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      this.#setHovered(this.#isOnTarget(event) || event.composedPath().includes(this));
    }
  };

  #handlePointerOut = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      this.#setHovered(this.#isWithin(event.relatedTarget));
    }
  };

  #setHovered(hovered: boolean) {
    if (hovered === this.#hovered) {
      return;
    }

    this.#hovered = hovered;
    window.clearTimeout(this.#hoverTimer);

    if (hovered) {
      this.#dismissed = false;
      this.#connectTarget();

      if (this.#isOpen) {
        this.#hoveredWhileOpen = true;
      } else if (Array.from(openTooltips).some((tooltip) => tooltip.#hoveredWhileOpen)) {
        this.#show();
      } else {
        this.#hoverTimer = window.setTimeout(() => this.#show(), HOVER_OPEN_DELAY);
      }
    } else if (!this.#focused || this.#dismissed) {
      this.#hoverTimer = window.setTimeout(() => this.#hide(), HOVER_CLOSE_DELAY);
    }
  }

  #handleFocusIn = (event: FocusEvent) => {
    const [focusedElement] = event.composedPath();
    const focused =
      this.#isOnTarget(event) && (focusedElement as Element).matches(":focus-visible");

    if (focused === this.#focused) {
      return;
    }

    this.#focused = focused;

    if (focused) {
      this.#dismissed = false;
      this.#connectTarget();
      window.clearTimeout(this.#hoverTimer);
      this.#show();
    }
  };

  #handleFocusOut = (event: FocusEvent) => {
    if (!this.#focused || this.#isWithin(event.relatedTarget)) {
      return;
    }

    if (!this.ownerDocument.hasFocus()) {
      this.#dismiss();
      return;
    }

    this.#focused = false;

    if (!this.#hovered) {
      this.#hide();
    }
  };

  #handlePointerDown = (event: PointerEvent) => {
    this.#cancelPress();
    this.#suppressClick = false;

    if (event.pointerType !== "touch" || !event.isPrimary || !this.#isOnTarget(event)) {
      return;
    }

    const hasNativeLongPress = event
      .composedPath()
      .some((node) => node instanceof Element && node.matches(NATIVE_LONG_PRESS_SELECTOR));

    if (hasNativeLongPress) {
      return;
    }

    this.#connectTarget();
    this.#pressOrigin = { x: event.clientX, y: event.clientY };
    this.#pressTimer = window.setTimeout(this.#completePress, LONG_PRESS_DELAY);
  };

  #handlePointerMove = (event: PointerEvent) => {
    if (this.#pressTimer === undefined) {
      return;
    }

    const distance = Math.hypot(
      event.clientX - this.#pressOrigin.x,
      event.clientY - this.#pressOrigin.y,
    );

    if (distance > LONG_PRESS_MOVE_TOLERANCE) {
      this.#cancelPress();
    }
  };

  #cancelPress = () => {
    window.clearTimeout(this.#pressTimer);
    this.#pressTimer = undefined;
  };

  /**
   * Opens as a `manual` popover, since lifting the finger would light-dismiss a `hint` that opened
   * while it was down.
   */
  #completePress = () => {
    this.#cancelPress();
    this.#suppressClick = true;
    this.#show("manual");
  };

  #handleContextMenu = (event: Event) => {
    if (!this.#isOnTarget(event)) {
      return;
    }

    if (this.#pressTimer !== undefined) {
      this.#completePress();
    }

    if (this.#suppressClick) {
      event.preventDefault();
    }
  };

  #handleClick = (event: MouseEvent) => {
    if (!this.#isOnTarget(event)) {
      return;
    }

    if (this.#suppressClick && event.detail > 0) {
      this.#suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    this.#dismiss();
  };

  #handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      this.#dismiss();
    }
  };

  #handleOutsidePointerDown = (event: PointerEvent) => {
    if (!this.#isOnTarget(event) && !event.composedPath().includes(this)) {
      this.#dismiss();
    }
  };

  render() {
    return html`<slot></slot>`;
  }

  static styles = [
    anchorPositioningStyles(":popover-open"),
    css`
      :host {
        box-sizing: border-box;
        inline-size: fit-content;
        max-inline-size: min(20rem, 100%);
        margin: 0.25rem 0;
        border: 1px solid CanvasText;
        padding: 0.25rem 0.5rem;
        background: Canvas;
        color: CanvasText;
        font-size: 0.875rem;
        line-height: 1.4;
        overflow-wrap: break-word;
      }

      :host(:not(:popover-open)) {
        display: none;
      }

      :host(:popover-open:not([anchoralign])) {
        position-area: block-start span-all;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "use-tooltip": UseTooltip;
  }
}
