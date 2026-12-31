import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-number-input";
import { UseNumberInput } from "./use-number-input";
import { idiomorphCallbacks } from "../../morph/morph";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, settle } from "../../utils/morph-test-helpers";

const originalLang = document.documentElement.getAttribute("lang");

afterEach(() => {
  if (originalLang === null) {
    document.documentElement.removeAttribute("lang");
  } else {
    document.documentElement.lang = originalLang;
  }
});

async function renderNumberInput(attributes: Record<string, string> = {}, extra = html``) {
  render(html`
    <form @submit=${(event: Event) => event.preventDefault()}>
      <label for="number">Amount</label>
      <use-number-input id="number" name="amount"></use-number-input>
      ${extra}
    </form>
  `);
  const numberInput = document.querySelector("use-number-input") as UseNumberInput;
  for (const [name, value] of Object.entries({ lang: "en", ...attributes })) {
    numberInput.setAttribute(name, value);
  }
  await numberInput.updateComplete;
  const form = document.querySelector("form") as HTMLFormElement;
  return { form, numberInput, text: () => numberInput.input!.value };
}

async function type(numberInput: UseNumberInput, keys: string) {
  numberInput.focus();
  await userEvent.keyboard(keys);
  await numberInput.updateComplete;
}

async function replace(numberInput: UseNumberInput, keys: string) {
  numberInput.focus();
  numberInput.select();
  await userEvent.keyboard(keys);
  await numberInput.updateComplete;
}

async function leave(numberInput: UseNumberInput) {
  numberInput.input!.blur();
  await numberInput.updateComplete;
}

function recordEvents(numberInput: UseNumberInput) {
  const events: string[] = [];
  for (const type of ["input", "change"]) {
    numberInput.addEventListener(type, () => events.push(`${type} ${numberInput.value}`));
  }
  return events;
}

describe("use-number-input", () => {
  describe("formatting", () => {
    it.each([
      [{ value: "1234.5" }, "1,234.5"],
      [{ value: "1234.5", lang: "de" }, "1.234,5"],
      [{ value: "abc" }, ""],
    ] as Array<[Record<string, string>, string]>)(
      "shows %j as %s",
      async (attributes, expected) => {
        const { text } = await renderNumberInput(attributes);
        expect(text()).toBe(expected);
      },
    );

    it("formats on blur and submits a plain number", async () => {
      const { form, numberInput, text } = await renderNumberInput({ lang: "de" });

      await type(numberInput, "1234,5");
      expect(text()).toBe("1234,5");
      expect(numberInput.value).toBe("1234.5");

      await leave(numberInput);
      expect(text()).toBe("1.234,5");
      expect(new FormData(form).get("amount")).toBe("1234.5");
      expect(numberInput.valueAsNumber).toBe(1234.5);
    });

    it("leaves the text alone on focus", async () => {
      const { numberInput, text } = await renderNumberInput({ value: "1234.5" });
      numberInput.focus();
      await numberInput.updateComplete;
      expect(text()).toBe("1,234.5");
    });

    it("reads formatted text whose digits were edited", async () => {
      const { numberInput, text } = await renderNumberInput({ value: "1234" });

      await type(numberInput, "{End}5");
      expect(text()).toBe("1,2345");
      expect(numberInput.value).toBe("12345");

      await type(numberInput, "{Backspace}{Backspace}");
      expect(numberInput.value).toBe("123");

      await leave(numberInput);
      expect(text()).toBe("123");
    });

    it("follows the page's language", async () => {
      const { numberInput, text } = await renderNumberInput({ value: "1234.5" });
      numberInput.removeAttribute("lang");
      document.documentElement.lang = "de";
      await settle();
      await numberInput.updateComplete;
      expect(text()).toBe("1.234,5");
      expect(numberInput.value).toBe("1234.5");
    });
  });

  describe("bad input", () => {
    it("keeps text it can't read and is invalid", async () => {
      const { form, numberInput, text } = await renderNumberInput({ value: "7" });

      await replace(numberInput, "1,5");
      await leave(numberInput);

      expect(text()).toBe("1,5");
      expect(numberInput.value).toBe("");
      expect(numberInput.validity.badInput).toBe(true);
      expect(numberInput.validationMessage).toBe("Enter a number.");
      expect(numberInput.input!.getAttribute("aria-invalid")).toBe("true");
      expect(form.checkValidity()).toBe(false);
    });

    it("doesn't guess at a pasted number that replaces formatted text", async () => {
      const { numberInput } = await renderNumberInput({ value: "1234" });
      numberInput.focus();
      numberInput.select();
      await cdp().send("Input.insertText", { text: "1,5" });
      expect(numberInput.validity.badInput).toBe(true);
    });

    it("recovers once the text is a number", async () => {
      const { numberInput } = await renderNumberInput();
      await type(numberInput, "12a");
      expect(numberInput.validity.badInput).toBe(true);
      await type(numberInput, "{Backspace}");
      expect(numberInput.validity.valid).toBe(true);
      expect(numberInput.value).toBe("12");
    });

    it("is cleared by setting an empty value after leaving the field", async () => {
      const { numberInput, text } = await renderNumberInput();
      await type(numberInput, "abc");
      await leave(numberInput);
      numberInput.value = "";
      await numberInput.updateComplete;
      expect(text()).toBe("");
      expect(numberInput.validity.valid).toBe(true);
    });

    it("survives an input handler that writes the value back", async () => {
      const { numberInput, text } = await renderNumberInput();
      numberInput.addEventListener("input", () => {
        const { value } = numberInput;
        numberInput.value = value;
      });
      await type(numberInput, "-5.0");
      expect(text()).toBe("-5.0");
      expect(numberInput.value).toBe("-5");
    });
  });

  describe("composition", () => {
    it("reads full-width text once it's composed", async () => {
      const { numberInput, text } = await renderNumberInput({ lang: "ja" });
      numberInput.focus();
      const session = cdp();
      await session.send("Input.imeSetComposition", {
        text: "１２",
        selectionStart: 2,
        selectionEnd: 2,
      });
      expect(numberInput.value).toBe("");
      await session.send("Input.insertText", { text: "１２" });
      expect(numberInput.value).toBe("12");
      await leave(numberInput);
      expect(text()).toBe("12");
    });
  });

  describe("events", () => {
    it("fires input while typing and change when leaving", async () => {
      const { numberInput } = await renderNumberInput();
      const events = recordEvents(numberInput);

      await type(numberInput, "12");
      await leave(numberInput);
      expect(events).toEqual(["input 1", "input 12", "change 12"]);

      numberInput.focus();
      await leave(numberInput);
      expect(events).toHaveLength(3);
    });

    it("doesn't fire when the value is set from script", async () => {
      const { numberInput } = await renderNumberInput();
      const events = recordEvents(numberInput);
      numberInput.value = "5";
      numberInput.stepUp();
      numberInput.focus();
      await leave(numberInput);
      expect(events).toEqual([]);
      expect(numberInput.value).toBe("6");
    });
  });

  describe("stepping", () => {
    it("steps with the arrow keys", async () => {
      const { numberInput, text } = await renderNumberInput({ value: "999.5" });
      const events = recordEvents(numberInput);
      await type(numberInput, "{ArrowUp}");
      expect(text()).toBe("1,000.5");
      await type(numberInput, "{ArrowDown}");
      expect(events).toEqual(["input 1000.5", "change 1000.5", "input 999.5", "change 999.5"]);
    });

    it.each([
      [{ value: "0.1", step: "0.2" }, 1, "0.2"],
      [{ value: "0.1", step: "0.1" }, 2, "0.3"],
      [{ value: "7", step: "5" }, 1, "10"],
      [{ value: "7", step: "5" }, -1, "5"],
      [{ value: "9", max: "10", step: "3", min: "0" }, 1, "9"],
      [{ value: "9.5", max: "10" }, 1, "10"],
      [{ min: "5" }, 1, "5"],
      [{}, -1, "-1"],
      [{ value: "20", max: "10" }, 1, "20"],
    ] as Array<[Record<string, string>, number, string]>)(
      "steps %j by %i to %s",
      async (attributes, count, expected) => {
        const { numberInput } = await renderNumberInput(attributes);
        numberInput.stepUp(count);
        expect(numberInput.value).toBe(expected);
      },
    );

    it("doesn't step while readonly", async () => {
      const { numberInput } = await renderNumberInput({ value: "5", readonly: "" });
      await type(numberInput, "{ArrowUp}");
      expect(numberInput.value).toBe("5");
    });
  });

  describe("validity", () => {
    it.each([
      [{ required: "" }, "valueMissing", "Enter a number to continue."],
      [{ value: "1", min: "1000" }, "rangeUnderflow", "Enter 1,000 or more."],
      [{ value: "11", max: "10" }, "rangeOverflow", "Enter 10 or less."],
      [{ value: "1.5", step: "1" }, "stepMismatch", "Enter a number in steps of 1."],
    ] as Array<[Record<string, string>, keyof ValidityState, string]>)(
      "%j has %s",
      async (attributes, flag, message) => {
        const { numberInput } = await renderNumberInput(attributes);
        expect(numberInput.validity[flag]).toBe(true);
        expect(numberInput.validationMessage).toBe(message);
      },
    );

    it("allows any decimals without a step", async () => {
      const { numberInput } = await renderNumberInput({ value: "1.23456" });
      expect(numberInput.validity.valid).toBe(true);
    });
  });

  describe("form", () => {
    it("submits on Enter through the submit button, after formatting", async () => {
      const { form, numberInput, text } = await renderNumberInput(
        {},
        html`<button name="action" value="save">Save</button>`,
      );
      const submit = vi.fn();
      form.addEventListener("submit", (event) => submit((event.submitter as HTMLElement)?.tagName));
      await type(numberInput, "1234{Enter}");
      await vi.waitFor(() => expect(submit).toHaveBeenCalledExactlyOnceWith("BUTTON"));
      expect(text()).toBe("1,234");
    });

    it("doesn't submit on Enter without a submit button", async () => {
      const { form, numberInput } = await renderNumberInput(
        {},
        html`<button type="button">Not a submit button</button>`,
      );
      const submit = vi.fn();
      form.addEventListener("submit", submit);
      await type(numberInput, "1{Enter}");
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("doesn't submit when Enter is prevented", async () => {
      const { form, numberInput } = await renderNumberInput({}, html`<button>Save</button>`);
      const submit = vi.fn();
      form.addEventListener("submit", submit);
      numberInput.addEventListener("keydown", (event) => event.preventDefault());
      await type(numberInput, "{Enter}");
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("resets to its value attribute", async () => {
      const { form, numberInput, text } = await renderNumberInput({ value: "1234" });
      await replace(numberInput, "abc");
      form.reset();
      await numberInput.updateComplete;
      expect(numberInput.value).toBe("1234");
      expect(text()).toBe("1,234");
      expect(numberInput.validity.valid).toBe(true);
    });

    it("restores a value, and text it couldn't read", async () => {
      const { numberInput, text } = await renderNumberInput();
      numberInput.formStateRestoreCallback("1234", "restore");
      await numberInput.updateComplete;
      expect(text()).toBe("1,234");

      numberInput.formStateRestoreCallback("12abc", "restore");
      await numberInput.updateComplete;
      expect(text()).toBe("12abc");
      expect(numberInput.validity.badInput).toBe(true);
    });

    it("is disabled by a fieldset", async () => {
      render(html`
        <form>
          <fieldset disabled>
            <use-number-input name="amount" value="5" aria-label="Amount"></use-number-input>
          </fieldset>
        </form>
      `);
      const numberInput = document.querySelector("use-number-input") as UseNumberInput;
      await numberInput.updateComplete;
      expect(numberInput.input!.disabled).toBe(true);
      expect(numberInput.matches(":state(disabled)")).toBe(true);
    });
  });

  describe("accessibility", () => {
    it("is a spinbutton named by its label, with the formatted text as its value", async () => {
      const { numberInput } = await renderNumberInput({
        value: "1234.5",
        min: "0",
      });
      const { role, name, properties } = await accessibilityInfo(numberInput.input!);
      expect({ role, name }).toEqual({ role: "spinbutton", name: "Amount" });
      expect(properties.valuemin).toBe(0);
      expect(numberInput.input!.getAttribute("aria-valuenow")).toBe("1234.5");
      expect(numberInput.input!.getAttribute("aria-valuetext")).toBe("1,234.5");
    });

    it("is named by a wrapping label or aria-label", async () => {
      render(html`
        <label>Wrapped <use-number-input></use-number-input></label>
        <use-number-input aria-label="Labelled"></use-number-input>
      `);
      const names = [];
      for (const numberInput of document.querySelectorAll("use-number-input")) {
        await numberInput.updateComplete;
        names.push((await accessibilityInfo(numberInput.input!)).name?.trim());
      }
      expect(names[0]).toMatch(/^Wrapped/);
      expect(names[1]).toBe("Labelled");
    });

    it("is described by the elements aria-describedby names", async () => {
      const { numberInput } = await renderNumberInput(
        { "aria-describedby": "hint" },
        html`<p id="hint">Before tax</p>`,
      );
      expect((await accessibilityInfo(numberInput.input!)).description).toBe("Before tax");
    });

    it("focuses the field when its label is clicked", async () => {
      const { numberInput } = await renderNumberInput();
      await userEvent.click(document.querySelector("label")!);
      expect(numberInput.shadowRoot!.activeElement).toBe(numberInput.input);
    });
  });

  it.each([
    [{}, "text"],
    [{ min: "0" }, "decimal"],
    [{ min: "0", step: "1" }, "numeric"],
    [{ min: "0", lang: "de" }, "text"],
  ] as Array<[Record<string, string>, string]>)(
    "asks for a keypad that can type %j",
    async (attributes, inputMode) => {
      const { numberInput } = await renderNumberInput(attributes);
      expect(numberInput.input!.inputMode).toBe(inputMode);
    },
  );

  it("can be created from script", async () => {
    const numberInput = document.createElement("use-number-input");
    numberInput.lang = "en";
    numberInput.valueAsNumber = 1234;
    document.body.append(numberInput);
    await numberInput.updateComplete;
    expect(numberInput.input!.value).toBe("1,234");
    numberInput.remove();
  });

  it.each([{}, idiomorphCallbacks])("keeps typed text through a morph", async (callbacks) => {
    render(html`<div id="root"></div>`);
    const root = document.getElementById("root")!;
    const markup = `<use-number-input lang="en" value="5" aria-label="Amount"></use-number-input>`;
    root.innerHTML = markup;
    const numberInput = root.querySelector("use-number-input") as UseNumberInput;
    await numberInput.updateComplete;
    await replace(numberInput, "1234.");

    morph(numberInput, markup, callbacks);
    await settle();

    expect(numberInput.input!.value).toBe("1234.");
    expect(numberInput.value).toBe("1234");
  });
});
