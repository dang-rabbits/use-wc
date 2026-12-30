import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import "./use-toaster";
import type { UseToast } from "./use-toast";
import type { UseToaster } from "./use-toaster";
import { idiomorphCallbacks } from "../../morph/morph";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, removeAttributes, replaceWithClone } from "../../utils/morph-test-helpers";
import { toast, type ToastOptions } from "../../utils/toast";

let container: HTMLElement;

async function advance(milliseconds: number) {
  await vi.advanceTimersByTimeAsync(milliseconds);
}

async function mount(markup: string) {
  container.innerHTML = markup;
  await advance(0);
}

async function show(message: string | Node, options?: ToastOptions) {
  const shown = toast(message, options);
  await shown.updateComplete;
  await advance(0);
  return shown;
}

function toaster(parent: ParentNode = document) {
  return parent.querySelector("use-toaster") as UseToaster;
}

function serverToast() {
  return container.querySelector("use-toast") as UseToast;
}

function isShown(candidate: Element) {
  return candidate.checkVisibility();
}

function shownTexts(parent: ParentNode = document) {
  return Array.from(parent.querySelectorAll("use-toast"))
    .filter(isShown)
    .map((candidate) => candidate.textContent?.replace(/\s+/g, " ").trim());
}

function closeButton(candidate: UseToast) {
  return candidate.shadowRoot?.querySelector("[part=close]") as HTMLButtonElement;
}

function announced(role: "status" | "alert" = "status", parent: Element = document.body) {
  return parent.querySelector(":scope > use-announce")?.shadowRoot?.querySelector(`[role=${role}]`)
    ?.textContent;
}

function openDialog(content = "<button>Save</button>") {
  const dialog = document.createElement("dialog");
  dialog.innerHTML = content;
  container.append(dialog);
  dialog.showModal();
  return dialog;
}

const flash = (text: string, attributes = "") =>
  `<use-toast ${attributes}><use-pattern class="alert"><p>${text}</p></use-pattern></use-toast>`;

describe("use-toaster", () => {
  beforeEach(async () => {
    await userEvent.unhover(document.body);
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    });
    container = document.createElement("div");
    document.body.prepend(container);
  });

  afterEach(async () => {
    document.querySelectorAll("use-toast").forEach((candidate) => candidate.close());
    await advance(6000);
    vi.useRealTimers();
    document.querySelectorAll("use-toaster, use-announce").forEach((element) => element.remove());
    container.remove();
  });

  describe("toast()", () => {
    it("shows a message in the top layer, in a toaster added to the body", async () => {
      const shown = await show("Invoice sent", { tone: "success" });

      expect(shown.parentElement).toBe(toaster(document.body));
      expect(toaster().matches(":popover-open")).toBe(true);
      expect(shown.querySelector("use-pattern")?.className).toBe("alert success");
      expect(isShown(shown)).toBe(true);
    });

    it("uses the page's own toaster", async () => {
      await mount("<use-toaster></use-toaster>");
      const shown = await show("Invoice sent");

      expect(shown.parentElement).toBe(toaster(container));
      expect(document.querySelectorAll("use-toaster")).toHaveLength(1);
    });

    it("treats a string as text and a node as content", async () => {
      const text = await show("<b>Sent</b>");
      const title = document.createElement("header");
      title.textContent = "Sent";
      const node = await show(title);
      const pattern = document.createElement("use-pattern");
      pattern.className = "alert compact";
      const own = await show(pattern, { tone: "info" });

      expect(text.querySelector("b")).toBeNull();
      expect(text.textContent).toBe("<b>Sent</b>");
      expect(node.querySelector("use-pattern.alert > header")).toBe(title);
      expect(own.firstElementChild).toBe(pattern);
      expect(pattern.className).toBe("alert compact info");
    });

    it("shows a template's content, such as a Turbo stream's", async () => {
      const template = document.createElement("template");
      template.innerHTML = " <p>Invoice sent</p> ";
      const shown = await show(template.content, { tone: "success" });

      expect(shown.querySelector("use-pattern.alert.success > p")?.textContent).toBe(
        "Invoice sent",
      );
    });

    it("runs an action, then closes and removes the toast", async () => {
      const onClick = vi.fn();
      const onClose = vi.fn();
      const shown = await show("Archived", { action: { label: "Undo", onClick } });
      shown.addEventListener("close", onClose);
      shown.querySelector("button")?.click();

      expect(onClick).toHaveBeenCalledOnce();
      expect(onClose).toHaveBeenCalledOnce();
      expect(shown.isConnected).toBe(false);
      expect(toaster().matches(":popover-open")).toBe(false);
    });
  });

  describe("timing", () => {
    it("closes after six seconds, or after its duration", async () => {
      const standard = await show("Standard");
      const quick = await show("Quick", { duration: 2000 });
      await advance(2000);

      expect(quick.closed).toBe(true);
      expect(standard.closed).toBe(false);

      await advance(4000);
      expect(standard.closed).toBe(true);
    });

    it("keeps toasts with controls, whatever their duration", async () => {
      const action = { label: "Undo", onClick: () => {} };
      const shown = await show("Archived", { action, duration: 1000 });
      await mount(
        `<use-toaster>${flash('See <a href="#x">it</a>', 'duration="1000"')}</use-toaster>`,
      );
      await advance(60_000);

      expect(shown.closed).toBe(false);
      expect(serverToast().closed).toBe(false);
    });

    it("keeps danger toasts unless they have a duration", async () => {
      const kept = await show("Failed", { tone: "danger" });
      const timed = await show("Failed quickly", { tone: "danger", duration: 1000 });
      await advance(60_000);

      expect(kept.closed).toBe(false);
      expect(timed.closed).toBe(true);
    });

    it("keeps toasts whose duration is none and ignores an invalid one", async () => {
      await mount(
        `<use-toaster>${flash("Kept", 'duration="none"')}${flash("Typo", 'duration="soon"')}</use-toaster>`,
      );
      await advance(7000);

      expect(shownTexts(container)).toEqual(["Kept"]);
    });

    it("pauses every toast while one is hovered, and leaves time to react after", async () => {
      const first = await show("First", { duration: 1000 });
      const second = await show("Second", { duration: 1000 });
      await advance(750);
      await userEvent.hover(first);
      await advance(10_000);
      expect([first.closed, second.closed]).toEqual([false, false]);

      await userEvent.unhover(first);
      await advance(750);
      expect(first.closed).toBe(false);
      await advance(250);
      expect([first.closed, second.closed]).toEqual([true, true]);
    });

    it("pauses while focus is inside", async () => {
      const shown = await show("Sent", { duration: 1000 });
      shown.focus();
      await advance(10_000);
      expect(shown.closed).toBe(false);

      (document.activeElement as HTMLElement).blur();
      await advance(1000);
      expect(shown.closed).toBe(true);
    });

    it("pauses while the page is hidden", async () => {
      const shown = await show("Sent", { duration: 1000 });
      const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      await advance(10_000);
      expect(shown.closed).toBe(false);

      hidden.mockRestore();
      await advance(1000);
      expect(shown.closed).toBe(true);
    });
  });

  describe("stacking", () => {
    it("shows the newest three and brings the others back with their time left", async () => {
      const first = await show("First", { duration: 2000 });
      await advance(1000);
      const others = [];
      for (const text of ["Second", "Third", "Fourth"]) {
        others.push(await show(text, { duration: "none" }));
      }

      expect(shownTexts()).toEqual(["Second", "Third", "Fourth"]);
      await advance(10_000);
      expect(first.closed).toBe(false);

      others[0].close();
      expect(shownTexts()).toEqual(["First", "Third", "Fourth"]);
      await advance(1000);
      expect(first.closed).toBe(true);
    });

    it("never hides the focused toast", async () => {
      await mount('<use-toaster max="2"></use-toaster>');
      const first = await show("First");
      first.focus();
      await show("Second");
      await show("Third");

      expect(shownTexts()).toEqual(["First", "Third"]);
      expect(first.matches(":focus-within")).toBe(true);
    });

    it("follows changes to max", async () => {
      await mount("<use-toaster></use-toaster>");
      await show("First");
      await show("Second");
      toaster().max = 1;
      await toaster().updateComplete;

      expect(shownTexts()).toEqual(["Second"]);
    });
  });

  it("places the stack at the chosen edges", async () => {
    await mount("<use-toaster></use-toaster>");
    await show("Sent");
    const { clientWidth, clientHeight } = document.documentElement;
    const box = () => toaster().getBoundingClientRect();

    expect(box().right).toBeCloseTo(clientWidth, 0);
    expect(box().bottom).toBeCloseTo(clientHeight, 0);

    toaster().placement = "start start";
    await toaster().updateComplete;
    expect([box().left, box().top]).toEqual([0, 0]);

    toaster().placement = "end center";
    await toaster().updateComplete;
    expect(box().left + box().width / 2).toBeCloseTo(clientWidth / 2, 0);
    expect(box().bottom).toBeCloseTo(clientHeight, 0);
  });

  describe("keyboard", () => {
    beforeEach(async () => {
      await mount('<button id="page">Page</button>');
      container.querySelector("button")?.focus();
    });

    const page = () => container.querySelector("#page");

    it("doesn't take focus when a toast appears", async () => {
      await show("Sent");
      expect(document.activeElement).toBe(page());
    });

    it("focuses the newest toast with F6, then its action with Tab", async () => {
      await show("First");
      const newest = await show("Second", { action: { label: "Undo", onClick: () => {} } });
      await userEvent.keyboard("{F6}");
      expect(document.activeElement).toBe(newest);

      await userEvent.keyboard("{Tab}");
      expect(document.activeElement).toBe(newest.querySelector("button"));
    });

    it("moves to the next toast on Escape, then back to where focus was", async () => {
      const first = await show("First");
      const second = await show("Second");
      await userEvent.keyboard("{F6}{Escape}");
      expect(second.closed).toBe(true);
      expect(document.activeElement).toBe(first);

      await userEvent.keyboard("{Escape}");
      expect(first.closed).toBe(true);
      expect(document.activeElement).toBe(page());
    });

    it("returns focus to the page when a toast is dismissed with the pointer", async () => {
      const first = await show("First");
      const second = await show("Second");
      await userEvent.click(closeButton(second));

      expect(second.closed).toBe(true);
      expect(first.closed).toBe(false);
      expect(document.activeElement).toBe(page());
    });

    it("leaves F6 to the browser without toasts, inside a toast and when turned off", async () => {
      const prevented: boolean[] = [];
      const record = (event: KeyboardEvent) => prevented.push(event.defaultPrevented);
      window.addEventListener("keydown", record);
      await mount('<button id="page">Page</button><use-toaster></use-toaster>');
      await userEvent.keyboard("{F6}");
      await show("Sent");
      await userEvent.keyboard("{F6}");
      await userEvent.keyboard("{F6}");
      (document.activeElement as HTMLElement).blur();
      toaster().hotkey = "";
      await userEvent.keyboard("{F6}");
      window.removeEventListener("keydown", record);

      expect(prevented).toEqual([false, true, false, false]);
    });
  });

  describe("accessibility", () => {
    it("is a named region with named toasts and close buttons", async () => {
      vi.useRealTimers();
      const shown = toast("Invoice sent");
      await shown.updateComplete;
      const base = shown.shadowRoot?.querySelector("[part=base]") as HTMLElement;

      expect(await accessibilityInfo(toaster())).toMatchObject({
        role: "region",
        name: "Notifications",
      });
      expect(await accessibilityInfo(base)).toMatchObject({ role: "group", name: "Invoice sent" });
      expect(await accessibilityInfo(closeButton(shown))).toMatchObject({ name: "Dismiss" });
      await new Promise((resolve) => setTimeout(resolve, 600));
      vi.useFakeTimers();
    });

    it("announces politely, and assertively for danger", async () => {
      await show("Invoice sent", { action: { label: "Undo", onClick: () => {} } });
      await show("Couldn't save", { tone: "danger" });
      await advance(500);

      expect(announced("status")).toBe("Invoice sent, Undo");
      expect(announced("alert")).toBe("Couldn't save");
    });

    it("announces toasts that arrive together as one message, and later ones alone", async () => {
      await show("First");
      await advance(300);
      await show("Second");
      await advance(500);
      expect(announced()).toBe("First, Second");

      await show("Third");
      await advance(500);
      expect(announced()).toBe("Third");
    });
  });

  describe("modal dialogs", () => {
    it("shows the toast inside the dialog, set up like the page's toaster", async () => {
      await mount('<use-toaster placement="start center" max="1"></use-toaster>');
      const dialog = openDialog();
      const shown = await show("Saved");

      expect(dialog.contains(shown)).toBe(true);
      expect(toaster(dialog).placement).toBe("start center");
      expect(toaster(dialog).max).toBe(1);

      await userEvent.click(closeButton(shown));
      expect(shown.closed).toBe(true);
      expect(dialog.open).toBe(true);
    });

    it("moves its toasts to the page with their time left, without announcing them again", async () => {
      const dialog = openDialog();
      const shown = await show("Saved", { duration: 3000 });
      await advance(2000);
      const announcement = vi.fn();
      const closed = new Promise((resolve) => dialog.addEventListener("close", resolve));
      dialog.close();
      await closed;
      await advance(0);
      const observer = new MutationObserver(announcement);
      const region = document.querySelector("body > use-announce")?.shadowRoot as ShadowRoot;
      observer.observe(region, { subtree: true, childList: true, characterData: true });

      expect(shown.parentElement?.parentElement).toBe(document.body);
      expect(isShown(shown)).toBe(true);
      await advance(750);
      expect(shown.closed).toBe(false);
      await advance(250);
      expect(shown.closed).toBe(true);
      expect(announcement).not.toHaveBeenCalled();
      observer.disconnect();
    });

    it("keeps its toasts when the dialog is removed", async () => {
      const dialog = openDialog();
      const shown = await show("Saved");
      dialog.remove();
      await advance(0);

      expect(shown.parentElement?.parentElement).toBe(document.body);
      expect(isShown(shown)).toBe(true);
    });

    it("pauses the page's toasts while a dialog covers them", async () => {
      const shown = await show("Sent", { duration: 1000 });
      const dialog = openDialog();
      await advance(10_000);
      expect(shown.closed).toBe(false);

      dialog.close();
      await advance(1000);
      expect(shown.closed).toBe(true);
    });

    it("closes the focused toast on Escape, not the dialog", async () => {
      const dialog = openDialog();
      const shown = await show("Saved");
      await userEvent.keyboard("{F6}{Escape}");

      expect(shown.closed).toBe(true);
      expect(dialog.open).toBe(true);
    });
  });

  describe("server-rendered toasts and morphs", () => {
    const page = (content = "") => `<div><use-toaster>${content}</use-toaster></div>`;
    const root = () => container.firstElementChild as HTMLElement;

    it("shows and announces a toast in the page's markup", async () => {
      await mount(page(flash("Invoice sent")));
      await advance(500);

      expect(shownTexts()).toEqual(["Invoice sent"]);
      expect(announced()).toBe("Invoice sent");
    });

    it("hides a closed toast without removing it, and keeps it closed through a morph", async () => {
      await mount(page(flash("Invoice sent")));
      const shown = serverToast();
      shown.close();
      morph(root(), page(flash("Invoice sent")));
      await advance(0);

      expect(serverToast()).toBe(shown);
      expect(shownTexts()).toEqual([]);
    });

    it("shows a closed toast again when a morph changes its text", async () => {
      await mount(page(flash("Invoice sent")));
      serverToast().close();
      await advance(6000);
      morph(root(), page(flash("Invoice archived")));
      await advance(500);

      expect(shownTexts()).toEqual(["Invoice archived"]);
      expect(announced()).toBe("Invoice archived");
      await advance(5500);
      expect(shownTexts()).toEqual([]);
    });

    it.each([
      ["with", idiomorphCallbacks],
      ["without", undefined],
    ])("keeps script-added toasts through a morph %s the hooks", async (_, callbacks) => {
      await mount(page());
      const shown = await show("Invoice sent", { duration: 3000 });
      await advance(1000);
      morph(root(), page(), callbacks);
      await advance(0);

      expect(isShown(shown)).toBe(true);
      expect(shown.parentElement).toBe(toaster(container));
      await advance(2000);
      expect(shown.closed).toBe(true);
    });

    it("keeps a script-added toast when its toaster is removed or replaced", async () => {
      await mount(page());
      const shown = await show("Invoice sent");
      const replacement = replaceWithClone(toaster(container), "<use-toaster></use-toaster>");
      await advance(0);
      expect(shown.parentElement).toBe(replacement);

      replacement.remove();
      await advance(0);
      expect(shown.parentElement).toBe(toaster(document.body));
      expect(isShown(shown)).toBe(true);
    });

    it("shows and announces a toast streamed into the toaster", async () => {
      await mount(page());
      const template = document.createElement("template");
      template.innerHTML = flash("Invoice sent");
      toaster().append(template.content);
      await advance(500);

      expect(shownTexts()).toEqual(["Invoice sent"]);
      expect(announced()).toBe("Invoice sent");
      await advance(5500);
      expect(shownTexts()).toEqual([]);
    });

    it.each([
      ["cloned", () => container.cloneNode(true) as HTMLElement],
      [
        "serialized",
        () => {
          const copy = document.createElement("div");
          copy.innerHTML = container.innerHTML;
          return copy;
        },
      ],
    ])("drops copies of script-added toasts from a %s page", async (_, copyPage) => {
      await mount(page());
      const action = { label: "Undo", onClick: () => {} };
      const closed = await show("Archived", { action });
      const open = await show("Restored", { action });
      await advance(500);
      const copy = copyPage();
      closed.close();
      container.replaceWith(copy);
      container = copy;
      await advance(0);

      expect(Array.from(document.querySelectorAll("use-toast"))).toEqual([open]);
      expect(open.parentElement).toBe(toaster(container));
      expect(isShown(open)).toBe(true);
    });

    it("opens again after its popover attribute is stripped", async () => {
      await mount(page(flash("Invoice sent")));
      removeAttributes([toaster()], ["popover"]);
      expect(toaster().matches(":popover-open")).toBe(false);

      await advance(250);
      expect(toaster().matches(":popover-open")).toBe(true);
      expect(shownTexts()).toEqual(["Invoice sent"]);
    });

    it("falls back to its defaults when attributes are stripped", async () => {
      await mount('<use-toaster placement="start start" max="1" hotkey="F8"></use-toaster>');
      removeAttributes([toaster()], ["placement", "max", "hotkey"]);
      await show("First");
      await show("Second");

      expect(toaster().placement).toBe("end end");
      expect(toaster().hotkey).toBe("F6");
      expect(shownTexts()).toEqual(["First", "Second"]);
    });
  });
});
