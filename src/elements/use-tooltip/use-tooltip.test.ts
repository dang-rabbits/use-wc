import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";

import "./use-tooltip";
import { UseTooltip } from "./use-tooltip";
import { idiomorphCallbacks } from "../../morph/morph";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, removeAttributes, replaceWithClone, settle } from "../../utils/morph-test-helpers";

const markup = `<div style="padding: 100px">
  <button id="before" type="button">Before</button>
  <button id="target" type="button">Archive</button>
  <use-tooltip target="target">Moves it out of your inbox</use-tooltip>
  <button id="after" type="button">After</button>
</div>`;

let container: HTMLElement;

async function mount(content = markup) {
  container.innerHTML = content;
  await Promise.all(
    Array.from(container.querySelectorAll("use-tooltip"), (tooltip) => tooltip.updateComplete),
  );
}

function element<T extends HTMLElement = HTMLButtonElement>(id: string) {
  return document.getElementById(id) as T;
}

function tooltip() {
  return container.querySelector("use-tooltip") as UseTooltip;
}

function isOpen(candidate: UseTooltip = tooltip()) {
  return candidate.matches(":popover-open");
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForOpen(candidate?: UseTooltip) {
  await vi.waitFor(() => expect(isOpen(candidate)).toBe(true));
}

async function waitForClosed(candidate?: UseTooltip) {
  await vi.waitFor(() => expect(isOpen(candidate)).toBe(false));
}

async function focusWithKeyboard() {
  element("before").focus();
  await userEvent.keyboard("{Tab}");
  expect(document.activeElement).toBe(element("target"));
}

function touchPoint(node: Element) {
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = frame ? frame.width / window.innerWidth : 1;
  const box = node.getBoundingClientRect();

  return {
    x: (frame?.left ?? 0) + (box.left + box.width / 2) * scale,
    y: (frame?.top ?? 0) + (box.top + box.height / 2) * scale,
  };
}

async function touch(type: "touchStart" | "touchEnd", node?: Element) {
  await cdp().send("Input.dispatchTouchEvent", {
    type,
    touchPoints: node ? [touchPoint(node)] : [],
  });
}

async function tap(node: Element) {
  await touch("touchStart", node);
  await touch("touchEnd");
}

beforeEach(async () => {
  container = document.createElement("div");
  document.body.append(container);
  await mount();
  await userEvent.hover(element("after"));
});

afterEach(() => {
  container.remove();
});

describe("use-tooltip", () => {
  it("can be created from script", () => {
    const created = document.createElement("use-tooltip");

    expect(created).toBeInstanceOf(UseTooltip);
    expect(created.getAttributeNames()).toEqual([]);
    expect(created.anchoralign).toBe("start center");
  });

  it("is hidden until it opens", () => {
    expect(getComputedStyle(tooltip()).display).toBe("none");
    expect(tooltip().getAttribute("popover")).toBe("hint");
  });

  describe("hover", () => {
    it("opens after a delay and closes when the pointer leaves", async () => {
      await userEvent.hover(element("target"));
      expect(isOpen()).toBe(false);

      await waitForOpen();
      await userEvent.hover(element("after"));
      await waitForClosed();
    });

    it("doesn't open when the pointer only passes over", async () => {
      await userEvent.hover(element("target"));
      await userEvent.hover(element("after"));
      await wait(350);

      expect(isOpen()).toBe(false);
    });

    it("opens right away when the pointer comes from a target whose tooltip is open", async () => {
      await mount(`${markup}<use-tooltip target="after">Second</use-tooltip>`);
      const [first, second] = container.querySelectorAll("use-tooltip");
      await userEvent.hover(element("before"));
      let openedDuringEntry = false;
      element("after").addEventListener("pointerover", () => (openedDuringEntry = isOpen(second)), {
        once: true,
      });
      await userEvent.hover(element("target"));
      await waitForOpen(first);
      await userEvent.hover(element("after"));

      expect(openedDuringEntry).toBe(true);
      expect(isOpen(first)).toBe(false);
      expect(isOpen(second)).toBe(true);

      await wait(300);
      expect(isOpen(second)).toBe(true);
    });

    it("still waits when the open tooltip was only opened by keyboard focus", async () => {
      await mount(`${markup}<use-tooltip target="after">Second</use-tooltip>`);
      const [first, second] = container.querySelectorAll("use-tooltip");
      await userEvent.hover(element("before"));
      await focusWithKeyboard();
      let openedDuringEntry = true;
      element("after").addEventListener("pointerover", () => (openedDuringEntry = isOpen(second)), {
        once: true,
      });
      await userEvent.hover(element("after"));

      expect(openedDuringEntry).toBe(false);
      await waitForOpen(second);
      expect(isOpen(first)).toBe(false);
    });

    it("waits again once the open tooltip has closed", async () => {
      await mount(`${markup}<use-tooltip target="after">Second</use-tooltip>`);
      const [first, second] = container.querySelectorAll("use-tooltip");
      await userEvent.hover(element("target"));
      await waitForOpen(first);
      await userEvent.hover(element("before"));
      await waitForClosed(first);
      await userEvent.hover(element("after"));

      expect(isOpen(second)).toBe(false);
      await waitForOpen(second);
    });

    it("stays open while the pointer is on the tooltip", async () => {
      await userEvent.hover(element("target"));
      await waitForOpen();
      await userEvent.hover(tooltip());
      await wait(300);
      expect(isOpen()).toBe(true);

      await userEvent.hover(element("after"));
      await waitForClosed();
    });

    it("stays open after the pointer leaves while the target has keyboard focus", async () => {
      await focusWithKeyboard();
      await userEvent.hover(element("target"));
      await userEvent.hover(element("after"));
      await wait(300);

      expect(isOpen()).toBe(true);
    });
  });

  describe("focus", () => {
    it("opens right away on keyboard focus and closes when focus leaves", async () => {
      await focusWithKeyboard();
      expect(isOpen()).toBe(true);

      await userEvent.keyboard("{Tab}");
      expect(isOpen()).toBe(false);
    });

    it("doesn't open when a click focuses the target", async () => {
      await userEvent.click(element("target"));
      await wait(350);

      expect(document.activeElement).toBe(element("target"));
      expect(isOpen()).toBe(false);
    });
  });

  describe("dismissing", () => {
    it("closes on Escape and stays closed until the user comes back", async () => {
      await userEvent.hover(element("target"));
      await waitForOpen();
      await userEvent.keyboard("{Escape}");
      expect(isOpen()).toBe(false);

      await wait(350);
      expect(isOpen()).toBe(false);

      await userEvent.hover(element("after"));
      await userEvent.hover(element("target"));
      await waitForOpen();
    });

    it("keeps a dialog around it open on the first Escape", async () => {
      await mount(`<dialog>${markup}</dialog>`);
      const dialog = container.querySelector("dialog") as HTMLDialogElement;
      dialog.showModal();
      await focusWithKeyboard();
      expect(isOpen()).toBe(true);

      await userEvent.keyboard("{Escape}");
      expect(isOpen()).toBe(false);
      expect(dialog.open).toBe(true);

      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => expect(dialog.open).toBe(false));
    });

    it("closes when the target is activated, which still gets its click", async () => {
      const handleClick = vi.fn();
      element("target").addEventListener("click", handleClick);
      await focusWithKeyboard();
      await userEvent.keyboard("{Enter}");

      expect(handleClick).toHaveBeenCalledOnce();
      expect(isOpen()).toBe(false);
    });

    it("leaves an open popover open", async () => {
      await mount(`<div id="panel" popover>${markup}</div>`);
      element("panel").showPopover();
      await userEvent.hover(element("target"));
      await waitForOpen();

      expect(element("panel").matches(":popover-open")).toBe(true);
    });

    it("closes the open tooltip when another opens", async () => {
      await mount(`${markup}<use-tooltip target="after">Second</use-tooltip>`);
      const [first, second] = container.querySelectorAll("use-tooltip");
      await focusWithKeyboard();
      expect(isOpen(first)).toBe(true);

      await userEvent.hover(element("before"));
      await userEvent.hover(element("after"));
      await waitForOpen(second);
      expect(isOpen(first)).toBe(false);
    });

    it("stops listening once removed", async () => {
      await focusWithKeyboard();
      const removed = tooltip();
      removed.remove();

      expect(isOpen(removed)).toBe(false);
      expect(element("target").hasAttribute("aria-describedby")).toBe(false);
      await userEvent.hover(element("target"));
      await wait(350);
      expect(isOpen(removed)).toBe(false);
    });
  });

  describe("touch", () => {
    it("opens on a long press without activating the target, and closes on a tap elsewhere", async () => {
      const handleClick = vi.fn();
      element("target").addEventListener("click", handleClick);

      await touch("touchStart", element("target"));
      await waitForOpen();
      await touch("touchEnd");
      await wait(200);

      expect(isOpen()).toBe(true);
      expect(handleClick).not.toHaveBeenCalled();

      await tap(element("after"));
      await waitForClosed();
    });

    it("leaves a short tap alone", async () => {
      const handleClick = vi.fn();
      element("target").addEventListener("click", handleClick);
      await tap(element("target"));
      await vi.waitFor(() => expect(handleClick).toHaveBeenCalledOnce());
      await wait(600);

      expect(isOpen()).toBe(false);
    });

    describe("moving during a press", () => {
      function dispatchTouch(type: string, clientX: number, clientY: number) {
        element("target").dispatchEvent(
          new PointerEvent(type, {
            pointerType: "touch",
            isPrimary: true,
            bubbles: true,
            clientX,
            clientY,
          }),
        );
      }

      it("still opens when the finger only wobbles", async () => {
        dispatchTouch("pointerdown", 100, 100);
        dispatchTouch("pointermove", 106, 106);

        await waitForOpen();
      });

      it("doesn't open once the finger has moved away, even if it comes back", async () => {
        dispatchTouch("pointerdown", 100, 100);
        dispatchTouch("pointermove", 100, 111);
        dispatchTouch("pointermove", 100, 100);
        await wait(600);

        expect(isOpen()).toBe(false);
      });
    });

    it("leaves a link's long press to the browser", async () => {
      await mount(`<a id="target" href="#archive">Archive</a>
        <use-tooltip target="target">Older mail</use-tooltip>`);
      element("target").dispatchEvent(
        new PointerEvent("pointerdown", { pointerType: "touch", isPrimary: true, bubbles: true }),
      );
      await wait(600);

      expect(isOpen()).toBe(false);
    });

    it("lets a keyboard click through after a long press", async () => {
      const handleClick = vi.fn();
      element("target").addEventListener("click", handleClick);
      element("target").dispatchEvent(
        new PointerEvent("pointerdown", { pointerType: "touch", isPrimary: true, bubbles: true }),
      );
      await waitForOpen();
      element("target").focus();
      await userEvent.keyboard("{Enter}");

      expect(handleClick).toHaveBeenCalledOnce();
    });
  });

  describe("accessibility", () => {
    it("is a tooltip that describes its target, after any existing description", async () => {
      await mount(`<span id="existing">Has attachments</span>
        <button id="target" type="button" aria-describedby="existing">Archive</button>
        <use-tooltip target="target">Moves it out of your inbox</use-tooltip>`);

      expect(element("target").ariaDescribedByElements).toEqual([element("existing"), tooltip()]);
      expect((await accessibilityInfo(element("target"))).name).toBe("Archive");

      element("target").focus();
      tooltip().showPopover();
      expect((await accessibilityInfo(tooltip())).role).toBe("tooltip");
    });

    it("gives its target a computed description, open or closed", async () => {
      expect(isOpen()).toBe(false);
      expect((await accessibilityInfo(element("target"))).description).toBe(
        "Moves it out of your inbox",
      );

      tooltip().showPopover();
      expect(isOpen()).toBe(true);
      expect((await accessibilityInfo(element("target"))).description).toBe(
        "Moves it out of your inbox",
      );
    });

    it("adds its text to the computed description its target already has", async () => {
      await mount(`<span id="existing">Has attachments</span>
        <button id="target" type="button" aria-describedby="existing">Archive</button>
        <use-tooltip target="target">Moves it out of your inbox</use-tooltip>`);

      expect((await accessibilityInfo(element("target"))).description).toBe(
        "Has attachments Moves it out of your inbox",
      );
    });

    it("names its target with the label option, even while closed", async () => {
      await mount(`<button id="target" type="button"><svg aria-hidden="true"></svg></button>
        <use-tooltip target="target" options="label">Archive</use-tooltip>`);

      expect(isOpen()).toBe(false);
      expect((await accessibilityInfo(element("target"))).name).toBe("Archive");
      expect(element("target").hasAttribute("aria-describedby")).toBe(false);
    });

    it("leaves the target alone with the noaria option", async () => {
      await mount(`<button id="target" type="button" aria-label="Archive"></button>
        <use-tooltip target="target" options="noaria">Archive</use-tooltip>`);

      expect(element("target").getAttributeNames()).toEqual(["id", "type", "aria-label"]);
    });

    it("moves its reference when options or target change", async () => {
      tooltip().options = "label";
      await tooltip().updateComplete;
      expect(element("target").ariaDescribedByElements ?? []).toEqual([]);
      expect(element("target").ariaLabelledByElements).toEqual([tooltip()]);

      tooltip().target = "after";
      await tooltip().updateComplete;
      expect(element("target").hasAttribute("aria-labelledby")).toBe(false);
      expect(element("after").ariaLabelledByElements).toEqual([tooltip()]);
    });
  });

  describe("position", () => {
    function boxes() {
      return {
        target: element("target").getBoundingClientRect(),
        tooltip: tooltip().getBoundingClientRect(),
      };
    }

    it("is centered above the target by default, on one line", async () => {
      await mount(markup.replace("100px", "100px 200px"));
      await focusWithKeyboard();
      const { target, tooltip: box } = boxes();

      expect(box.bottom).toBeLessThanOrEqual(target.top);
      expect(box.left + box.width / 2).toBeCloseTo(target.left + target.width / 2, 0);
      expect(box.width).toBeGreaterThan(target.width);
      expect(tooltip().matches(":state(anchored)")).toBe(true);
    });

    it("goes below the target with an end anchoralign", async () => {
      tooltip().setAttribute("anchoralign", "end center");
      await focusWithKeyboard();
      const { target, tooltip: box } = boxes();

      expect(box.top).toBeGreaterThanOrEqual(target.bottom);
    });

    it("lines up with the target's inline-start edge", async () => {
      tooltip().setAttribute("anchoralign", "start start");
      await focusWithKeyboard();
      const { target, tooltip: box } = boxes();

      expect(box.left).toBeCloseTo(target.left, 0);
    });

    it("flips below when there's no room above", async () => {
      await mount(markup.replace("padding: 100px", "position: fixed; inset: 0 auto auto 100px"));
      await focusWithKeyboard();
      const { target, tooltip: box } = boxes();

      expect(box.top).toBeGreaterThanOrEqual(target.bottom);
    });
  });

  it("works inside a shadow root", async () => {
    const host = document.createElement("div");
    container.replaceChildren(host);
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = markup;
    const shadowTooltip = root.querySelector("use-tooltip") as UseTooltip;
    await shadowTooltip.updateComplete;
    const target = root.getElementById("target") as HTMLButtonElement;

    await userEvent.hover(target);
    await waitForOpen(shadowTooltip);
    await userEvent.unhover(target);
    await waitForClosed(shadowTooltip);
  });

  describe("morphing", () => {
    it("keeps working through a morph with the use-wc/morph hook", async () => {
      const target = element("target");
      morph(container.firstElementChild as Element, markup, idiomorphCallbacks);
      await settle();

      expect(tooltip().getAttribute("popover")).toBe("hint");
      expect(target.ariaDescribedByElements).toEqual([tooltip()]);

      await focusWithKeyboard();
      expect(isOpen()).toBe(true);
    });

    it("recovers without a hook the next time the target is used", async () => {
      removeAttributes([element("target")], ["aria-describedby", "style"]);
      removeAttributes([tooltip()], ["popover", "style"]);
      expect(getComputedStyle(tooltip()).display).toBe("none");

      await focusWithKeyboard();

      expect(isOpen()).toBe(true);
      expect(element("target").ariaDescribedByElements).toEqual([tooltip()]);
    });

    it("hides if its popover attribute is removed while open, then opens again", async () => {
      await focusWithKeyboard();
      removeAttributes([tooltip()], ["popover"]);
      expect(getComputedStyle(tooltip()).display).toBe("none");

      await focusWithKeyboard();
      expect(isOpen()).toBe(true);
    });

    it("follows a target that was replaced", async () => {
      const replacement = replaceWithClone(
        element("target"),
        `<button id="target" type="button">Archive</button>`,
      );

      await focusWithKeyboard();

      expect(isOpen()).toBe(true);
      expect(replacement.ariaDescribedByElements).toEqual([tooltip()]);
    });
  });
});
