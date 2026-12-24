import { html, css, TemplateResult, CSSResultGroup } from "lit";
import { property, query } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { getDayNames, getLocaleFirstDay, getMonthNames } from "../../utils/date-time-aria-labels";
import { map } from "lit/directives/map.js";
import { tabbable } from "tabbable";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { InlineDirectionElement } from "../../utils/inline-direction-element";
import { keyed } from "lit/directives/keyed.js";

import { dateTimeFormat } from "../../utils/intl-formatters";
import { LocaleDigitsElement } from "../../utils/locale-digits-element";
import strings from "./use-calendar.strings.json";

import "../use-calendarday/use-calendarday";

type LitHtml = typeof html;

/** The day cell passed to {@link UseCalendarRenderDay}. */
export type UseCalendarDayData = {
  day: number;
  localizedDay: string;
  date: string;
};

/**
 * Renders the content of a single day cell. Called for every cell in the
 * grid, including leading and trailing filler cells from the previous and
 * next month, so `date` may fall outside the displayed month.
 *
 * `day` is the numeric day of month (not zero-padded); `localizedDay` is that
 * day written in the locale's numbering system (e.g. `١٤` for `ar-EG`); `date`
 * is the ISO `YYYY-MM-DD` string for that cell. The `html` argument is Lit's tag
 * function, passed in so consumers do not need to import `lit` themselves —
 * use it to return markup, since a plain returned string is escaped.
 *
 * The result only controls the cell's inner content, not the cell wrapper's
 * `part` or ARIA attributes. Light DOM content slotted into
 * `date-{YYYY-MM-DD}` replaces the result for that date.
 *
 * See the `renderDay` usage examples on `UseDatePicker`/`UseWeekPicker` — this
 * type's own docblock isn't picked up by the custom-elements-manifest
 * analyzer (it only reads class and member JSDoc), so it never reaches the
 * generated docs or Storybook.
 */
export type UseCalendarRenderDay = (
  data: UseCalendarDayData,
  html: LitHtml,
) => TemplateResult | string;

/**
 * Base class for calendar grid pickers. Provides the grid layout, keyboard
 * navigation, month/year picker panel, and focus management. Subclasses
 * register as a custom element and implement value handling by overriding
 * `handleDayClick` and `handleConfirmKey`.
 *
 * @slot header-start - Content before the title in the header
 * @slot title - Title showing the month and year
 * @slot controls - Navigation controls (previous, today, next buttons)
 * @slot header-end - Content after the controls in the header
 * @slot date-{YYYY-MM-DD} - Per-date content that replaces the default day number
 * @csspart header - The header container
 * @csspart title - The title text
 * @csspart title-month - The month part of the title
 * @csspart title-literal - Literal text in the title
 * @csspart title-year - The year part of the title
 * @csspart controls - The controls slot container
 * @csspart control - Individual control button
 * @csspart control-previous - Previous month button
 * @csspart control-today - Today button
 * @csspart control-next - Next month button
 * @csspart control-icon - Arrow glyph inside the previous and next buttons, mirrored in right-to-left layouts
 * @csspart grid - The main calendar grid
 * @csspart grid-header - The header row with day names
 * @csspart grid-header-cell - Individual day name header cell
 * @csspart grid-body - The container for calendar weeks
 * @csspart row - A row of days
 * @csspart day - A day cell
 * @csspart day-empty - An empty day cell (from previous/next month)
 * @csspart day-selected - A selected day cell
 * @csspart day-today - The current date cell
 * @csspart day-disabled - A disabled date cell
 * @csspart title-button - The clickable button wrapping the month/year title
 * @csspart picker - The scrollable month/year picker panel (replaces grid when open)
 * @csspart picker-year-section - Container for one year's label and month grid
 * @csspart picker-year-label - The year heading inside a year section
 * @csspart picker-months - The 4-column month grid inside a year section
 * @csspart picker-month - An individual month button
 * @csspart picker-month-current - Applied to the currently selected month button
 */
export class UseCalendarBase extends InlineDirectionElement(
  LocaleDigitsElement(LocalizedElement(UseLocaleElement, strings)),
) {
  static localeRoot = "use-calendar";

  static formAssociated = true;

  #internals: ElementInternals;
  #stringValue = "";
  #firstRender = false;

  @query('[part="grid-body"]')
  private gridBody!: HTMLDivElement;

  /** 1970-9999 */
  @property({ type: Number, attribute: true, reflect: true })
  year: number = new Date().getFullYear();

  /** 1-12 */
  @property({ type: Number, attribute: true, reflect: true })
  month: number = new Date().getMonth() + 1;

  @property({ type: Boolean, attribute: true, reflect: true })
  controls: boolean = false;

  @property({ type: String, attribute: true, reflect: true })
  navigation: "nowrap" | "off" | "on" = "on";
  get navigationEnabled() {
    return this.navigation !== "off";
  }
  get #navigationWrap() {
    return !` ${this.navigation} `.includes(" nowrap ");
  }

  @property({ type: String, attribute: true, reflect: true })
  hiddenmonths: string = "";
  get #showPreviousMonth() {
    return !` ${this.hiddenmonths} `.includes(" previous ");
  }
  get #showNextMonth() {
    return !` ${this.hiddenmonths} `.includes(" next ");
  }

  @property({ type: String, attribute: true })
  focusmode: "cell" | "control" = "cell";

  @property({ type: String, attribute: true })
  name?: string = "";

  @property({ type: Array, attribute: false })
  private selected: string[] = [];

  @property({ type: String, attribute: true })
  min?: string;

  @property({ type: String, attribute: true })
  max?: string;

  /** First date in the visible range. Accepts ISO 8601 date strings or `'min'` to use the same value as `min` */
  @property({ type: String, attribute: true })
  start?: string;
  #startDate = null as Date | null;

  /** Last date in the visible range. Accepts ISO 8601 date strings or `'max'` to use the same value as `max` */
  @property({ type: String, attribute: true })
  end?: string;
  #endDate = null as Date | null;

  #activeDate = new Date(this.year, this.month - 1, 1);
  #focusWithin = false;

  #pickerMode: "days" | "picker" = "days";
  #pickerHeight: number | null = null;
  get #currentMonthName() {
    const today = new Date();
    return this.#monthName(today.getFullYear(), today.getMonth() + 1);
  }

  constructor() {
    super();
    this.#internals = this.attachInternals();
  }

  connectedCallback() {
    super.connectedCallback();
    this.year = Number(this.getAttribute("year")) || new Date().getFullYear();
    this.month = Number(this.getAttribute("month")) || new Date().getMonth() + 1;

    let startDay = 1;
    const startValue = this.getAttribute("start");
    if (startValue) {
      this.#startDate = this.#parseDate(
        startValue === "min" ? this.getAttribute("min")! : startValue,
      );
      if (this.#startDate && this.#startDate.getMonth() + 1 === this.month) {
        startDay = this.#startDate.getDate();
      }
    }

    const endValue = this.getAttribute("end");
    if (endValue) {
      this.#endDate = this.#parseDate(endValue === "max" ? this.getAttribute("max")! : endValue);
    }

    this.#activeDate = new Date(this.year, this.month - 1, startDay);

    this.addEventListener("keydown", this.#handlePickerKeyDown);
    this.addEventListener("focusout", this.#handlePickerFocusOut);

    if (this.hasUpdated) {
      this.#initializeTabbables();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this.#handlePickerKeyDown);
    this.removeEventListener("focusout", this.#handlePickerFocusOut);
  }

  #parseDate(date: string) {
    const [year, month, day] = date.split("-").map(Number);
    return year && month && day ? new Date(year, month - 1, day) : null;
  }

  firstUpdated() {
    this.#firstRender = true;
    this.#initializeTabbables();
  }

  protected get firstRender(): boolean {
    return this.#firstRender;
  }

  protected get formStringValue(): string {
    return this.#stringValue;
  }

  protected setFormStringValue(value: string): void {
    this.#stringValue = value;
    this.#internals.setFormValue(value || null);
  }

  protected setSelectedDates(dates: string[]): void {
    this.selected = dates;
  }

  protected get activeDate(): Date {
    return this.#activeDate;
  }

  protected get activeDateString(): string {
    return this.#activeDateString;
  }

  protected dateDisabled(date: string): boolean | "" | undefined {
    return this.#dateDisabled(date);
  }

  protected formatDate(year: number, month: number, day: number): string {
    return this.#formatDate(year, month, day);
  }

  protected parseDate(date: string): Date | null {
    return this.#parseDate(date);
  }

  protected getTargetCell(target: HTMLElement): HTMLElement | null {
    const dateStr =
      target?.closest("[data-usewc-date]")?.getAttribute("data-usewc-date") ||
      target?.closest('[slot^="date-"]')?.getAttribute("slot")?.replace("date-", "");
    if (!dateStr) return null;
    return this.shadowRoot?.querySelector(`[data-usewc-date="${dateStr}"]`) as HTMLElement | null;
  }

  protected handleDayClick(_dateStr: string): void {
    throw new Error("UseCalendarBase: handleDayClick must be overridden");
  }

  protected handleConfirmKey(_activeDateStr: string): void {
    throw new Error("UseCalendarBase: handleConfirmKey must be overridden");
  }

  protected get hoverWeekDates(): string[] {
    return [];
  }

  protected gridBodyListeners(): { mouseover?: EventListener; mouseleave?: EventListener } {
    return {};
  }

  protected onActiveDateChanged(_dateStr: string): void {}

  protected onGridFocusOut(): void {}

  #dateDisabled(date: string) {
    return (this.min && date < this.min) || (this.max && date > this.max);
  }

  #monthAllowed(month: number, year: number) {
    const firstDay = this.#formatDate(year, month, 1);
    const lastDay = this.#formatDate(year, month, new Date(year, month, 0).getDate());
    return (!this.min || lastDay >= this.min) && (!this.max || firstDay <= this.max);
  }

  get #daysInMonth() {
    return new Date(this.year, this.month, 0).getDate();
  }

  get #previousMonthData() {
    const date = new Date(this.year, this.month - 1, 0);
    return {
      days: date.getDate(),
      firstDay: date.getDay(),
      year: date.getFullYear(),
      month: date.getMonth() + 1,
    };
  }

  #monthName(year: number, month: number) {
    return dateTimeFormat(this.locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(Date.UTC(year, month - 1, 1));
  }

  #yearName(year: number) {
    return dateTimeFormat(this.locale, { year: "numeric", timeZone: "UTC" }).format(
      Date.UTC(year, 0, 1),
    );
  }

  get #previousMonthName() {
    const { year, month } = this.#previousMonthData;
    return this.#monthName(year, month);
  }

  get #nextMonthName() {
    const { year, month } = this.#nextMonthData;
    return this.#monthName(year, month);
  }

  get #nextMonthData() {
    const date = new Date(this.year, this.month, 0);
    return {
      days: date.getDate(),
      firstDay: date.getDay(),
      year: date.getFullYear(),
      month: date.getMonth() + 2,
    };
  }

  get #startDayOffset() {
    const firstOfMonth = new Date(this.year, this.month - 1, 1);
    return (firstOfMonth.getDay() - getLocaleFirstDay(this.locale) + 7) % 7;
  }

  #weekdayNames() {
    return getDayNames(this.locale, "short");
  }

  get #title() {
    try {
      const options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "long",
        day: undefined,
        timeZone: "UTC",
      };
      const formatter = dateTimeFormat(this.locale, options);
      return formatter.formatToParts(Date.UTC(this.year, this.month - 1, 1));
    } catch {
      return [];
    }
  }

  getDateForDay(day: number) {
    const date = new Date(this.year, this.month - 1, day);
    return this.#formatDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
  }

  #formatDate(year: number, month: number, day: number) {
    return `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
  }

  #focusableElements = new Map<string, HTMLElement[]>();
  #tabbableAttributes = new LightDomAttributesController(this);

  #initializeTabbables() {
    this.#focusableElements.clear();
    this.#tabbableAttributes.releaseAll();

    tabbable(this)
      .concat(tabbable(this.gridBody))
      .forEach((el) => {
        if (this.contains(el)) {
          this.#tabbableAttributes.set(el, { tabindex: "-1" });
        } else {
          el.tabIndex = -1;
        }
        const date = this.#getTargetCellDate(el as HTMLElement);

        if (!date) return;

        if (!this.#focusableElements.has(date)) {
          this.#focusableElements.set(date, []);
        }

        this.#focusableElements.get(date)?.push(el as HTMLElement);
      });
  }

  #removeTabbablesExcept(focusedDate?: string) {
    for (const [date, elements] of this.#focusableElements) {
      if (date === focusedDate) {
        continue;
      }

      elements
        .filter((element) => this.contains(element))
        .forEach((element) => {
          this.#tabbableAttributes.set(element, { tabindex: "-1" });
        });
    }
  }

  #handleCellFocusIn(event: HTMLElementEventMap["focusin"]) {
    const target = event.currentTarget as HTMLElement;
    const date = target.getAttribute("data-usewc-date");
    if (!date) return;

    const focusableElements = this.#focusableElements.get(date);
    if (!focusableElements) return;

    focusableElements.forEach((el) => {
      this.#tabbableAttributes.release(el);
    });
  }

  #handleCellFocusOut(event: HTMLElementEventMap["focusout"]) {
    const currentTarget = event.currentTarget as HTMLElement;
    const date = currentTarget.getAttribute("data-usewc-date");
    const relatedTarget = event.relatedTarget as HTMLElement;
    const focusableElements = this.#focusableElements.get(date || "");

    if (!date || !focusableElements || focusableElements.includes(relatedTarget)) {
      return;
    }

    if (this.contains(relatedTarget) || this.gridBody.contains(relatedTarget)) {
      focusableElements
        .filter((element) => this.contains(element))
        .forEach((element) => {
          this.#tabbableAttributes.set(element, { tabindex: "-1" });
        });
    }
  }

  /**
   * See {@link UseCalendarRenderDay}. The default renders `localizedDay`, the
   * day in the locale's numbering system, e.g. `١٤` for `ar-EG`. Assigning a new function on an
   * instance (e.g. via `.renderDay=${fn}` in a Lit template) after first
   * render does not schedule a re-render on its own — call `requestUpdate()`
   * if needed.
   *
   * Declared as a regular method rather than a class field so subclass
   * overrides can call `super.renderDay(data, html)` to fall back to the
   * default (or a parent override's) rendering.
   */
  renderDay(data: UseCalendarDayData, _html: LitHtml): TemplateResult | string {
    return data.localizedDay;
  }

  get #todayDate() {
    return this.getDateForDay(new Date().getDate());
  }

  #renderDayCell(
    year: number,
    month: number,
    day: number,
    rowIndex: number,
    columnIndex: number,
    empty = false,
  ) {
    const date = this.#formatDate(year, month, day);
    const disabled = this.#dateDisabled(date);
    const localizedDay = this.toLocaleDigits(day);

    return html`
      <div
        @focusin=${this.#handleCellFocusIn}
        @focusout=${this.#handleCellFocusOut}
        part=${[
          "day",
          empty ? "day-empty" : "",
          this.selected.includes(date) ? "day-selected" : "",
          this.#todayDate === date ? "day-today" : "",
          disabled ? "day-disabled" : "",
          this.hoverWeekDates.includes(date) ? "day-week-hover" : "",
        ]
          .join(" ")
          .trim()}
        aria-disabled=${disabled ? "true" : "false"}
        aria-selected=${this.selected.includes(date) ? "true" : "false"}
        role="gridcell"
        data-usewc-date=${date}
        tabindex=${this.navigationEnabled ? this.#dayTabIndex(date) : undefined}
        aria-rowindex="${rowIndex}"
        aria-colindex="${columnIndex}"
      >
        <slot name="date-${date}">${this.renderDay({ day, localizedDay, date }, html)}</slot>
      </div>
    `;
  }

  public previousMonth() {
    if (this.navigation === "off") return;
    let previousMonth = this.#activeDate.getMonth();
    let previousYear = this.#activeDate.getFullYear();
    if (previousMonth === 0) {
      previousYear--;
      previousMonth = 12;
    }
    this.goTo(previousYear, previousMonth, 1);
    this.#initializeControls();
  }

  public today() {
    if (this.navigation === "off") return;
    this.goTo(new Date());
  }

  public nextMonth() {
    if (this.navigation === "off") return;
    this.goTo(this.#activeDate.getFullYear(), this.#activeDate.getMonth() + 2, 1);
  }

  /**
   * @param yearOrDate - year, date string, or date object
   * @param month - month number (1-12)
   * @param day - day number (1-31)
   */
  public async goTo(yearOrDate: number | string | Date, month?: number, day?: number) {
    let date = null as Date | null;
    if (typeof yearOrDate === "string") {
      date = this.#parseDate(yearOrDate) || new Date();
    } else if (yearOrDate instanceof Date) {
      date = yearOrDate;
    } else {
      date = new Date(yearOrDate, (month || 1) - 1, day != null ? day : 1);
    }

    if (date && this.#startDate && date < this.#startDate) {
      date = this.#startDate;
    }

    if (date && this.#endDate && date > this.#endDate) {
      date = this.#endDate;
    }

    if (date) {
      this.#activeDate = date;
    }

    if (
      this.year !== this.#activeDate.getFullYear() ||
      this.month !== this.#activeDate.getMonth() + 1
    ) {
      this.year = this.#activeDate.getFullYear();
      this.month = this.#activeDate.getMonth() + 1;
      await this.#initializeControls();
    }
  }

  async #initializeControls() {
    await this.updateComplete;
    this.#initializeTabbables();
  }

  focus() {
    this.gridBody.focus();
  }

  get #activeDateString() {
    return this.#formatDate(
      this.#activeDate.getFullYear(),
      this.#activeDate.getMonth() + 1,
      this.#activeDate.getDate(),
    );
  }

  #dayTabIndex(date: string) {
    return this.#focusWithin && date === this.#activeDateString ? "0" : "-1";
  }

  #setFocusWithin(focusWithin: boolean) {
    this.#focusWithin = focusWithin;
    this.requestUpdate();
  }

  #cellDay(cell: HTMLElement | null) {
    const date = cell?.getAttribute("data-usewc-date");
    return (date && this.#parseDate(date)?.getDate()) || 1;
  }

  #mouseDownTarget = null as HTMLElement | null;
  #handleMouseDown(event: MouseEvent) {
    this.#mouseDownTarget = this.#getTargetCell(event.target as HTMLElement);
    this.#activeDate.setDate(this.#cellDay(this.#mouseDownTarget));
  }

  #getTargetCellDate(target?: HTMLElement) {
    return (
      target?.closest("[data-usewc-date]")?.getAttribute("data-usewc-date") ||
      target?.closest('[slot^="date-"]')?.getAttribute("slot")?.replace("date-", "")
    );
  }

  #getTargetCell(target?: HTMLElement) {
    const targetDate = this.#getTargetCellDate(target);
    return this.shadowRoot?.querySelector(`[data-usewc-date="${targetDate}"]`) as HTMLElement;
  }

  #handleClick(event: HTMLElementEventMap["click"]) {
    this.#mouseDownTarget = null;
    if (!this.navigationEnabled) return;

    const target = event.target as HTMLElement;
    const day = this.#getTargetCell(target);
    if (day) {
      this.handleDayClick(day.getAttribute("data-usewc-date") || "");

      if (this.navigationEnabled) {
        this.#activeDate.setDate(this.#cellDay(day));
        this.#setFocusWithin(true);
      }
    }
  }

  #handleFocusIn(event: HTMLElementEventMap["focusin"]) {
    const target = event.target as HTMLElement | null;

    this.#setFocusWithin(true);
    this.#removeTabbablesExcept(this.#getTargetCellDate(target ?? undefined));

    if (event.target === this.gridBody) {
      this.#focusOnDate(this.year, this.month, this.#activeDate.getDate());
      this.onActiveDateChanged(this.#activeDateString);
      return;
    }

    if (this.contains(target)) {
      this.onActiveDateChanged(this.#activeDateString);
    }
  }

  #handleFocusOut(event: HTMLElementEventMap["focusout"]) {
    if (this.contains(event.relatedTarget as Node)) {
      return;
    }

    this.#setFocusWithin(false);
    this.onGridFocusOut();
  }

  #handleKeyDown(event: HTMLElementEventMap["keydown"]) {
    const currentDay = this.#activeDate.getDate();

    if ([" ", "Enter"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      this.handleConfirmKey(this.#activeDateString);
      return;
    }

    const key = this.inlineArrowKey(event.key);
    let moveTo;
    if (key === "ArrowRight") {
      moveTo = currentDay + 1;
      if (!this.#navigationWrap) {
        moveTo = Math.min(moveTo, this.#daysInMonth);
      }
    } else if (key === "ArrowLeft") {
      moveTo = currentDay - 1;
      if (!this.#navigationWrap) {
        moveTo = Math.max(moveTo, 1);
      }
    } else if (key === "ArrowUp") {
      if (this.#showPreviousMonth && this.#navigationWrap) {
        moveTo = currentDay - 7;
      } else {
        moveTo = Math.max(currentDay - 7, 1);
      }
    } else if (key === "ArrowDown") {
      if (this.#showNextMonth && this.#navigationWrap) {
        moveTo = currentDay + 7;
      } else {
        moveTo = Math.min(currentDay + 7, this.#daysInMonth);
      }
    }

    if (moveTo != null) {
      this.#setActiveDay(moveTo);
      event.preventDefault();
      event.stopPropagation();
    }
  }

  async #setActiveDay(day: number) {
    await this.#focusOnDate(this.#activeDate.getFullYear(), this.#activeDate.getMonth() + 1, day);
    this.onActiveDateChanged(this.#activeDateString);
  }

  async #focusOnDate(year: number, month: number, day: number) {
    await this.goTo(year, month, day);

    const date = this.#formatDate(
      this.#activeDate.getFullYear(),
      this.#activeDate.getMonth() + 1,
      this.#activeDate.getDate(),
    );

    if (this.focusmode === "control") {
      const target = this.#focusableElements.get(date)?.at(0);
      if (target) {
        target.focus();
        return;
      }
    }

    const target = this.shadowRoot?.querySelector(`[data-usewc-date="${date}"]`);

    if (target) {
      (target as HTMLElement).focus();
    }
  }

  #isThisMonth(date: Date | null) {
    if (date == null) return false;
    return date.getFullYear() === this.year && date.getMonth() + 1 === this.month;
  }

  #isSameMonth(date1: Date | null, date2: Date | null) {
    if (date1 == null || date2 == null) return false;
    return date1.getFullYear() === date2.getFullYear() && date1.getMonth() === date2.getMonth();
  }

  #togglePicker = () => {
    const opening = this.#pickerMode !== "picker";
    if (opening) {
      const grid = this.shadowRoot?.querySelector<HTMLElement>('[part="grid"]');
      this.#pickerHeight = grid?.offsetHeight ?? null;
    }
    this.#pickerMode = opening ? "picker" : "days";
    this.requestUpdate();
    if (opening) {
      this.updateComplete.then(() => {
        const picker = this.shadowRoot?.querySelector<HTMLElement>('[part="picker"]');
        const currentBtn = this.shadowRoot?.querySelector<HTMLButtonElement>(
          '[part~="picker-month-current"]',
        );
        if (picker && currentBtn) {
          const pickerRect = picker.getBoundingClientRect();
          const btnRect = currentBtn.getBoundingClientRect();
          picker.scrollTop =
            picker.scrollTop +
            (btnRect.top - pickerRect.top) -
            picker.clientHeight / 2 +
            btnRect.height / 2;
        }
        currentBtn?.focus();
      });
    }
  };

  #selectMonth = (month: number, year: number) => {
    this.month = month;
    this.year = year;
    this.#activeDate = new Date(year, month - 1, 1);
    this.#pickerMode = "days";
    this.requestUpdate();
    this.updateComplete.then(() => {
      this.shadowRoot?.querySelector<HTMLButtonElement>('[part="title-button"]')?.focus();
    });
  };

  #handlePickerKeyDown = (event: KeyboardEvent) => {
    if (this.#pickerMode !== "picker") return;

    if (event.key === "Escape") {
      event.stopPropagation();
      this.#pickerMode = "days";
      this.requestUpdate();
      this.updateComplete.then(() => {
        this.shadowRoot?.querySelector<HTMLButtonElement>('[part="title-button"]')?.focus();
      });
      return;
    }

    const btns = Array.from(
      this.shadowRoot!.querySelectorAll<HTMLButtonElement>('[part~="picker-month"]'),
    );
    const idx = btns.indexOf(this.shadowRoot!.activeElement as HTMLButtonElement);
    if (idx === -1) return;

    const yearSize = 12;
    const key = this.inlineArrowKey(event.key);
    let next = -1;
    if (key === "ArrowRight") next = Math.min(idx + 1, btns.length - 1);
    else if (key === "ArrowLeft") next = Math.max(idx - 1, 0);
    else if (key === "ArrowDown") next = Math.min(idx + 4, btns.length - 1);
    else if (key === "ArrowUp") next = Math.max(idx - 4, 0);
    else if (key === "Home") next = Math.floor(idx / yearSize) * yearSize;
    else if (key === "End")
      next = Math.min(Math.floor(idx / yearSize) * yearSize + yearSize - 1, btns.length - 1);

    if (next > -1) {
      event.preventDefault();
      btns.forEach((b, i) => {
        b.tabIndex = i === next ? 0 : -1;
      });
      btns[next].focus();
      btns[next].scrollIntoView({ block: "nearest" });
    }
  };

  #handlePickerFocusOut = (event: FocusEvent) => {
    if (this.#pickerMode === "picker" && !this.shadowRoot!.contains(event.relatedTarget as Node)) {
      this.#pickerMode = "days";
      this.requestUpdate();
    }
  };

  #renderPicker() {
    const months = getMonthNames(this.locale, "short");
    const startYear = this.min ? (this.#parseDate(this.min)?.getFullYear() ?? 1970) : 1970;
    const endYear = this.max
      ? (this.#parseDate(this.max)?.getFullYear() ?? new Date().getFullYear() + 100)
      : new Date().getFullYear() + 100;
    const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
    return html`
      <div
        part="picker"
        id="calendar-picker"
        style=${this.#pickerHeight != null ? `max-height:${this.#pickerHeight}px` : ""}
      >
        ${years.map((year) => {
          const allowedMonths = months
            .map((name, i) => ({ name, monthNum: i + 1 }))
            .filter(({ monthNum }) => this.#monthAllowed(monthNum, year));
          return html`
            <div part="picker-year-section" data-picker-year=${year}>
              <div part="picker-year-label">${this.#yearName(year)}</div>
              <div part="picker-months" role="grid" aria-label=${this.#yearName(year)}>
                ${allowedMonths.map(({ name, monthNum }) => {
                  const isCurrent = year === this.year && monthNum === this.month;
                  return html`
                    <button
                      part="picker-month ${isCurrent ? "picker-month-current" : ""}"
                      role="gridcell"
                      type="button"
                      aria-selected=${isCurrent ? "true" : "false"}
                      tabindex=${isCurrent ? "0" : "-1"}
                      data-picker-month=${monthNum}
                      @click=${() => this.#selectMonth(monthNum, year)}
                    >
                      ${name}
                    </button>
                  `;
                })}
              </div>
            </div>
          `;
        })}
      </div>
    `;
  }

  render() {
    const rows: Array<Array<TemplateResult | string>> = [];
    const daysInMonth = this.#daysInMonth;
    const previousMonthData = this.#previousMonthData;
    const nextMonthData = this.#nextMonthData;
    const startDate = this.#startDate;
    const endDate = this.#endDate;
    const startDay = startDate && this.#isThisMonth(startDate) ? startDate.getDate() : 1;
    const endDay = endDate && this.#isThisMonth(endDate) ? endDate.getDate() : daysInMonth;
    const localeFirstDay = getLocaleFirstDay(this.locale);
    const firstDay =
      startDate && this.#isThisMonth(startDate)
        ? (startDate.getDay() - localeFirstDay + 7) % 7
        : this.#startDayOffset;

    let rowIndex = 1;
    let columnIndex = 1;

    for (let i = 1; i <= firstDay; i++) {
      rows[rowIndex] = rows[rowIndex] || [];
      const prevDay = previousMonthData.days - firstDay + i;
      const emptyDate = new Date(previousMonthData.year, previousMonthData.month - 1, prevDay);
      rows[rowIndex].push(
        !startDate || emptyDate >= startDate
          ? this.#renderDayCell(
              previousMonthData.year,
              previousMonthData.month,
              prevDay,
              rowIndex + 1,
              columnIndex,
              true,
            )
          : html`<div part="day day-empty"></div>`,
      );
      columnIndex++;
    }

    for (let d = startDay; d <= endDay; d++) {
      const day = this.#renderDayCell(this.year, this.month, d, rowIndex + 1, columnIndex);
      rows[rowIndex] = rows[rowIndex] || [];
      rows[rowIndex].push(day);
      columnIndex++;
      if (columnIndex === 8) {
        rowIndex++;
        columnIndex = 1;
      }
    }

    const fillers = 8 - columnIndex;
    if (this.#showNextMonth && fillers < 7) {
      for (let i = 1; i <= fillers; i++) {
        rows[rowIndex] = rows[rowIndex] || [];
        const emptyDate = new Date(nextMonthData.year, nextMonthData.month - 1, i);
        rows[rowIndex].push(
          !endDate || emptyDate <= endDate
            ? this.#renderDayCell(
                nextMonthData.year,
                nextMonthData.month,
                i,
                rowIndex + 1,
                columnIndex,
                true,
              )
            : html`<div part="day day-empty"></div>`,
        );
      }
    }

    const neededRows = rows.filter((row) => row?.length > 0);

    const weekdayNames = this.#weekdayNames();
    const bodyListeners = this.gridBodyListeners();
    return html`
      <div part="header">
        <slot name="header-start"></slot>
        <slot part="title" name="title" id="calendar-title">
          <button
            part="title-button"
            type="button"
            aria-expanded=${this.#pickerMode === "picker" ? "true" : "false"}
            aria-controls="calendar-picker"
            @click=${this.#togglePicker}
          >
            ${this.#title.map((part) => html`<span part="title-${part.type}">${part.value}</span>`)}
          </button>
        </slot>
        <slot part="controls" name="controls">
          ${
            this.controls
              ? html`
                  <button
                    type="button"
                    part="control control-previous"
                    aria-label=${this.string("previousMonth", { month: this.#previousMonthName })}
                    @click=${this.previousMonth}
                    ?disabled=${this.#startDate && this.#isThisMonth(this.#startDate)}
                  >
                    <span part="control-icon" aria-hidden="true">◄</span>
                  </button>
                  <button
                    type="button"
                    part="control control-today"
                    aria-label=${this.string("currentMonth", { month: this.#currentMonthName })}
                    @click=${this.today}
                    ?hidden=${this.#isSameMonth(this.#startDate, this.#endDate)}
                  >
                    ●
                  </button>
                  <button
                    type="button"
                    part="control control-next"
                    aria-label=${this.string("nextMonth", { month: this.#nextMonthName })}
                    @click=${this.nextMonth}
                    ?disabled=${this.#endDate && this.#isThisMonth(this.#endDate)}
                  >
                    <span part="control-icon" aria-hidden="true">►</span>
                  </button>
                `
              : ""
          }
        </slot>
        <slot name="header-end"></slot>
      </div>
      ${
        this.#pickerMode === "picker"
          ? this.#renderPicker()
          : html`
              <div part="grid" role="grid" aria-labelledby="calendar-title">
                <div part="grid-header" role="row" aria-rowindex="1">
                  ${weekdayNames.map(
                    (name, index) =>
                      html`<div
                        part="grid-header-cell"
                        role="columnheader"
                        aria-colindex="${index + 1}"
                      >
                        ${name}
                      </div>`,
                  )}
                </div>
                <div
                  part="grid-body"
                  role="rowgroup"
                  tabindex=${this.navigationEnabled ? (this.#focusWithin ? "-1" : "0") : undefined}
                  @focusin=${this.navigationEnabled ? this.#handleFocusIn : undefined}
                  @focusout=${this.navigationEnabled ? this.#handleFocusOut : undefined}
                  @mousedown=${this.navigationEnabled ? this.#handleMouseDown : undefined}
                  @click=${this.navigationEnabled ? this.#handleClick : undefined}
                  @keydown=${this.navigationEnabled ? this.#handleKeyDown : undefined}
                  @mouseover=${bodyListeners.mouseover}
                  @mouseleave=${bodyListeners.mouseleave}
                >
                  ${keyed(
                    `${this.year}-${this.month}`,
                    map(
                      neededRows,
                      (row, index) =>
                        html`<div role="row" part="row" aria-rowindex=${index + 1}>${row}</div>`,
                    ),
                  )}
                </div>
              </div>
            `
      }
    `;
  }

  static styles: CSSResultGroup = css`
    :host {
      display: block;
      text-align: center;
    }

    [part="grid-header"],
    [part="grid-body"] [part~="row"] {
      display: grid;
      grid-template-rows: auto repeat(6, 1fr);
      grid-template-columns: repeat(7, 1fr);
    }

    [part="header"] {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    [part="header"] slot:not(:empty) {
      display: block;
    }

    :host(:dir(rtl)) [part~="control-icon"] {
      display: inline-block;
      scale: -1 1;
    }

    [part*="day-selected"] {
      background-color: rgba(0, 0, 0, 0.25);
    }

    [part*="day-disabled"] {
      opacity: 0.75;
    }

    [part*="day-empty"] {
      opacity: 0.5;
    }

    [part="title-button"] {
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      font: inherit;
    }

    [part="picker"] {
      overflow-y: auto;
    }

    [part="picker-year-label"] {
      font-weight: bold;
      text-align: start;
      padding-block: 0.5em 0.25em;
      margin-block-end: 0.25em;
    }

    [part="picker-months"] {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
    }

    [part~="picker-month"] {
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      font: inherit;
    }

    [part~="picker-month-current"] {
      background-color: rgba(0, 0, 0, 0.25);
    }
  `;
}
