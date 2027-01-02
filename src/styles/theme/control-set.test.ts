import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "../tokens.css";
import "../theme.css";
import "../../elements/use-control-set/use-control-set.ts";

function element(id: string) {
  return document.getElementById(id)!;
}

describe("control set", () => {
  it("holds a current page link in its pressed look", async () => {
    render(html`
      <use-control-set>
        <a class="appearance-button" href="#" id="page">1</a>
        <a class="appearance-button" href="#" id="current" aria-current="page">2</a>
      </use-control-set>
    `);

    const pageStyle = getComputedStyle(element("page"));
    const currentStyle = getComputedStyle(element("current"));
    expect(currentStyle.backgroundColor).not.toBe(pageStyle.backgroundColor);
  });

  it("ignores aria-current set to false", async () => {
    render(html`
      <use-control-set>
        <a class="appearance-button" href="#" id="page">1</a>
        <a class="appearance-button" href="#" id="not-current" aria-current="false">2</a>
      </use-control-set>
    `);

    expect(getComputedStyle(element("not-current")).backgroundColor).toBe(
      getComputedStyle(element("page")).backgroundColor,
    );
  });

  it("keeps the outer corners rounded and squares the touching ones", async () => {
    render(html`
      <use-control-set>
        <button id="first">1</button>
        <button id="middle">2</button>
        <button id="last">3</button>
      </use-control-set>
      <button id="standalone">4</button>
    `);

    const radius = getComputedStyle(element("standalone")).borderTopLeftRadius;
    expect(radius).not.toBe("0px");

    const firstStyle = getComputedStyle(element("first"));
    expect(firstStyle.borderTopLeftRadius).toBe(radius);
    expect(firstStyle.borderBottomLeftRadius).toBe(radius);
    expect(firstStyle.borderTopRightRadius).toBe("0px");
    expect(firstStyle.borderBottomRightRadius).toBe("0px");

    const middleStyle = getComputedStyle(element("middle"));
    expect(middleStyle.borderTopLeftRadius).toBe("0px");
    expect(middleStyle.borderTopRightRadius).toBe("0px");

    const lastStyle = getComputedStyle(element("last"));
    expect(lastStyle.borderTopLeftRadius).toBe("0px");
    expect(lastStyle.borderBottomLeftRadius).toBe("0px");
    expect(lastStyle.borderTopRightRadius).toBe(radius);
    expect(lastStyle.borderBottomRightRadius).toBe(radius);
  });

  it("keeps every corner of a lone child rounded", async () => {
    render(html`
      <use-control-set>
        <button id="lone">1</button>
      </use-control-set>
      <button id="standalone">2</button>
    `);

    const radius = getComputedStyle(element("standalone")).borderTopLeftRadius;
    const loneStyle = getComputedStyle(element("lone"));
    expect(loneStyle.borderTopLeftRadius).toBe(radius);
    expect(loneStyle.borderTopRightRadius).toBe(radius);
    expect(loneStyle.borderBottomLeftRadius).toBe(radius);
    expect(loneStyle.borderBottomRightRadius).toBe(radius);
  });

  it("keeps a focused child above a hovered sibling", async () => {
    render(html`
      <use-control-set>
        <button id="focused">1</button>
        <button id="hovered">2</button>
      </use-control-set>
    `);

    element("focused").focus();
    await userEvent.hover(element("hovered"));

    const focusedLayer = Number(getComputedStyle(element("focused")).zIndex);
    const hoveredLayer = Number(getComputedStyle(element("hovered")).zIndex);
    expect(hoveredLayer).toBe(1);
    expect(focusedLayer).toBeGreaterThan(hoveredLayer);
  });

  it("leaves its children unthemed inside use-theme-escape, hovered or not", async () => {
    render(html`
      <use-theme-escape>
        <use-control-set style="--usewc-effect-control-set-border-radius-sequential: 7px">
          <button id="first">1</button>
          <button id="middle">2</button>
          <button id="last">3</button>
        </use-control-set>
        <button id="native">4</button>
      </use-theme-escape>
    `);

    const nativeStyle = getComputedStyle(element("native"));
    const look = (id: string) => {
      const style = getComputedStyle(element(id));
      return {
        marginInlineStart: style.marginInlineStart,
        borderTopLeftRadius: style.borderTopLeftRadius,
        borderTopRightRadius: style.borderTopRightRadius,
        zIndex: style.zIndex,
      };
    };
    const nativeLook = {
      marginInlineStart: nativeStyle.marginInlineStart,
      borderTopLeftRadius: nativeStyle.borderTopLeftRadius,
      borderTopRightRadius: nativeStyle.borderTopRightRadius,
      zIndex: nativeStyle.zIndex,
    };

    expect(look("first")).toEqual(nativeLook);
    expect(look("middle")).toEqual(nativeLook);
    expect(look("last")).toEqual(nativeLook);

    await userEvent.hover(element("middle"));

    expect(element("middle").matches(":hover")).toBe(true);
    expect(look("middle")).toEqual(nativeLook);
  });

  it("leaves an icon-only segment unsized inside use-theme-escape", async () => {
    render(html`
      <use-theme-escape>
        <use-control-set class="segmented small">
          <button id="icon" aria-label="Close"><svg width="10" height="10"></svg></button>
        </use-control-set>
        <button id="native" aria-label="Close"><svg width="10" height="10"></svg></button>
      </use-theme-escape>
    `);

    expect(getComputedStyle(element("icon")).inlineSize).toBe(
      getComputedStyle(element("native")).inlineSize,
    );
    expect(getComputedStyle(element("icon").parentElement!).borderTopLeftRadius).toBe("0px");
  });

  it("renders a plain span as a bordered cell matching its neighbors' height", async () => {
    render(html`
      <use-control-set>
        <a class="appearance-button" href="#" id="page">1</a>
        <span id="gap" aria-hidden="true">&hellip;</span>
        <a class="appearance-button" href="#">10</a>
      </use-control-set>
    `);

    const gapStyle = getComputedStyle(element("gap"));
    expect(gapStyle.borderTopWidth).toBe("1px");
    expect(gapStyle.marginInlineStart).toBe("-1px");
    expect(element("gap").getBoundingClientRect().height).toBe(
      element("page").getBoundingClientRect().height,
    );
  });

  it("casts one shadow from a set holding a primary button instead of one per child", async () => {
    render(html`
      <use-control-set id="set">
        <button type="button" class="primary" id="action">Save</button>
        <button type="button" class="primary" id="trigger" aria-label="More save options">
          <use-caret></use-caret>
        </button>
      </use-control-set>
      <button type="button" class="primary" id="lone">Save</button>
    `);

    const setShadow = getComputedStyle(element("set")).boxShadow;
    const loneShadow = getComputedStyle(element("lone")).boxShadow;
    expect(setShadow).not.toBe("none");
    expect(loneShadow).toContain(setShadow);
    for (const id of ["action", "trigger"]) {
      expect(getComputedStyle(element(id)).boxShadow).not.toContain("1px 2px");
      expect(getComputedStyle(element(id)).boxShadow).toContain("inset");
    }

    await userEvent.hover(element("trigger"));
    expect(element("trigger").matches(":hover")).toBe(true);
    expect(getComputedStyle(element("set")).boxShadow).toBe(setShadow);
  });

  it("tints a danger set's shadow from the danger button", async () => {
    render(html`
      <use-control-set id="set">
        <button type="button" class="danger">Delete</button>
        <button type="button" class="danger" aria-label="More delete options">
          <use-caret></use-caret>
        </button>
      </use-control-set>
      <button type="button" class="danger" id="lone">Delete</button>
    `);

    expect(getComputedStyle(element("lone")).boxShadow).toContain(
      getComputedStyle(element("set")).boxShadow,
    );
  });

  it("follows the button shadow geometry tokens", async () => {
    render(html`
      <use-control-set
        id="set"
        style="--usewc-effect-button-shadow-outset-offset-x: 3px; --usewc-effect-button-shadow-outset-offset-y: 3px; --usewc-effect-button-shadow-outset-blur: 0px;"
      >
        <button type="button" class="primary">Save</button>
        <button type="button" class="primary" aria-label="More save options">
          <use-caret></use-caret>
        </button>
      </use-control-set>
    `);

    expect(getComputedStyle(element("set")).boxShadow).toContain("3px 3px 0px 0px");
  });

  it("casts one base-tinted shadow from a set of base buttons", async () => {
    render(html`
      <use-control-set id="set">
        <button type="button" id="first">Bold</button>
        <button type="button">Italic</button>
      </use-control-set>
      <button type="button" id="lone">Bold</button>
    `);

    const setShadow = getComputedStyle(element("set")).boxShadow;
    expect(setShadow).toContain("0px 1px 2px 0px");
    expect(getComputedStyle(element("lone")).boxShadow).toContain(setShadow);
    expect(getComputedStyle(element("first")).boxShadow).not.toContain("1px 2px");
  });

  it("leaves a set of only clear or auxiliary buttons without a shadow", async () => {
    render(html`
      <use-control-set id="set">
        <button type="button" class="clear">Bold</button>
        <button type="button" class="auxiliary">Italic</button>
      </use-control-set>
    `);

    expect(getComputedStyle(element("set")).boxShadow).toBe("none");
  });

  it("follows the button shadow shortcut tokens", async () => {
    render(html`
      <use-control-set
        id="set"
        style="--usewc-effect-button-box-shadow-outset: 3px 3px 0 0 rgb(255, 0, 0);"
      >
        <button type="button" class="primary">Save</button>
        <button type="button" class="primary" aria-label="More save options">
          <use-caret></use-caret>
        </button>
      </use-control-set>
    `);

    expect(getComputedStyle(element("set")).boxShadow).toBe("rgb(255, 0, 0) 3px 3px 0px 0px");
  });
});

describe("segmented control set", () => {
  const transparent = "rgba(0, 0, 0, 0)";

  it("raises the checked radio's label as a thumb and moves it on click", async () => {
    render(html`
      <use-control-set class="segmented">
        <label class="appearance-button" id="list"
          ><input type="radio" name="view" value="list" checked /> List</label
        >
        <label class="appearance-button" id="board"
          ><input type="radio" name="view" value="board" /> Board</label
        >
      </use-control-set>
    `);

    expect(getComputedStyle(element("board")).backgroundColor).toBe(transparent);
    expect(getComputedStyle(element("list")).backgroundColor).not.toBe(transparent);
    expect(getComputedStyle(element("list")).boxShadow).not.toBe("none");

    await userEvent.click(element("board"));

    expect(element("board").querySelector("input")!.checked).toBe(true);
    await expect.poll(() => getComputedStyle(element("list")).backgroundColor).toBe(transparent);
    expect(getComputedStyle(element("board")).backgroundColor).not.toBe(transparent);
  });

  it("moves the selection with the arrow keys and submits the selected value", async () => {
    render(html`
      <form id="form">
        <use-control-set class="segmented">
          <label class="appearance-button"
            ><input type="radio" name="view" value="list" id="list" checked /> List</label
          >
          <label class="appearance-button"
            ><input type="radio" name="view" value="board" /> Board</label
          >
        </use-control-set>
      </form>
    `);

    element("list").focus();
    await userEvent.keyboard("{ArrowRight}");

    const formData = new FormData(element("form") as HTMLFormElement);
    expect(formData.get("view")).toBe("board");
  });

  it("rings the label of a keyboard-focused radio", async () => {
    render(html`
      <button id="before">Before</button>
      <use-control-set class="segmented">
        <label class="appearance-button" id="list"
          ><input type="radio" name="view" value="list" checked /> List</label
        >
        <label class="appearance-button"
          ><input type="radio" name="view" value="board" /> Board</label
        >
      </use-control-set>
    `);

    element("before").focus();
    await userEvent.tab();

    await expect.poll(() => getComputedStyle(element("list")).outlineStyle).toBe("solid");
  });

  it("raises an aria-pressed button but not a mixed one", async () => {
    render(html`
      <use-control-set class="segmented">
        <button type="button" id="pressed" aria-pressed="true">Day</button>
        <button type="button" id="mixed" aria-pressed="mixed">Week</button>
        <button type="button" id="unpressed" aria-pressed="false">Month</button>
      </use-control-set>
    `);

    expect(getComputedStyle(element("pressed")).backgroundColor).not.toBe(transparent);
    expect(getComputedStyle(element("mixed")).backgroundColor).toBe(transparent);
    expect(getComputedStyle(element("unpressed")).backgroundColor).toBe(transparent);
  });

  it("drops the fused strip's overlap, squared corners, and shared shadow", async () => {
    render(html`
      <use-control-set class="segmented" id="set">
        <button type="button" id="first" aria-pressed="true">Day</button>
        <button type="button" id="middle" aria-pressed="false">Week</button>
        <button type="button" id="last" aria-pressed="false">Month</button>
      </use-control-set>
    `);

    expect(getComputedStyle(element("set")).boxShadow).toBe("none");
    expect(getComputedStyle(element("set")).backgroundColor).not.toBe(transparent);

    const radius = getComputedStyle(element("first")).borderTopRightRadius;
    expect(radius).not.toBe("0px");
    for (const id of ["first", "middle", "last"]) {
      const style = getComputedStyle(element(id));
      expect(style.marginInlineStart).toBe("0px");
      expect(style.borderTopLeftRadius).toBe(radius);
      expect(style.borderBottomRightRadius).toBe(radius);
    }
  });

  it("keeps a radio label as tall as a button segment", async () => {
    render(html`
      <use-control-set class="segmented">
        <label class="appearance-button" id="label"
          ><input type="radio" name="view" value="list" checked /> List</label
        >
        <button type="button" id="button" aria-pressed="false">Board</button>
      </use-control-set>
    `);

    expect(element("label").getBoundingClientRect().height).toBe(
      element("button").getBoundingClientRect().height,
    );
  });

  it("shrinks every segment and the track's radius with the small class", async () => {
    render(html`
      <use-control-set class="segmented" id="base-set">
        <label class="appearance-button" id="base-label"
          ><input type="radio" name="base" value="list" checked /> List</label
        >
      </use-control-set>
      <use-control-set class="segmented small" id="small-set">
        <label class="appearance-button" id="small-label"
          ><input type="radio" name="small" value="list" checked /> List</label
        >
        <button type="button" id="small-button" aria-pressed="false">Board</button>
      </use-control-set>
      <button type="button" class="small" id="lone-small">Board</button>
    `);

    const baseHeight = element("base-label").getBoundingClientRect().height;
    const smallHeight = element("small-label").getBoundingClientRect().height;
    expect(smallHeight).toBeLessThan(baseHeight);
    expect(element("small-button").getBoundingClientRect().height).toBe(smallHeight);
    expect(getComputedStyle(element("small-label")).fontSize).toBe(
      getComputedStyle(element("lone-small")).fontSize,
    );
    expect(getComputedStyle(element("small-set")).borderTopLeftRadius).toBe(
      getComputedStyle(element("lone-small")).borderTopLeftRadius,
    );
  });

  it("fills only the thumb with a primary or danger variant on the set", async () => {
    render(html`
      <use-control-set class="segmented" id="neutral-set">
        <label class="appearance-button" id="neutral"
          ><input type="radio" name="neutral" value="list" checked /> List</label
        >
      </use-control-set>
      <use-control-set class="segmented primary" id="primary-set">
        <label class="appearance-button" id="primary"
          ><input type="radio" name="primary" value="list" checked /> List</label
        >
        <label class="appearance-button" id="primary-unselected"
          ><input type="radio" name="primary" value="board" /> Board</label
        >
      </use-control-set>
      <use-control-set class="segmented danger">
        <label class="appearance-button" id="danger"
          ><input type="radio" name="danger" value="list" checked /> List</label
        >
      </use-control-set>
      <button type="button" class="primary" id="lone-primary">Save</button>
      <button type="button" class="danger" id="lone-danger">Delete</button>
    `);

    const primaryStyle = getComputedStyle(element("primary"));
    const lonePrimaryStyle = getComputedStyle(element("lone-primary"));
    expect(primaryStyle.backgroundColor).toBe(lonePrimaryStyle.backgroundColor);
    expect(primaryStyle.color).toBe(lonePrimaryStyle.color);
    expect(getComputedStyle(element("danger")).backgroundColor).toBe(
      getComputedStyle(element("lone-danger")).backgroundColor,
    );
    expect(getComputedStyle(element("primary-unselected")).backgroundColor).toBe(transparent);
    expect(getComputedStyle(element("primary-set")).backgroundColor).toBe(
      getComputedStyle(element("neutral-set")).backgroundColor,
    );
  });

  it("is as tall as the inputs and buttons beside it", async () => {
    render(html`
      <use-control-set class="segmented" id="text-set">
        <button type="button" aria-pressed="true">Board</button>
        <a class="appearance-button" href="#">List</a>
      </use-control-set>
      <use-control-set class="segmented" id="radio-set">
        <label class="appearance-button"
          ><input type="radio" name="view" value="list" checked /> List</label
        >
      </use-control-set>
      <use-control-set class="segmented" id="icon-set">
        <button type="button" aria-label="List" aria-pressed="true">
          <svg width="16" height="16"></svg>
        </button>
      </use-control-set>
      <button type="button" id="lone-button">Board</button>
      <input type="text" aria-label="Search" id="input" />
      <select aria-label="Sort" id="select">
        <option>Newest</option>
      </select>
    `);

    const buttonHeight = element("lone-button").getBoundingClientRect().height;
    for (const id of ["text-set", "radio-set", "icon-set", "input", "select"]) {
      expect(element(id).getBoundingClientRect().height, id).toBe(buttonHeight);
    }
  });

  it("is as tall as a small button with the small class", async () => {
    render(html`
      <use-control-set class="segmented small" id="text-set">
        <button type="button" aria-pressed="true">Board</button>
        <a class="appearance-button" href="#">List</a>
      </use-control-set>
      <use-control-set class="segmented small" id="radio-set">
        <label class="appearance-button"
          ><input type="radio" name="view" value="list" checked /> List</label
        >
      </use-control-set>
      <use-control-set class="segmented small" id="icon-set">
        <button type="button" aria-label="List" aria-pressed="true">
          <svg width="16" height="16"></svg>
        </button>
      </use-control-set>
      <button type="button" class="small" id="lone-small">Board</button>
    `);

    const smallHeight = element("lone-small").getBoundingClientRect().height;
    for (const id of ["text-set", "radio-set", "icon-set"]) {
      expect(element(id).getBoundingClientRect().height, id).toBe(smallHeight);
    }
  });

  it("stays as tall as a button when the track's padding changes", async () => {
    render(html`
      <use-control-set
        class="segmented"
        id="set"
        style="--usewc-layout-control-set-segmented-padding: 6px"
      >
        <button type="button" aria-pressed="true">Board</button>
      </use-control-set>
      <button type="button" id="lone-button">Board</button>
    `);

    expect(element("set").getBoundingClientRect().height).toBe(
      element("lone-button").getBoundingClientRect().height,
    );
  });

  it("squares icon-only segments, and keeps small ones at least 24px wide", async () => {
    render(html`
      <use-control-set class="segmented" id="base-set">
        <button type="button" aria-label="List" aria-pressed="true" id="base-button">
          <svg width="16" height="16"></svg>
        </button>
        <label class="appearance-button" id="base-label">
          <input type="radio" name="base-icon" value="board" aria-label="Board" />
          <svg width="16" height="16"></svg>
        </label>
        <button type="button" aria-pressed="false" id="base-text">Calendar</button>
      </use-control-set>
      <use-control-set class="segmented small">
        <button type="button" aria-label="List" aria-pressed="true" id="small-button">
          <svg width="16" height="16"></svg>
        </button>
        <label class="appearance-button" id="small-label">
          <input type="radio" name="small-icon" value="board" aria-label="Board" />
          <svg width="16" height="16"></svg>
        </label>
        <button type="button" aria-pressed="false" id="small-text">Calendar</button>
      </use-control-set>
    `);

    for (const size of ["base", "small"]) {
      const textHeight = element(`${size}-text`).getBoundingClientRect().height;
      for (const kind of ["button", "label"]) {
        const box = element(`${size}-${kind}`).getBoundingClientRect();
        expect(box.width).toBe(Math.max(box.height, 24));
        expect(box.height).toBe(textHeight);
      }
    }
    expect(element("small-button").getBoundingClientRect().width).toBeLessThan(
      element("base-button").getBoundingClientRect().width,
    );
  });
});
