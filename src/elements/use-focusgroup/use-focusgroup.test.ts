import { expect, describe, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-focusgroup";
import "../use-menu/use-menu";
import "../use-caret/use-caret";
import { UseMenu } from "../use-menu/use-menu";
import { UseFocusgroup } from "./use-focusgroup";
import { morph, removeAttributes } from "../../utils/morph-test-helpers";

function waitForOpenState(menu: UseMenu, expected: boolean) {
  return new Promise<void>((resolve, reject) => {
    const deadline = Date.now() + 1000;
    const check = () => {
      if (menu.matches(":popover-open") === expected) {
        resolve();
        return;
      }
      if (Date.now() > deadline) {
        reject(new Error(`Timed out waiting for :popover-open to be ${expected}`));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

function settle() {
  return new Promise<void>((resolve) => setTimeout(resolve, 100));
}

describe("use-focusgroup", () => {
  it("moves focus between items with arrow keys", async () => {
    render(html`
      <use-focusgroup features="inline">
        <button type="button" id="first">first</button>
        <button type="button" id="second">second</button>
      </use-focusgroup>
    `);
    await settle();

    const first = document.getElementById("first") as HTMLButtonElement;
    const second = document.getElementById("second") as HTMLButtonElement;

    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(second);
    expect(first.getAttribute("tabindex")).toBe("-1");

    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(first);
  });

  function byId(id: string) {
    return document.getElementById(id) as HTMLElement;
  }

  async function press(key: string, expectedId: string) {
    await userEvent.keyboard(key);
    expect(document.activeElement?.id).toBe(expectedId);
  }

  describe("Home and End", () => {
    for (const features of ["", "inline", "block", "wrap", "no-memory"]) {
      it(`moves to the first and last item with features="${features}"`, async () => {
        render(html`
          <use-focusgroup features=${features}>
            <button type="button" id="first">first</button>
            <button type="button" id="second">second</button>
            <button type="button" id="third">third</button>
          </use-focusgroup>
        `);
        await settle();

        byId("second").focus();
        await press("{End}", "third");
        await press("{End}", "third");
        await press("{Home}", "first");
        await press("{Home}", "first");
      });
    }

    it("leaves the keys alone in form fields", async () => {
      render(html`
        <use-focusgroup>
          <button type="button" id="first">first</button>
          <input id="input" value="text" />
          <textarea id="textarea">text</textarea>
          <select id="select">
            <option>one</option>
            <option>two</option>
          </select>
          <button type="button" id="last">last</button>
        </use-focusgroup>
      `);
      await settle();

      for (const id of ["input", "textarea", "select"]) {
        byId(id).focus();
        await press("{Home}", id);
        await press("{End}", id);
      }
    });

    it("leaves the keys alone inside an open dialog", async () => {
      render(html`
        <use-focusgroup>
          <button type="button" id="first">first</button>
          <dialog id="dialog">
            <button type="button" id="one">one</button>
            <button type="button" id="two">two</button>
          </dialog>
          <button type="button" id="last">last</button>
        </use-focusgroup>
      `);
      await settle();
      const dialog = byId("dialog") as HTMLDialogElement;
      dialog.show();
      await settle();

      byId("two").focus();
      await press("{Home}", "two");
      await press("{End}", "two");
      dialog.close();
    });
  });

  it("leaves keys pressed with a modifier to the browser", async () => {
    render(html`
      <use-focusgroup>
        <button type="button" id="first">first</button>
        <button type="button" id="second">second</button>
        <button type="button" id="third">third</button>
      </use-focusgroup>
    `);
    await settle();
    const second = byId("second");
    second.focus();

    for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]) {
        const event = new KeyboardEvent("keydown", {
          key,
          [modifier]: true,
          bubbles: true,
          cancelable: true,
        });
        second.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(second);
      }
    }
  });

  describe("right-to-left", () => {
    it("moves in the text direction, wraps, and keeps Home, End and the block axis", async () => {
      render(html`
        <div dir="rtl">
          <use-focusgroup features="wrap">
            <button type="button" id="first">first</button>
            <button type="button" id="second">second</button>
            <button type="button" id="third">third</button>
          </use-focusgroup>
        </div>
      `);
      await settle();

      byId("first").focus();
      await press("{ArrowLeft}", "second");
      await press("{ArrowRight}", "first");
      await press("{ArrowRight}", "third");
      await press("{ArrowLeft}", "first");
      await press("{ArrowDown}", "second");
      await press("{ArrowUp}", "first");
      await press("{End}", "third");
      await press("{Home}", "first");
    });

    it("ignores ArrowLeft and ArrowRight when only the block axis is enabled", async () => {
      render(html`
        <use-focusgroup features="block" dir="rtl">
          <button type="button" id="first">first</button>
          <button type="button" id="second">second</button>
          <button type="button" id="third">third</button>
        </use-focusgroup>
      `);
      await settle();

      byId("second").focus();
      await press("{ArrowLeft}", "second");
      await press("{ArrowRight}", "second");
    });
  });

  describe("nested", () => {
    async function renderNested(
      outerDirection: string,
      innerDirection: string,
      innerFeatures: string,
    ) {
      render(html`
        <use-focusgroup features="inline" dir=${outerDirection}>
          <button type="button" id="before">before</button>
          <use-focusgroup features=${innerFeatures} dir=${innerDirection}>
            <button type="button" id="inner-first">first</button>
            <button type="button" id="inner-second">second</button>
            <button type="button" id="inner-third">third</button>
          </use-focusgroup>
          <button type="button" id="after">after</button>
        </use-focusgroup>
      `);
      await settle();
    }

    it("keeps Home and End in the group that has focus", async () => {
      await renderNested("ltr", "ltr", "block");

      byId("inner-second").focus();
      await press("{End}", "inner-third");
      await press("{End}", "inner-third");
      await press("{Home}", "inner-first");
      await press("{Home}", "inner-first");

      byId("before").focus();
      await press("{End}", "after");
      await press("{Home}", "before");
    });

    it("moves End into a nested group that is the last item", async () => {
      render(html`
        <use-focusgroup features="inline">
          <button type="button" id="first">first</button>
          <button type="button" id="second">second</button>
          <use-focusgroup features="block">
            <button type="button" id="inner-first">first</button>
            <button type="button" id="inner-second">second</button>
          </use-focusgroup>
        </use-focusgroup>
      `);
      await settle();

      byId("first").focus();
      await press("{End}", "inner-first");
      await press("{ArrowLeft}", "second");
    });

    it("follows the outer direction when focus lands directly in the nested group", async () => {
      await renderNested("rtl", "rtl", "block");

      byId("inner-second").focus();
      await press("{ArrowLeft}", "after");

      byId("inner-second").focus();
      await press("{ArrowRight}", "before");
    });

    it("moves each group in its own direction", async () => {
      await renderNested("rtl", "ltr", "inline");

      byId("before").focus();
      await press("{ArrowLeft}", "inner-first");
      await press("{ArrowRight}", "inner-second");
      await press("{ArrowLeft}", "inner-first");
    });
  });

  describe("with a menu", () => {
    async function renderToolbar() {
      render(html`
        <use-focusgroup features="inline">
          <button type="button" id="before">before</button>
          <button type="button" id="font" popovertarget="font-menu">
            <use-caret>font</use-caret>
          </button>
          <use-menu id="font-menu" popover aria-label="font">
            <button type="button" role="menuitem">Arial</button>
            <button type="button" role="menuitem">Times New Roman</button>
            <button type="button" role="menuitem" popovertarget="size-menu">
              <use-caret>size</use-caret>
            </button>
            <use-menu id="size-menu" popover aria-label="size">
              <button type="button" role="menuitem">small</button>
              <button type="button" role="menuitem">large</button>
            </use-menu>
          </use-menu>
          <button type="button" id="bold">bold</button>
        </use-focusgroup>
      `);

      const font = document.getElementById("font") as HTMLButtonElement;
      const menu = document.getElementById("font-menu") as UseMenu;
      const submenu = document.getElementById("size-menu") as UseMenu;
      const items = Array.from(menu.querySelectorAll<HTMLElement>(':scope > [role="menuitem"]'));
      await menu.updateComplete;
      await settle();

      font.focus();
      await userEvent.keyboard("{ArrowDown}");
      await waitForOpenState(menu, true);

      return { font, menu, submenu, items };
    }

    it("ignores ArrowLeft and ArrowRight while focus is inside the open menu", async () => {
      const { menu, items } = await renderToolbar();

      await userEvent.keyboard("{ArrowRight}");
      await settle();
      expect(document.activeElement).toBe(items[0]);

      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{ArrowLeft}");
      await settle();
      expect(document.activeElement).toBe(items[1]);
      expect(menu.matches(":popover-open")).toBe(true);
    });

    it("leaves the menu items out of the roving set", async () => {
      const { items } = await renderToolbar();

      expect(items.map((item) => item.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    });

    it("resumes navigation from the trigger after Escape closes the menu", async () => {
      const { font, menu } = await renderToolbar();

      await userEvent.keyboard("{Escape}");
      await waitForOpenState(menu, false);
      await settle();
      expect(document.activeElement).toBe(font);

      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(document.getElementById("bold"));
    });

    it("still opens a submenu with ArrowRight", async () => {
      const { menu, submenu, items } = await renderToolbar();

      items[2].focus();
      await userEvent.keyboard("{ArrowRight}");
      await waitForOpenState(submenu, true);
      await settle();

      expect(menu.matches(":popover-open")).toBe(true);
      expect(document.activeElement).toBe(submenu.querySelector('[role="menuitem"]'));
    });
  });

  describe("with a dialog", () => {
    async function renderDialog(mode: "showModal" | "show") {
      render(html`
        <use-focusgroup features="inline">
          <button type="button" id="open">open</button>
          <dialog id="dialog">
            <button type="button" id="one">one</button>
            <button type="button" id="two">two</button>
          </dialog>
          <button type="button" id="after">after</button>
        </use-focusgroup>
      `);
      await settle();

      const open = document.getElementById("open") as HTMLButtonElement;
      const dialog = document.getElementById("dialog") as HTMLDialogElement;
      const one = document.getElementById("one") as HTMLButtonElement;
      const two = document.getElementById("two") as HTMLButtonElement;

      open.focus();
      dialog[mode]();
      await settle();

      return { open, dialog, one, two };
    }

    for (const mode of ["showModal", "show"] as const) {
      it(`leaves the dialog's controls out of the roving set when opened with ${mode}()`, async () => {
        const { dialog, one, two } = await renderDialog(mode);

        expect(one.hasAttribute("tabindex")).toBe(false);
        expect(two.hasAttribute("tabindex")).toBe(false);

        one.focus();
        await userEvent.keyboard("{Tab}");
        expect(document.activeElement).toBe(two);

        dialog.close();
      });

      it(`ignores ArrowLeft and ArrowRight inside a dialog opened with ${mode}()`, async () => {
        const { dialog, one, two } = await renderDialog(mode);

        two.focus();
        await userEvent.keyboard("{ArrowRight}");
        expect(document.activeElement).toBe(two);

        await userEvent.keyboard("{ArrowLeft}");
        expect(document.activeElement).toBe(two);
        expect(one.hasAttribute("tabindex")).toBe(false);

        dialog.close();
      });
    }

    it("lets Escape close a modal dialog natively", async () => {
      const { open, dialog, two } = await renderDialog("showModal");

      two.focus();
      await userEvent.keyboard("{Escape}");
      await settle();

      expect(dialog.open).toBe(false);
      expect(document.activeElement).toBe(open);
    });

    it("resumes navigation once the dialog closes", async () => {
      const { open, dialog } = await renderDialog("showModal");

      dialog.close();
      await settle();
      open.focus();
      await userEvent.keyboard("{ArrowRight}");

      expect(document.activeElement).toBe(document.getElementById("after"));
    });
  });

  describe("morphing", () => {
    const markup = `<use-focusgroup features="inline">
      <button type="button" id="morph-first">first</button>
      <button type="button" id="morph-second">second</button>
      <button type="button" id="morph-third">third</button>
    </use-focusgroup>`;

    async function renderMorphable() {
      const container = document.createElement("div");
      container.innerHTML = `<button type="button" id="morph-before">before</button>${markup}<button type="button" id="morph-after">after</button>`;
      document.body.append(container);
      await settle();

      const focusgroup = container.querySelector("use-focusgroup") as UseFocusgroup;
      const [before, first, second, third, after] = [
        "morph-before",
        "morph-first",
        "morph-second",
        "morph-third",
        "morph-after",
      ].map((id) => document.getElementById(id) as HTMLButtonElement);

      return { container, focusgroup, before, first, second, third, after };
    }

    it("keeps one tab stop when a morph strips the tabindex it wrote", async () => {
      const { container, focusgroup, before, first, after } = await renderMorphable();

      morph(focusgroup, markup);
      await settle();

      before.focus();
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(first);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(after);
      container.remove();
    });

    it("still moves with arrow keys and returns to the last item after a morph", async () => {
      const { container, focusgroup, before, first, second, third, after } =
        await renderMorphable();

      first.focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(second);

      removeAttributes([first, second, third], ["tabindex"]);
      await settle();

      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(third);
      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(after);
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      expect(document.activeElement).toBe(third);
      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      expect(document.activeElement).toBe(before);
      expect(focusgroup.focusedElement).toBe(third);
      container.remove();
    });
  });
});
