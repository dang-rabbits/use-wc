import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";

function description(fieldId: string) {
  return document.querySelector(`#${fieldId} > p`)!;
}

function tokenColor(token: string) {
  const probe = document.createElement("div");
  probe.style.color = `var(${token})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

describe("use-field description", () => {
  it("stays neutral without an icon while every control is valid", async () => {
    render(html`
      <use-field id="valid">
        <label for="valid-input">Name</label>
        <input id="valid-input" />
        <p>Your full name.</p>
      </use-field>
    `);
    const paragraph = description("valid");
    expect(getComputedStyle(paragraph).color).toBe(tokenColor("--usewc-color-form-helper-text"));
    expect(getComputedStyle(paragraph, "::before").content).toBe("none");
  });

  for (const [name, control] of [
    ["input", html`<input id="control" aria-invalid="true" />`],
    ["textarea", html`<textarea id="control" aria-invalid="true"></textarea>`],
    [
      "select",
      html`<select id="control" aria-invalid="true">
        <option>One</option>
      </select>`,
    ],
    ["custom control", html`<button type="button" id="control" aria-invalid="true">Pick</button>`],
  ] as const) {
    it(`turns into error text with an icon when a ${name} is invalid`, async () => {
      render(html`
        <use-field id="invalid">
          <label for="control">Field</label>
          ${control}
          <p>This field is required.</p>
        </use-field>
      `);
      const paragraph = description("invalid");
      const icon = getComputedStyle(paragraph, "::before");
      expect(getComputedStyle(paragraph).color).toBe(
        tokenColor("--usewc-color-form-helper-text-invalid"),
      );
      expect(icon.maskImage).toContain("data:image/svg+xml");
      expect(icon.backgroundColor).toBe(getComputedStyle(paragraph).color);
      expect(parseFloat(icon.inlineSize)).toBeGreaterThan(0);
    });
  }

  it("turns into error text once a required textarea is user-invalid", async () => {
    const screen = render(html`
      <form>
        <use-field id="user-invalid">
          <label for="user-invalid-textarea">Notes</label>
          <textarea id="user-invalid-textarea" required></textarea>
          <p>Notes are required.</p>
        </use-field>
      </form>
    `);
    const textarea = screen.getByRole("textbox");
    await textarea.fill("note");
    await textarea.clear();
    document.querySelector("form")!.requestSubmit();
    expect(getComputedStyle(description("user-invalid")).color).toBe(
      tokenColor("--usewc-color-form-helper-text-invalid"),
    );
  });

  it("keeps the icon out of the accessible name", async () => {
    render(html`
      <use-field id="accessible">
        <label for="accessible-input">Name</label>
        <input id="accessible-input" aria-invalid="true" aria-describedby="accessible-error" />
        <p id="accessible-error">Name is required.</p>
      </use-field>
    `);
    expect(getComputedStyle(description("accessible"), "::before").content).toBe('"" / ""');
  });
});

describe("use-field invalid control border", () => {
  it("darkens to the invalid hover red instead of the neutral hover gray", async () => {
    const screen = render(html`
      <use-field>
        <label for="hover-input">Name</label>
        <input id="hover-input" aria-invalid="true" />
      </use-field>
    `);
    const input = document.getElementById("hover-input")!;
    expect(getComputedStyle(input).borderColor).toBe(
      tokenColor("--usewc-color-input-border-invalid"),
    );
    await screen.getByRole("textbox").hover();
    expect(getComputedStyle(input).borderColor).toBe(
      tokenColor("--usewc-color-input-border-invalid-hover"),
    );
  });

  it("darkens an invalid input-group wrapper on hover", async () => {
    const screen = render(html`
      <use-field>
        <label for="group-input">Amount</label>
        <div class="appearance-input" id="group">
          <span>$</span>
          <input id="group-input" aria-invalid="true" />
        </div>
      </use-field>
    `);
    await screen.getByRole("textbox").hover();
    expect(getComputedStyle(document.getElementById("group")!).borderColor).toBe(
      tokenColor("--usewc-color-input-border-invalid-hover"),
    );
  });
});
