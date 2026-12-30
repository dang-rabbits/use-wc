import { afterEach, describe, expect, it } from "vite-plus/test";
import { cdp } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";

function style(id: string, pseudoElement?: string) {
  return getComputedStyle(document.getElementById(id)!, pseudoElement);
}

async function emulateMedia(name: string, value: string) {
  await cdp().send("Emulation.setEmulatedMedia", { features: [{ name, value }] });
}

afterEach(async () => {
  await cdp().send("Emulation.setEmulatedMedia", { features: [] });
});

describe("progress", () => {
  it("draws the track and fill from its tokens", async () => {
    render(html`
      <progress
        value="0.5"
        id="progress"
        style="
          --usewc-color-progress-track-background: rgb(1, 2, 3);
          --usewc-color-progress-track-border: rgb(4, 5, 6);
          --usewc-layout-progress-height: 20px;
        "
      ></progress>
    `);

    expect(style("progress").appearance).toBe("none");
    expect(style("progress").backgroundColor).toBe("rgb(1, 2, 3)");
    expect(style("progress").borderTopColor).toBe("rgb(4, 5, 6)");
    expect(style("progress").height).toBe("20px");
  });

  it("animates only without a value, and runs the other way right to left", async () => {
    render(html`
      <progress value="0.5" id="determinate"></progress>
      <progress id="indeterminate"></progress>
      <progress dir="rtl" id="right-to-left"></progress>
    `);

    expect(style("determinate").animationName).toBe("none");
    expect(style("indeterminate").animationName).toBe("usewc-progress-slide");
    expect(style("indeterminate").animationDirection).toBe("normal");
    expect(style("right-to-left").animationDirection).toBe("reverse");
  });

  it("fades in place with reduced motion", async () => {
    await emulateMedia("prefers-reduced-motion", "reduce");
    render(html`
      <progress id="indeterminate"></progress>
      <progress class="spinner" id="spinner"></progress>
      <button type="button" aria-busy="true" id="busy">Save</button>
    `);

    expect(style("indeterminate").animationName).toBe("usewc-progress-pulse");
    expect(style("spinner").animationName).toBe("usewc-progress-pulse");
    expect(style("busy", "::after").animationName).toBe("usewc-progress-pulse");
  });

  it("keeps the track, segment and ring in forced colors", async () => {
    await emulateMedia("forced-colors", "active");
    render(html`
      <span id="system" style="color: CanvasText; background: Canvas">Text</span>
      <progress id="indeterminate"></progress>
      <progress class="spinner" id="spinner" style="color: red"></progress>
    `);

    expect(style("indeterminate").backgroundColor).toBe(style("system").backgroundColor);
    expect(style("indeterminate").borderTopColor).toBe(style("system").color);
    expect(style("indeterminate").backgroundImage).toContain(style("system").color);
    expect(style("spinner").forcedColorAdjust).toBe("none");
  });
});

describe("meter", () => {
  it("shares the progress track", async () => {
    render(html`
      <progress value="0.5" id="progress"></progress>
      <meter value="0.5" id="meter"></meter>
    `);

    for (const property of [
      "backgroundColor",
      "borderTopColor",
      "borderRadius",
      "height",
    ] as const) {
      expect(style("meter")[property]).toBe(style("progress")[property]);
    }
  });
});

describe("spinner", () => {
  it("is a ring sized and colored by the text around it", async () => {
    render(html`
      <span style="font-size: 40px; color: rgb(1, 2, 3)">
        <progress class="spinner" id="spinner"></progress>
      </span>
    `);

    expect(style("spinner").width).toBe("40px");
    expect(style("spinner").height).toBe("40px");
    expect(style("spinner").borderTopColor).toBe("rgb(1, 2, 3)");
    expect(style("spinner").borderBottomColor).not.toBe("rgb(1, 2, 3)");
    expect(style("spinner").animationName).toBe("usewc-spinner-rotate");
  });
});

describe("opting out", () => {
  it("matches the browser's own look with appearance-native and use-theme-escape", async () => {
    render(html`
      <progress class="appearance-native" id="native-progress"></progress>
      <progress class="spinner appearance-native" id="native-spinner"></progress>
      <meter class="appearance-native" id="native-meter"></meter>
      <use-theme-escape>
        <progress id="escaped-progress"></progress>
        <progress class="spinner" id="escaped-spinner"></progress>
        <meter id="escaped-meter"></meter>
      </use-theme-escape>
    `);

    for (const name of ["progress", "spinner", "meter"]) {
      expect(style(`native-${name}`).appearance).toBe("auto");
      for (const property of [
        "appearance",
        "animationName",
        "width",
        "height",
        "borderTopWidth",
        "backgroundImage",
        "verticalAlign",
      ] as const) {
        expect(style(`escaped-${name}`)[property]).toBe(style(`native-${name}`)[property]);
      }
    }
  });
});
