import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-week-picker";
import { UseWeekPicker } from "./use-week-picker";

describe("use-week-picker", () => {
  function getPicker() {
    return document.querySelector("use-week-picker") as UseWeekPicker;
  }

  function getCell(picker: UseWeekPicker, dateStr: string) {
    return picker.shadowRoot!.querySelector(`[data-usewc-date="${dateStr}"]`) as HTMLElement;
  }

  function getGridBody(picker: UseWeekPicker) {
    return picker.shadowRoot!.querySelector('[part="grid-body"]') as HTMLElement;
  }

  function keydown(target: HTMLElement, key: string) {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true }));
  }

  it("clicking a day selects the full ISO Mon–Sun week", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;

    expect(picker.value).toBe("2026-W10");
  });

  it("clicking a sunday selects the ISO week ending on that sunday", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    getCell(picker, "2026-03-01").click();
    await picker.updateComplete;

    expect(picker.value).toBe("2026-W09");
  });

  it("dispatches input then change, with the ISO week value and dates on the picker", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    const events: string[] = [];
    let detail: { value: string; dates: string[] } | undefined;
    picker.addEventListener("input", (event) => events.push(event.type));
    picker.addEventListener("change", (event) => {
      events.push(event.type);
      const target = event.target as UseWeekPicker;
      detail = { value: target.value, dates: target.dates };
    });

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;

    expect(events).toEqual(["input", "change"]);
    expect(detail!.value).toBe("2026-W10");
    expect(detail!.dates).toEqual([
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
    ]);
  });

  it("setting value programmatically selects the ISO week", async () => {
    render(html`<use-week-picker year="2026" month="3" value="2026-W10"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    const w10 = [
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
    ];
    for (const date of w10) {
      expect(getCell(picker, date)?.getAttribute("part")).toContain("day-selected");
    }
    expect(picker.dates).toEqual(w10);
  });

  it("dates is empty when no week is selected", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    expect(picker.dates).toEqual([]);
  });

  it("does not dispatch input or change when value is set in script", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    let eventCount = 0;
    picker.addEventListener("input", () => eventCount++);
    picker.addEventListener("change", () => eventCount++);

    picker.value = "2026-W10";
    await picker.updateComplete;

    expect(eventCount).toBe(0);
  });

  it("disabled dates are excluded from the selection but the ISO week value is still set", async () => {
    render(
      html`<use-week-picker
        year="2026"
        month="3"
        min="2026-03-04"
        max="2026-03-06"
      ></use-week-picker>`,
    );
    const picker = getPicker();
    await picker.updateComplete;

    let dates: string[] | undefined;
    picker.addEventListener("change", (event) => (dates = (event.target as UseWeekPicker).dates), {
      once: true,
    });

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;

    expect(picker.value).toBe("2026-W10");
    expect(dates).toEqual(["2026-03-04", "2026-03-05", "2026-03-06"]);
  });

  it("a fully disabled week cannot be selected", async () => {
    render(html`<use-week-picker year="2026" month="3" min="2026-03-09"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;

    expect(picker.value).toBe("");
  });

  it("selected day cells have the day-selected part", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;

    const w10 = [
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
    ];
    for (const date of w10) {
      expect(getCell(picker, date)?.getAttribute("part")).toContain("day-selected");
    }
  });

  it("keyboard Enter on the focused date selects its ISO week", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    picker.focus();
    await picker.updateComplete;

    keydown(getGridBody(picker), "Enter");
    await picker.updateComplete;

    expect(picker.value).toBe("2026-W09");
  });

  it("arrow key navigation then Enter selects the new week", async () => {
    render(html`<use-week-picker year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    picker.focus();
    await picker.updateComplete;

    keydown(getGridBody(picker), "ArrowDown");
    await new Promise((r) => setTimeout(r, 50));

    keydown(getGridBody(picker), "Enter");
    await picker.updateComplete;

    expect(picker.value).toBe("2026-W10");
  });

  it("labels its navigation controls from its own strings", async () => {
    render(html`<use-week-picker lang="en" year="2020" month="1" controls></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;
    const shadow = picker.shadowRoot!;
    expect(shadow.querySelector('[part~="control-previous"]')?.getAttribute("aria-label")).toBe(
      "Previous month, December 2019",
    );
    expect(shadow.querySelector('[part~="control-next"]')?.getAttribute("aria-label")).toBe(
      "Next month, February 2020",
    );
  });

  it("labels its navigation controls from its own strings", async () => {
    render(html`<use-week-picker lang="en" year="2020" month="1" controls></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;
    const shadow = picker.shadowRoot!;
    expect(shadow.querySelector('[part~="control-previous"]')?.getAttribute("aria-label")).toBe(
      "Previous month, December 2019",
    );
    expect(shadow.querySelector('[part~="control-next"]')?.getAttribute("aria-label")).toBe(
      "Next month, February 2020",
    );
  });

  it("ArrowLeft moves to the next day in right-to-left layouts", async () => {
    render(html`<use-week-picker dir="rtl" locale="ar" year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;

    picker.focus();
    await picker.updateComplete;

    keydown(getGridBody(picker), "ArrowLeft");
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(picker.shadowRoot!.activeElement).toBe(getCell(picker, "2026-03-02"));
  });

  it("mirrors the control icons in right-to-left layouts", async () => {
    render(html`<use-week-picker dir="rtl" locale="ar" controls></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;
    const icons = picker.shadowRoot!.querySelectorAll<HTMLElement>('[part~="control-icon"]');
    expect(icons).toHaveLength(2);
    icons.forEach((icon) => expect(getComputedStyle(icon).scale).toBe("-1 1"));
  });

  it("shows days in the locale's numbering system and keeps a Latin ISO week value", async () => {
    render(html`<use-week-picker lang="ar-EG" year="2026" month="3"></use-week-picker>`);
    const picker = getPicker();
    await picker.updateComplete;
    expect(getCell(picker, "2026-03-05").textContent!.trim()).toBe("٥");

    getCell(picker, "2026-03-05").click();
    await picker.updateComplete;
    expect(picker.value).toBe("2026-W10");
  });
});
