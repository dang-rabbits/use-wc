import { expect, describe, it } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";

function box(id: string) {
  return document.getElementById(id)!.getBoundingClientRect();
}

describe("button", () => {
  it("squares a labelled button whose only child is an svg or icon", async () => {
    render(html`
      <button type="button" aria-label="Close" id="svg">
        <svg viewBox="0 0 2 2" width="24" height="24"></svg>
      </button>
      <button type="button" aria-label="Close" id="icon"><span class="icon">&times;</span></button>
    `);

    for (const id of ["svg", "icon"]) {
      expect(box(id).width).toBe(36);
      expect(box(id).height).toBe(36);
    }
  });

  it("keeps its inline padding without a label or a marked-up icon", async () => {
    render(html`
      <button type="button" id="unlabelled"><span class="icon">&times;</span></button>
      <button type="button" aria-label="Close" id="unmarked"><span>&times;</span></button>
    `);

    for (const id of ["unlabelled", "unmarked"]) {
      expect(getComputedStyle(document.getElementById(id)!).paddingLeft).toBe("15px");
    }
  });

  it("holds a pressed or mixed toggle in its pressed look", async () => {
    render(html`
      <button type="button" aria-pressed="false" id="off">Bold</button>
      <button type="button" aria-pressed="true" id="on">Bold</button>
      <button type="button" aria-pressed="mixed" id="mixed">Bold</button>
    `);

    const offStyle = getComputedStyle(document.getElementById("off")!);
    for (const id of ["on", "mixed"]) {
      const pressedStyle = getComputedStyle(document.getElementById(id)!);
      expect(pressedStyle.backgroundColor).not.toBe(offStyle.backgroundColor);
      expect(pressedStyle.boxShadow).not.toBe(offStyle.boxShadow);
    }
  });

  it("renders an unpressed toggle like a plain button", async () => {
    render(html`
      <button type="button" id="plain">Bold</button>
      <button type="button" aria-pressed="false" id="off">Bold</button>
    `);

    const plainStyle = getComputedStyle(document.getElementById("plain")!);
    const offStyle = getComputedStyle(document.getElementById("off")!);
    expect(offStyle.backgroundColor).toBe(plainStyle.backgroundColor);
    expect(offStyle.boxShadow).toBe(plainStyle.boxShadow);
  });

  it("themes the pressed look apart from the active one", async () => {
    render(html`
      <button type="button" id="plain">Bold</button>
      <button
        type="button"
        aria-pressed="true"
        id="pressed"
        style="--usewc-color-button-base-background-pressed: rgb(1, 2, 3)"
      >
        Bold
      </button>
    `);

    const pressedStyle = getComputedStyle(document.getElementById("pressed")!);
    expect(pressedStyle.backgroundColor).toBe("rgb(1, 2, 3)");
    expect(pressedStyle.getPropertyValue("--usewc-local-button-background-active")).toBe(
      getComputedStyle(document.getElementById("plain")!).getPropertyValue(
        "--usewc-local-button-background-active",
      ),
    );
  });

  it("reads each variant's own pressed tokens", async () => {
    render(html`
      <button
        type="button"
        class="primary"
        aria-pressed="true"
        id="primary"
        style="--usewc-color-button-primary-background-pressed: rgb(1, 2, 3)"
      >
        Bold
      </button>
      <button
        type="button"
        class="primary auxiliary"
        aria-pressed="true"
        id="auxiliary"
        style="--usewc-color-button-primary-background-pressed-auxiliary: rgb(4, 5, 6)"
      >
        Bold
      </button>
    `);

    expect(getComputedStyle(document.getElementById("primary")!).backgroundColor).toBe(
      "rgb(1, 2, 3)",
    );
    expect(getComputedStyle(document.getElementById("auxiliary")!).backgroundColor).toBe(
      "rgb(4, 5, 6)",
    );
  });

  it("holds a pressed clear toggle in its pressed look", async () => {
    render(html`
      <button type="button" class="clear" aria-pressed="false" id="off">Bold</button>
      <button type="button" class="clear" aria-pressed="true" id="on">Bold</button>
    `);

    expect(getComputedStyle(document.getElementById("on")!).backgroundColor).not.toBe(
      getComputedStyle(document.getElementById("off")!).backgroundColor,
    );
  });

  it("reads its outset shadow geometry from the shadow tokens", async () => {
    render(html`
      <div
        style="
          --usewc-effect-button-shadow-outset-offset-x: 3px;
          --usewc-effect-button-shadow-outset-offset-y: 3px;
          --usewc-effect-button-shadow-outset-blur: 0px;
          --usewc-effect-button-shadow-outset-spread: 0px;
          --usewc-effect-button-shadow-outset-hover-offset-x: 5px;
          --usewc-effect-button-shadow-outset-hover-offset-y: 5px;
          --usewc-effect-button-shadow-outset-hover-blur: 0px;
          --usewc-effect-button-shadow-outset-hover-spread: 1px;
        "
      >
        <button type="button" id="base">Base</button>
        <button type="button" class="primary" id="primary">Primary</button>
        <button type="button" class="danger" id="danger">Danger</button>
        <button type="button" class="clear" id="clear">Clear</button>
        <button type="button" class="auxiliary" id="auxiliary">Auxiliary</button>
      </div>
    `);

    for (const id of ["base", "primary", "danger"]) {
      const button = document.getElementById(id)!;
      expect(getComputedStyle(button).boxShadow).toContain("3px 3px 0px 0px");
      await userEvent.hover(button);
      await expect.poll(() => getComputedStyle(button).boxShadow).toContain("5px 5px 0px 1px");
    }
    for (const id of ["clear", "auxiliary"]) {
      expect(getComputedStyle(document.getElementById(id)!).boxShadow).toBe("none");
    }
  });

  it("replaces the whole outset shadow with the shortcut tokens", async () => {
    render(html`
      <div
        style="
          --usewc-effect-button-box-shadow-outset: 3px 3px 0 0 rgb(255, 0, 0);
          --usewc-effect-button-box-shadow-outset-hover: 6px 6px 0 0 rgb(0, 0, 255);
        "
      >
        <button type="button" id="base">Base</button>
        <button type="button" class="primary" id="primary">Primary</button>
      </div>
    `);

    for (const id of ["base", "primary"]) {
      const button = document.getElementById(id)!;
      expect(getComputedStyle(button).boxShadow).toContain("rgb(255, 0, 0) 3px 3px 0px 0px");
      await userEvent.hover(button);
      await expect
        .poll(() => getComputedStyle(button).boxShadow)
        .toContain("rgb(0, 0, 255) 6px 6px 0px 0px");
    }
  });
});

describe("radio label button", () => {
  function element(id: string) {
    return document.getElementById(id)!;
  }

  it("holds a label with a checked radio in the pressed look", async () => {
    render(html`
      <label class="appearance-button" id="checked">
        <input type="radio" name="view" value="list" checked /> List
      </label>
      <label class="appearance-button" id="unchecked">
        <input type="radio" name="view" value="board" /> Board
      </label>
      <button type="button" aria-pressed="true" id="pressed">List</button>
      <button type="button" id="resting">Board</button>
    `);

    expect(getComputedStyle(element("checked")).backgroundColor).toBe(
      getComputedStyle(element("pressed")).backgroundColor,
    );
    expect(getComputedStyle(element("unchecked")).backgroundColor).toBe(
      getComputedStyle(element("resting")).backgroundColor,
    );
    expect(box("checked").height).toBe(box("pressed").height);
  });

  it("clips the radio but keeps it focusable and moves the check on click", async () => {
    render(html`
      <label class="appearance-button" id="list">
        <input type="radio" name="view" value="list" id="list-radio" checked /> List
      </label>
      <label class="appearance-button" id="board">
        <input type="radio" name="view" value="board" id="board-radio" /> Board
      </label>
    `);

    expect(getComputedStyle(element("list-radio")).clipPath).toBe("inset(50%)");
    await userEvent.click(element("board"));
    expect((element("board-radio") as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(element("board-radio"));
  });

  it("rings the label of a keyboard-focused radio", async () => {
    render(html`
      <button type="button" id="before">Before</button>
      <label class="appearance-button" id="list">
        <input type="radio" name="view" value="list" checked /> List
      </label>
    `);

    element("before").focus();
    await userEvent.tab();

    await expect.poll(() => getComputedStyle(element("list")).outlineWidth).not.toBe("0px");
  });

  it("dims a label whose radio is disabled", async () => {
    render(html`
      <label class="appearance-button" id="disabled">
        <input type="radio" name="view" value="list" disabled /> List
      </label>
    `);

    expect(Number(getComputedStyle(element("disabled")).opacity)).toBeLessThan(1);
  });

  it("squares an icon-only label named by its radio, and an icon-only link", async () => {
    render(html`
      <label class="appearance-button" id="label">
        <input type="radio" name="view" value="list" aria-label="List" />
        <span class="icon" aria-hidden="true">&#9776;</span>
      </label>
      <a class="appearance-button" href="#" aria-label="Close" id="link"
        ><span class="icon">&times;</span></a
      >
      <button type="button" aria-label="Close" id="button">
        <span class="icon">&times;</span>
      </button>
    `);

    for (const id of ["label", "link"]) {
      expect(box(id).width).toBe(box(id).height);
      expect(box(id).height).toBe(box("button").height);
    }
  });
});

describe("busy button", () => {
  it("shows a ring in the variant's text color without changing size", async () => {
    render(html`
      <button type="button" class="primary" id="resting">Save <b>now</b></button>
      <button type="button" class="primary" aria-busy="true" id="busy">Save <b>now</b></button>
      <button type="button" class="primary" aria-busy="false" id="idle">Save <b>now</b></button>
    `);

    const busy = document.getElementById("busy")!;
    const ringStyle = getComputedStyle(busy, "::after");
    expect(box("busy").width).toBe(box("resting").width);
    expect(box("busy").height).toBe(box("resting").height);
    expect(ringStyle.animationName).toBe("usewc-spinner-rotate");
    expect(ringStyle.borderTopColor).toBe(
      getComputedStyle(document.getElementById("resting")!).color,
    );
    expect(getComputedStyle(busy).webkitTextFillColor).toBe("rgba(0, 0, 0, 0)");
    expect(getComputedStyle(busy.querySelector("b")!).opacity).toBe("0");
    expect(getComputedStyle(document.getElementById("idle")!, "::after").content).toBe("none");
  });

  it("keeps its accessible name", async () => {
    const screen = render(html`<button type="button" aria-busy="true">Save <b>now</b></button>`);

    await expect.element(screen.getByRole("button", { name: "Save now" })).toBeInTheDocument();
  });

  it("covers links, icon-only buttons and segmented sets", async () => {
    render(html`
      <a href="#" class="appearance-button" aria-busy="true" id="link">Save</a>
      <button type="button" aria-label="Refresh" aria-busy="true" id="icon">
        <span class="icon">&times;</span>
      </button>
      <use-control-set class="segmented">
        <button type="button" aria-busy="true" id="segment">Day</button>
      </use-control-set>
    `);

    for (const id of ["link", "icon", "segment"]) {
      const element = document.getElementById(id)!;
      expect(getComputedStyle(element, "::after").animationName).toBe("usewc-spinner-rotate");
      expect(getComputedStyle(element, "::after").borderTopColor).toBe(
        getComputedStyle(element).color,
      );
      expect(getComputedStyle(element).webkitTextFillColor).toBe("rgba(0, 0, 0, 0)");
    }
    expect(box("icon").width).toBe(box("icon").height);
  });

  it("takes system colors in forced colors, in every variant and in a segmented set", async () => {
    await cdp().send("Emulation.setEmulatedMedia", {
      features: [{ name: "forced-colors", value: "active" }],
    });
    try {
      render(html`
        <span
          id="system"
          style="color: ButtonText; background: ButtonFace; border: 1px solid ButtonBorder"
          >Text</span
        >
        <button type="button" class="primary" aria-busy="true" id="primary">Save</button>
        <use-control-set class="segmented">
          <button type="button" aria-pressed="true" aria-busy="true" id="segment">Day</button>
        </use-control-set>
      `);

      const systemStyle = getComputedStyle(document.getElementById("system")!);
      for (const id of ["primary", "segment"]) {
        const busyStyle = getComputedStyle(document.getElementById(id)!);
        for (const property of ["color", "backgroundColor", "borderTopColor"] as const) {
          await expect.poll(() => busyStyle[property]).toBe(systemStyle[property]);
        }
      }
    } finally {
      await cdp().send("Emulation.setEmulatedMedia", { features: [] });
    }
  });

  it("leaves native and escaped buttons alone", async () => {
    render(html`
      <button type="button" class="appearance-native" aria-busy="true" id="native">Save</button>
      <use-theme-escape>
        <button type="button" aria-busy="true" id="escaped"><b>Save</b></button>
      </use-theme-escape>
    `);

    for (const id of ["native", "escaped"]) {
      const element = document.getElementById(id)!;
      expect(getComputedStyle(element, "::after").content).toBe("none");
      expect(getComputedStyle(element).webkitTextFillColor).toBe(getComputedStyle(element).color);
    }
    expect(getComputedStyle(document.querySelector("#escaped b")!).opacity).toBe("1");
  });
});
