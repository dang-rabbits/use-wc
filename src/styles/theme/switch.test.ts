import { expect, describe, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-switch-input/use-switch-input";
import { UseSwitchInput } from "../../elements/use-switch-input/use-switch-input";

function part(id: string, name: string) {
  const switchInput = document.getElementById(id) as UseSwitchInput;
  return getComputedStyle(switchInput.shadowRoot!.querySelector(`[part="${name}"]`)!);
}

function relativeLuminance(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = Array.from(context.getImageData(0, 0, 1, 1).data).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: string, second: string) {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

function pageBackground() {
  const body = getComputedStyle(document.body).backgroundColor;
  return body === "rgba(0, 0, 0, 0)"
    ? getComputedStyle(document.documentElement).backgroundColor
    : body;
}

function brandPrimary() {
  const probe = document.createElement("div");
  probe.style.color = "var(--usewc-color-brand-primary)";
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

describe("switch", () => {
  it("fills the track with the brand primary color when on", async () => {
    render(html`
      <use-switch-input id="on" checked aria-label="On"></use-switch-input>
      <use-switch-input id="off" aria-label="Off"></use-switch-input>
    `);
    await (document.getElementById("on") as UseSwitchInput).updateComplete;

    expect(part("on", "track").backgroundColor).toBe(brandPrimary());
    expect(part("off", "track").backgroundColor).not.toBe(brandPrimary());
    expect(part("on", "track").borderRadius).not.toBe("0px");
  });

  it("borders the off track like a checkbox and keeps the thumb at 3:1 against the page", async () => {
    render(html`
      <use-switch-input id="off" aria-label="Off"></use-switch-input>
      <input type="checkbox" id="checkbox" aria-label="Checkbox" />
    `);
    await (document.getElementById("off") as UseSwitchInput).updateComplete;

    expect(part("off", "track").borderTopColor).toBe(
      getComputedStyle(document.getElementById("checkbox")!).borderTopColor,
    );
    expect(
      contrastRatio(part("off", "thumb").backgroundColor, pageBackground()),
    ).toBeGreaterThanOrEqual(3);
  });

  it("keeps the on track at 3:1 against the page and the thumb at 3:1 against the track", async () => {
    render(html`<use-switch-input id="on" checked aria-label="On"></use-switch-input>`);
    await (document.getElementById("on") as UseSwitchInput).updateComplete;

    const track = part("on", "track").backgroundColor;
    expect(contrastRatio(track, pageBackground())).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(part("on", "thumb").backgroundColor, track)).toBeGreaterThanOrEqual(3);
  });

  it("sizes the track from its thumb, padding and border, inside a container at least 24 pixels tall", async () => {
    render(html`<use-switch-input id="sized" aria-label="Sized"></use-switch-input>`);
    const switchInput = document.getElementById("sized") as UseSwitchInput;
    await switchInput.updateComplete;

    const trackStyle = part("sized", "track");
    const thumb = switchInput.shadowRoot!.querySelector('[part="thumb"]')!.getBoundingClientRect();
    const track = switchInput.shadowRoot!.querySelector('[part="track"]')!.getBoundingClientRect();
    const blockInsets =
      parseFloat(trackStyle.paddingTop) +
      parseFloat(trackStyle.paddingBottom) +
      parseFloat(trackStyle.borderTopWidth) +
      parseFloat(trackStyle.borderBottomWidth);
    const inlineInsets =
      parseFloat(trackStyle.paddingLeft) +
      parseFloat(trackStyle.paddingRight) +
      parseFloat(trackStyle.borderLeftWidth) +
      parseFloat(trackStyle.borderRightWidth);

    expect(track.height).toBe(thumb.height + blockInsets);
    expect(track.width).toBe(thumb.width * 2 + inlineInsets);
    expect(switchInput.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
  });

  it("slides the thumb the other way in right-to-left layouts", async () => {
    render(html`
      <use-switch-input id="left-to-right" checked aria-label="On"></use-switch-input>
      <div dir="rtl">
        <use-switch-input id="right-to-left" checked aria-label="On"></use-switch-input>
      </div>
    `);
    await (document.getElementById("right-to-left") as UseSwitchInput).updateComplete;

    const [leftToRightDistance] = part("left-to-right", "thumb").translate.split(" ");
    const [rightToLeftDistance] = part("right-to-left", "thumb").translate.split(" ");
    expect(parseFloat(leftToRightDistance)).toBeGreaterThan(0);
    expect(parseFloat(rightToLeftDistance)).toBe(-parseFloat(leftToRightDistance));
  });

  it("keeps the component's own square, system-color look inside use-theme-escape", async () => {
    render(html`
      <use-theme-escape>
        <use-switch-input id="escaped" checked aria-label="On"></use-switch-input>
      </use-theme-escape>
    `);
    await (document.getElementById("escaped") as UseSwitchInput).updateComplete;

    expect(part("escaped", "track").backgroundColor).not.toBe(brandPrimary());
    expect(part("escaped", "track").borderRadius).toBe("0px");
    expect(part("escaped", "thumb").translate).toBe("none");
  });
});
