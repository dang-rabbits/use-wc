import { afterEach, expect, describe, it } from "vite-plus/test";
import { cdp } from "vite-plus/test/browser";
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

async function emulateMedia(name: string, value: string) {
  await cdp().send("Emulation.setEmulatedMedia", { features: [{ name, value }] });
}

afterEach(async () => {
  await cdp().send("Emulation.setEmulatedMedia", { features: [] });
});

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

describe("use-field description link", () => {
  function linkStyle(id: string) {
    return getComputedStyle(document.getElementById(id)!);
  }

  function defaultDecorationColor(token: string) {
    const opacity = getComputedStyle(document.documentElement).getPropertyValue(
      "--usewc-effect-link-decoration-opacity",
    );
    return tokenColor(token).replace(")", ` / ${parseFloat(opacity)})`);
  }

  function invalidField() {
    return html`
      <use-field id="link-field">
        <label for="link-input">Company</label>
        <input id="link-input" aria-invalid="true" />
        <p>Can't be changed while there are <a href="#invoices" id="link">3 draft invoices</a>.</p>
      </use-field>
    `;
  }

  for (const colorScheme of ["light", "dark"]) {
    it(`matches the error text and stays underlined in ${colorScheme}`, async () => {
      await emulateMedia("prefers-color-scheme", colorScheme);
      const screen = render(invalidField());
      const errorColor = getComputedStyle(description("link-field")).color;
      expect(errorColor).toBe(tokenColor("--usewc-color-form-helper-text-invalid"));
      expect(linkStyle("link").color).toBe(errorColor);
      expect(linkStyle("link").textDecorationLine).toBe("underline");
      expect(linkStyle("link").textDecorationColor).toBe(
        defaultDecorationColor("--usewc-color-form-helper-text-invalid"),
      );

      await screen.getByRole("link").hover();
      const hoverColor = tokenColor("--usewc-color-form-helper-text-invalid-link-hover");
      expect(hoverColor).not.toBe(errorColor);
      expect(linkStyle("link").color).toBe(hoverColor);
      expect(linkStyle("link").textDecorationColor).toBe(
        defaultDecorationColor("--usewc-color-form-helper-text-invalid-link-hover"),
      );
      expect(tokenColor("--usewc-color-form-helper-text-invalid-link-active")).not.toBe(hoverColor);
    });
  }

  it("keeps the underline inside page chrome", async () => {
    render(html`<footer>${invalidField()}</footer>`);
    expect(linkStyle("link").textDecorationLine).toBe("underline");
  });

  it("keeps the standard focus ring", async () => {
    render(html`<a href="#standard" id="standard">Standard</a>${invalidField()}`);
    for (const property of ["outlineColor", "outlineStyle", "outlineOffset"] as const) {
      expect(linkStyle("link")[property]).toBe(linkStyle("standard")[property]);
    }
  });

  it("uses the system link color in forced colors", async () => {
    await emulateMedia("forced-colors", "active");
    render(html`<span id="system" style="color: LinkText">Text</span>${invalidField()}`);
    expect(linkStyle("link").color).toBe(linkStyle("system").color);
    expect(linkStyle("link").textDecorationLine).toBe("underline");
  });

  it("leaves links alone in a valid field", async () => {
    render(html`
      <a href="#standard" id="standard">Standard</a>
      <use-field>
        <label for="valid-link-input">Company</label>
        <input id="valid-link-input" />
        <p>See <a href="#help" id="valid-link">naming rules</a>.</p>
      </use-field>
    `);
    expect(linkStyle("valid-link").color).toBe(linkStyle("standard").color);
    expect(linkStyle("valid-link").textDecorationColor).toBe(
      linkStyle("standard").textDecorationColor,
    );
  });

  it("leaves links alone that opt out or use another appearance", async () => {
    render(html`
      <a href="#native" id="native" class="appearance-native">Native</a>
      <a href="#button" id="button" class="appearance-button">Button</a>
      <use-theme-escape><a href="#escaped" id="escaped">Escaped</a></use-theme-escape>
      <use-field>
        <label for="opt-out-input">Company</label>
        <input id="opt-out-input" aria-invalid="true" />
        <p>
          <a href="#native" id="field-native" class="appearance-native">Native</a>
          <a href="#button" id="field-button" class="appearance-button">Button</a>
          <use-theme-escape><a href="#escaped" id="field-escaped">Escaped</a></use-theme-escape>
        </p>
      </use-field>
    `);
    for (const id of ["native", "button", "escaped"]) {
      for (const property of ["color", "textDecorationLine", "textDecorationColor"] as const) {
        expect(linkStyle(`field-${id}`)[property]).toBe(linkStyle(id)[property]);
      }
    }
  });
});
