import { describe, expect, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-number-input/use-number-input";
import { UseNumberInput } from "../../elements/use-number-input/use-number-input";

function look(element: Element) {
  const style = getComputedStyle(element);
  return {
    backgroundColor: style.backgroundColor,
    borderColor: style.borderColor,
    borderRadius: style.borderRadius,
    blockSize: Math.round(element.getBoundingClientRect().height),
    fontSize: style.fontSize,
    paddingInlineStart: style.paddingInlineStart,
  };
}

async function renderNumberInputs() {
  render(html`
    <use-number-input id="themed" value="5" aria-label="Themed"></use-number-input>
    <input id="native" value="5" aria-label="Native" />
    <use-theme-escape>
      <use-number-input id="escaped" value="5" aria-label="Escaped"></use-number-input>
    </use-theme-escape>
  `);
  const themed = document.getElementById("themed") as UseNumberInput;
  const escaped = document.getElementById("escaped") as UseNumberInput;
  await Promise.all([themed.updateComplete, escaped.updateComplete]);
  return { themed, escaped, native: document.getElementById("native")! };
}

describe("number input", () => {
  it("looks like a themed native input", async () => {
    const { themed, native } = await renderNumberInputs();

    expect(look(themed)).toEqual(look(native));
    expect(getComputedStyle(themed.input!).borderStyle).toBe("none");
  });

  it("shows an error in its border and its use-field message once it's edited", async () => {
    render(html`
      <use-field>
        <label for="tickets">Tickets</label>
        <use-number-input id="tickets" lang="en" max="10"></use-number-input>
        <p>Up to 10</p>
      </use-field>
    `);
    const numberInput = document.getElementById("tickets") as UseNumberInput;
    const message = document.querySelector("use-field > p")!;
    await numberInput.updateComplete;
    const colors = () => [
      getComputedStyle(numberInput).borderColor,
      getComputedStyle(message).color,
    ];
    const [validBorder, validMessage] = colors();

    await userEvent.type(numberInput.input!, "11");
    expect(colors()[1]).toBe(validMessage);

    numberInput.input!.blur();
    await numberInput.updateComplete;
    expect(numberInput.matches(":state(user-invalid)")).toBe(true);
    expect(colors()[0]).not.toBe(validBorder);
    expect(colors()[1]).not.toBe(validMessage);
  });

  it("is unthemed inside use-theme-escape", async () => {
    const { escaped } = await renderNumberInputs();

    expect(getComputedStyle(escaped).borderStyle).toBe("none");
    expect(getComputedStyle(escaped.input!).borderStyle).toBe("inset");
  });
});
