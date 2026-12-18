import { afterEach, expect, describe, it, vi } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";
import "./use-date-picker";
import { UseDatePicker } from "./use-date-picker";
import { morph, removeAttributes, settle } from "../../utils/morph-test-helpers";

describe("use-date-picker", () => {
  function getPicker() {
    return document.querySelector("use-date-picker") as UseDatePicker;
  }

  function getCell(picker: UseDatePicker, dateStr: string) {
    return picker.shadowRoot!.querySelector(`[data-usewc-date="${dateStr}"]`) as HTMLElement;
  }

  function getGridBody(picker: UseDatePicker) {
    return picker.shadowRoot!.querySelector('[part="grid-body"]') as HTMLElement;
  }

  function keydown(target: HTMLElement, key: string) {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true }));
  }

  describe("controls", () => {
    it("renders navigation buttons", async () => {
      render(html`<use-date-picker controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      const controls = picker.shadowRoot!.querySelectorAll('[part~="control"]');
      expect(controls.length).toBe(3);
    });

    it("goes to previous month", async () => {
      render(html`<use-date-picker year="2020" month="4" controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      picker.shadowRoot!.querySelector<HTMLButtonElement>('[part~="control-previous"]')!.click();
      await picker.updateComplete;
      expect(picker.month).toBe(3);
      expect(picker.year).toBe(2020);
    });

    it("goes to current month", async () => {
      const today = new Date();
      render(html`<use-date-picker year="2020" month="4" controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      picker.shadowRoot!.querySelector<HTMLButtonElement>('[part~="control-today"]')!.click();
      await picker.updateComplete;
      expect(picker.month).toBe(today.getMonth() + 1);
      expect(picker.year).toBe(today.getFullYear());
    });

    it("goes to next month", async () => {
      render(html`<use-date-picker year="2020" month="4" controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      picker.shadowRoot!.querySelector<HTMLButtonElement>('[part~="control-next"]')!.click();
      await picker.updateComplete;
      expect(picker.month).toBe(5);
      expect(picker.year).toBe(2020);
    });
  });

  describe("date selection", () => {
    it("clicking a day sets the value to YYYY-MM-DD", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getCell(picker, "2026-03-15").click();
      await picker.updateComplete;

      expect(picker.value).toBe("2026-03-15");
    });

    it("dispatches input then change, with the value string on the picker", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      const events: string[] = [];
      let changeValue: string | undefined;
      picker.addEventListener("input", (event) => events.push(event.type));
      picker.addEventListener("change", (event) => {
        events.push(event.type);
        changeValue = (event.target as UseDatePicker).value;
      });

      getCell(picker, "2026-03-15").click();
      await picker.updateComplete;

      expect(events).toEqual(["input", "change"]);
      expect(changeValue).toBe("2026-03-15");
    });

    it("does not dispatch input or change when value is set in script", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      let eventCount = 0;
      picker.addEventListener("input", () => eventCount++);
      picker.addEventListener("change", () => eventCount++);

      picker.value = "2026-03-15";
      await picker.updateComplete;

      expect(eventCount).toBe(0);
    });

    it("selected cell has day-selected part", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getCell(picker, "2026-03-15").click();
      await picker.updateComplete;

      expect(getCell(picker, "2026-03-15").getAttribute("part")).toContain("day-selected");
    });

    it("clicking a disabled date does not update value", async () => {
      render(html`<use-date-picker year="2026" month="3" min="2026-03-10"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getCell(picker, "2026-03-05").click();
      await picker.updateComplete;

      expect(picker.value).toBe("");
    });

    it("value attribute sets the initial selection", async () => {
      render(html`<use-date-picker year="2026" month="3" value="2026-03-15"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      expect(picker.value).toBe("2026-03-15");
      expect(getCell(picker, "2026-03-15").getAttribute("part")).toContain("day-selected");
    });

    it("keyboard Enter selects the focused date", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      picker.focus();
      await picker.updateComplete;

      keydown(getGridBody(picker), "Enter");
      await picker.updateComplete;

      expect(picker.value).toBe("2026-03-01");
    });

    it("keyboard Space selects the focused date", async () => {
      render(html`<use-date-picker year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      picker.focus();
      await picker.updateComplete;

      keydown(getGridBody(picker), " ");
      await picker.updateComplete;

      expect(picker.value).toBe("2026-03-01");
    });
  });

  describe("month/year picker", () => {
    function getShadow(picker: UseDatePicker) {
      return picker.shadowRoot!;
    }

    function getTitleButton(picker: UseDatePicker) {
      return getShadow(picker).querySelector<HTMLButtonElement>('[part="title-button"]')!;
    }

    function getYearSectionBtns(picker: UseDatePicker, year: number) {
      const section = getShadow(picker).querySelector(`[data-picker-year="${year}"]`)!;
      return Array.from(section.querySelectorAll<HTMLButtonElement>('[part~="picker-month"]'));
    }

    function allPickerBtns(picker: UseDatePicker) {
      return Array.from(
        getShadow(picker).querySelectorAll<HTMLButtonElement>('[part~="picker-month"]'),
      );
    }

    it('title button is present with aria-expanded="false" initially', async () => {
      render(html`<use-date-picker year="2025" month="6"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      const btn = getTitleButton(picker);
      expect(btn).toBeTruthy();
      expect(btn.getAttribute("aria-expanded")).toBe("false");
    });

    it("clicking the title button shows the picker and hides the day grid", async () => {
      render(html`<use-date-picker year="2025" month="6"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      expect(getShadow(picker).querySelector('[part="grid"]')).toBeTruthy();
      expect(getShadow(picker).querySelector('[part="picker"]')).toBeNull();

      getTitleButton(picker).click();
      await picker.updateComplete;

      expect(getShadow(picker).querySelector('[part="picker"]')).toBeTruthy();
      expect(getShadow(picker).querySelector('[part="grid"]')).toBeNull();
      expect(getTitleButton(picker).getAttribute("aria-expanded")).toBe("true");
    });

    it("clicking the title button again closes the picker", async () => {
      render(html`<use-date-picker year="2025" month="6"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getTitleButton(picker).click();
      await picker.updateComplete;

      getTitleButton(picker).click();
      await picker.updateComplete;

      expect(getShadow(picker).querySelector('[part="picker"]')).toBeNull();
      expect(getShadow(picker).querySelector('[part="grid"]')).toBeTruthy();
    });

    it("clicking a month navigates to it and closes the picker", async () => {
      render(html`<use-date-picker year="2025" month="6"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getTitleButton(picker).click();
      await picker.updateComplete;

      const yearBtns = getYearSectionBtns(picker, 2025);
      yearBtns[0].click();
      await picker.updateComplete;

      expect(picker.month).toBe(1);
      expect(picker.year).toBe(2025);
      expect(getShadow(picker).querySelector('[part="picker"]')).toBeNull();
    });

    it("Escape key closes the picker", async () => {
      render(html`<use-date-picker year="2025" month="6"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getTitleButton(picker).click();
      await picker.updateComplete;

      picker.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }),
      );
      await picker.updateComplete;

      expect(getShadow(picker).querySelector('[part="picker"]')).toBeNull();
    });

    it("with min set, picker starts from the min year", async () => {
      render(html`<use-date-picker year="2025" month="6" min="2024-03-01"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      getTitleButton(picker).click();
      await picker.updateComplete;

      const sections = getShadow(picker).querySelectorAll('[part="picker-year-section"]');
      const years = Array.from(sections).map((s) => Number(s.getAttribute("data-picker-year")));
      expect(years[0]).toBe(2024);
      expect(years).not.toContain(2023);
    });

    it("with max set, picker ends at the max year", async () => {
      render(html`<use-date-picker year="2025" month="6" max="2026-09-30"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      getTitleButton(picker).click();
      await picker.updateComplete;

      const sections = getShadow(picker).querySelectorAll('[part="picker-year-section"]');
      const years = Array.from(sections).map((s) => Number(s.getAttribute("data-picker-year")));
      expect(years[years.length - 1]).toBe(2026);
      expect(years).not.toContain(2027);
    });

    it("ArrowRight moves focus to the next month button", async () => {
      render(html`<use-date-picker year="2025" month="1"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;

      getTitleButton(picker).click();
      await picker.updateComplete;

      const btns = allPickerBtns(picker);
      const janIdx = btns.indexOf(getYearSectionBtns(picker, 2025)[0]);
      btns[janIdx].focus();

      picker.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, composed: true }),
      );
      await picker.updateComplete;

      expect(getShadow(picker).activeElement).toBe(btns[janIdx + 1]);
    });
  });

  describe("month and year view", () => {
    it("formats year headings for the picker's locale", async () => {
      render(
        html`<use-date-picker
          lang="th"
          year="2026"
          month="1"
          min="2026-01-01"
          max="2026-12-31"
        ></use-date-picker>`,
      );
      const picker = getPicker();
      await picker.updateComplete;
      picker.shadowRoot!.querySelector<HTMLButtonElement>('[part="title-button"]')!.click();
      await picker.updateComplete;
      const shadow = picker.shadowRoot!;
      expect(shadow.querySelector('[part="picker-year-label"]')?.textContent?.trim()).toBe(
        "พ.ศ. 2569",
      );
      expect(shadow.querySelector('[part="picker-months"]')?.getAttribute("aria-label")).toBe(
        "พ.ศ. 2569",
      );
    });
  });

  describe("labels and time zones", () => {
    afterEach(async () => {
      vi.useRealTimers();
      await cdp().send("Emulation.setTimezoneOverride", { timezoneId: "" });
    });

    it.each([
      ["America/New_York", "Current month, October 2026"],
      ["Australia/Sydney", "Current month, November 2026"],
    ])(
      "labels the today control with the current month on the clock in %s",
      async (timezoneId, label) => {
        await cdp().send("Emulation.setTimezoneOverride", { timezoneId });
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.UTC(2026, 9, 31, 14, 30));
        render(html`<use-date-picker lang="en" year="2020" month="1" controls></use-date-picker>`);
        const picker = getPicker();
        await picker.updateComplete;
        const todayControl = picker.shadowRoot!.querySelector('[part~="control-today"]');
        expect(todayControl?.getAttribute("aria-label")).toBe(label);
      },
    );

    it.each(["America/New_York", "Australia/Sydney"])(
      "selects the focused day with the keyboard in %s",
      async (timezoneId) => {
        await cdp().send("Emulation.setTimezoneOverride", { timezoneId });
        render(html`<use-date-picker year="2026" month="10"></use-date-picker>`);
        const picker = getPicker();
        await picker.updateComplete;
        picker.shadowRoot!.querySelector<HTMLElement>('[part="grid-body"]')!.focus();
        await new Promise((resolve) => setTimeout(resolve));
        expect(picker.shadowRoot!.activeElement?.getAttribute("data-usewc-date")).toBe(
          "2026-10-01",
        );
        await userEvent.keyboard("{Enter}");
        await picker.updateComplete;
        expect(picker.value).toBe("2026-10-01");
      },
    );

    it("labels the today control in the picker's lang", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 9, 15));
      render(html`<use-date-picker lang="fr" year="2020" month="1" controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      const todayControl = picker.shadowRoot!.querySelector('[part~="control-today"]');
      expect(todayControl?.getAttribute("aria-label")).toBe("Current month, octobre 2026");
    });

    it("applies per-element strings overrides to the navigation controls", async () => {
      render(html`<use-date-picker lang="fr" year="2020" month="1" controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      picker.strings = { nextMonth: "Mois suivant, {month}" };
      await picker.updateComplete;
      const nextControl = picker.shadowRoot!.querySelector('[part~="control-next"]');
      expect(nextControl?.getAttribute("aria-label")).toBe("Mois suivant, février 2020");
    });

    it.each(["America/New_York", "UTC", "Australia/Sydney"])(
      "names the shown, previous, and next months in %s",
      async (timezoneId) => {
        await cdp().send("Emulation.setTimezoneOverride", { timezoneId });
        render(html`<use-date-picker lang="en" year="2020" month="1" controls></use-date-picker>`);
        const picker = getPicker();
        await picker.updateComplete;
        const shadow = picker.shadowRoot!;
        expect(
          shadow.querySelector('[part="title-button"]')?.textContent?.replace(/\s+/g, " ").trim(),
        ).toBe("January 2020");
        expect(shadow.querySelector('[part~="control-previous"]')?.getAttribute("aria-label")).toBe(
          "Previous month, December 2019",
        );
        expect(shadow.querySelector('[part~="control-next"]')?.getAttribute("aria-label")).toBe(
          "Next month, February 2020",
        );
      },
    );
  });

  describe("right-to-left", () => {
    async function renderRightToLeft() {
      render(
        html`<use-date-picker
          dir="rtl"
          locale="ar"
          year="2026"
          month="3"
          controls
        ></use-date-picker>`,
      );
      const picker = getPicker();
      await picker.updateComplete;
      return picker;
    }

    it("mirrors the previous and next control icons", async () => {
      const picker = await renderRightToLeft();
      const icons = picker.shadowRoot!.querySelectorAll<HTMLElement>('[part~="control-icon"]');
      expect(icons).toHaveLength(2);
      icons.forEach((icon) => expect(getComputedStyle(icon).scale).toBe("-1 1"));
    });

    it("does not mirror the control icons in left-to-right layouts", async () => {
      render(html`<use-date-picker controls></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      const icon = picker.shadowRoot!.querySelector<HTMLElement>('[part~="control-icon"]')!;
      expect(getComputedStyle(icon).scale).toBe("none");
    });

    it("places the previous control to the right of the next control", async () => {
      const picker = await renderRightToLeft();
      const previous = picker.shadowRoot!.querySelector('[part~="control-previous"]')!;
      const next = picker.shadowRoot!.querySelector('[part~="control-next"]')!;
      expect(previous.getBoundingClientRect().left).toBeGreaterThan(
        next.getBoundingClientRect().left,
      );
    });

    it("ArrowLeft moves focus to the next day", async () => {
      const picker = await renderRightToLeft();
      picker.focus();
      await picker.updateComplete;

      keydown(getGridBody(picker), "ArrowLeft");
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(picker.shadowRoot!.activeElement).toBe(getCell(picker, "2026-03-02"));
    });

    it("ArrowRight moves focus to the previous day", async () => {
      const picker = await renderRightToLeft();
      picker.focus();
      await picker.updateComplete;

      keydown(getGridBody(picker), "ArrowDown");
      await new Promise((resolve) => setTimeout(resolve, 50));
      keydown(getGridBody(picker), "ArrowRight");
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(picker.shadowRoot!.activeElement).toBe(getCell(picker, "2026-03-07"));
    });

    it("ArrowLeft moves focus to the next month button in the month and year view", async () => {
      const picker = await renderRightToLeft();
      picker.shadowRoot!.querySelector<HTMLButtonElement>('[part="title-button"]')!.click();
      await picker.updateComplete;

      const buttons = Array.from(
        picker.shadowRoot!.querySelectorAll<HTMLButtonElement>('[part~="picker-month"]'),
      );
      const current = picker.shadowRoot!.activeElement as HTMLButtonElement;
      const currentIndex = buttons.indexOf(current);
      keydown(current, "ArrowLeft");
      await picker.updateComplete;

      expect(picker.shadowRoot!.activeElement).toBe(buttons[currentIndex + 1]);
    });
  });

  describe("locale digits", () => {
    it("shows days and the year in the locale's numbering system and keeps a Latin value", async () => {
      render(html`<use-date-picker lang="ar-EG" year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      expect(getCell(picker, "2026-03-14").textContent!.trim()).toBe("١٤");
      expect(picker.shadowRoot!.querySelector('[part="title-year"]')!.textContent).toBe("٢٠٢٦");

      getCell(picker, "2026-03-14").click();
      await picker.updateComplete;
      expect(picker.value).toBe("2026-03-14");
    });

    it("passes the localized day to custom renderDay callbacks", async () => {
      render(html`<use-date-picker lang="ar-EG" year="2026" month="3"></use-date-picker>`);
      const picker = getPicker();
      await picker.updateComplete;
      const calls: Array<{ day: number; localizedDay: string; date: string }> = [];
      picker.renderDay = (data) => {
        calls.push(data);
        return `[${data.localizedDay}]`;
      };
      picker.requestUpdate();
      await picker.updateComplete;

      expect(calls).toContainEqual({ day: 14, localizedDay: "١٤", date: "2026-03-14" });
      expect(getCell(picker, "2026-03-14").textContent!.trim()).toBe("[١٤]");
    });
  });

  describe("morphing", () => {
    async function renderWithControls() {
      render(html`
        <button type="button" id="calendar-before">before</button>
        <use-date-picker year="2025" month="4">
          <use-calendarday date="2025-04-16">
            <button type="button" id="calendar-first">First</button>
            <button type="button" id="calendar-second">Second</button>
          </use-calendarday>
        </use-date-picker>
        <button type="button" id="calendar-after">after</button>
      `);
      const picker = getPicker();
      await picker.updateComplete;
      await settle();
      const [before, first, second, after] = [
        "calendar-before",
        "calendar-first",
        "calendar-second",
        "calendar-after",
      ].map((id) => document.getElementById(id) as HTMLButtonElement);
      return { picker, before, first, second, after };
    }

    async function tabSequence(start: HTMLElement, end: HTMLElement) {
      start.focus();
      const sequence: Element[] = [];
      for (let step = 0; step < 10 && document.activeElement !== end; step++) {
        await userEvent.keyboard("{Tab}");
        sequence.push(document.activeElement?.shadowRoot?.activeElement ?? document.activeElement!);
      }
      return sequence;
    }

    it("keeps a cell's controls out of the tab order when a morph strips their tabindex", async () => {
      const { before, first, second, after } = await renderWithControls();
      const expected = await tabSequence(before, after);

      removeAttributes([first, second], ["tabindex"]);
      await settle();

      const sequence = await tabSequence(before, after);
      expect(sequence).toEqual(expected);
      expect(sequence).not.toContain(first);
      expect(sequence).not.toContain(second);
    });

    it("keeps a use-calendarday in its date's cell after a morph strips its slot", async () => {
      const markup = `<use-date-picker year="2025" month="4"><use-calendarday date="2025-04-16"><strong>Party</strong></use-calendarday></use-date-picker>`;
      const container = document.createElement("div");
      container.innerHTML = markup;
      document.body.append(container);
      const picker = container.querySelector("use-date-picker") as UseDatePicker;
      await picker.updateComplete;
      const day = picker.querySelector("use-calendarday") as HTMLElement;

      morph(picker, markup);
      removeAttributes([day], ["slot"]);
      await settle();

      expect(day.slot).toBe("date-2025-04-16");
      expect(day.assignedSlot?.closest('[data-usewc-date="2025-04-16"]')).toBe(
        getCell(picker, "2025-04-16"),
      );
      container.remove();
    });

    it("still opens a cell's controls with arrow keys after a morph", async () => {
      const { picker, first, second } = await renderWithControls();

      removeAttributes([first, second], ["tabindex"]);
      await settle();

      picker.focus();
      await picker.updateComplete;
      await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
      await picker.updateComplete;
      expect(picker.shadowRoot!.activeElement).toBe(getCell(picker, "2025-04-16"));

      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(first);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(second);
    });
  });
});
