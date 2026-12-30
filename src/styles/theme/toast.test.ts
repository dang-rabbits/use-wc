import { afterEach, describe, expect, it } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-pattern/use-pattern";
import "../../elements/use-toaster/use-toaster";
import type { UseToast } from "../../elements/use-toaster/use-toast";

const toaster = html`
  <use-toaster>
    <use-toast>
      <use-pattern class="alert success"><p>Invoice sent</p></use-pattern>
    </use-toast>
  </use-toaster>
`;

async function shownToast() {
  const toast = document.querySelector("use-toast") as UseToast;
  await toast.updateComplete;
  return {
    toaster: getComputedStyle(toast.parentElement as Element),
    toast: getComputedStyle(toast),
    base: getComputedStyle(toast.shadowRoot?.querySelector("[part=base]") as Element),
  };
}

afterEach(() => {
  document.querySelectorAll("use-toast").forEach((toast) => toast.close());
});

describe("toast", () => {
  it("lifts the alert off the page, without the popover surface around the stack", async () => {
    render(toaster);
    const style = await shownToast();

    expect(style.toaster.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(style.toaster.boxShadow).toBe("none");
    expect(style.toast.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(style.toast.boxShadow).not.toBe("none");
    expect(style.base.borderBlockStartWidth).toBe("0px");
  });

  it("keeps the element's own look inside use-theme-escape", async () => {
    render(html`<use-theme-escape>${toaster}</use-theme-escape>`);
    const style = await shownToast();

    expect(style.toast.boxShadow).toBe("none");
    expect(style.base.borderBlockStartWidth).toBe("1px");
    expect(style.base.paddingBlockStart).toBe("12px");
  });
});
