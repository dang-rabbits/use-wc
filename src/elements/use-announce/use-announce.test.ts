import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { render } from "vitest-browser-lit";
import { html } from "lit";

import "./use-announce";
import type { UseAnnounce } from "./use-announce";
import { announce } from "../../utils/announce";
import { accessibilityInfo } from "../../utils/accessibility-test-helpers";
import { morph, replaceWithClone } from "../../utils/morph-test-helpers";

function region(announcer: UseAnnounce, role: "status" | "alert") {
  return announcer.shadowRoot?.querySelector(`[role="${role}"]`) as HTMLElement;
}

function regionText(announcer: UseAnnounce, role: "status" | "alert" = "status") {
  return region(announcer, role).textContent;
}

function announcerIn(container: Element) {
  return container.querySelector(":scope > use-announce") as UseAnnounce;
}

async function advance(milliseconds: number) {
  await vi.advanceTimersByTimeAsync(milliseconds);
}

async function renderAnnouncer(text = "") {
  const { container } = render(html`<div><use-announce>${text}</use-announce></div>`);
  const announcer = container.querySelector("use-announce") as UseAnnounce;
  await announcer.updateComplete;
  return announcer;
}

describe("use-announce", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll("body > use-announce, dialog").forEach((element) => element.remove());
  });

  it("renders an empty polite and an empty assertive live region from the start", async () => {
    const announcer = await renderAnnouncer();

    expect(regionText(announcer, "status")).toBe("");
    expect(regionText(announcer, "alert")).toBe("");
  });

  it("exposes the regions as live in the accessibility tree while hiding them visually", async () => {
    vi.useRealTimers();
    const announcer = await renderAnnouncer();
    const box = announcer.getBoundingClientRect();

    expect(await accessibilityInfo(region(announcer, "status"))).toMatchObject({
      role: "status",
      properties: { live: "polite" },
    });
    expect(await accessibilityInfo(region(announcer, "alert"))).toMatchObject({
      role: "alert",
      properties: { live: "assertive" },
    });
    expect([box.width, box.height]).toEqual([1, 1]);
  });

  it("announces the text it connects with", async () => {
    const announcer = await renderAnnouncer("  Draft\n saved ");

    expect(regionText(announcer)).toBe("");
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");
  });

  it("announces its text when it changes, even to the same text", async () => {
    const announcer = await renderAnnouncer();

    announcer.textContent = "Draft saved";
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");

    announcer.textContent = "Draft saved";
    await advance(0);
    expect(regionText(announcer)).toBe("");
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");
  });

  it("leaves its own text alone", async () => {
    const announcer = await renderAnnouncer("Draft saved");
    await advance(6000);

    expect(announcer.textContent).toBe("Draft saved");
    expect(announcer.getAttributeNames()).toEqual([]);
  });

  it("empties the region before repeating a message", async () => {
    const announcer = await renderAnnouncer();

    announcer.announce("Draft saved");
    await advance(500);
    announcer.announce("Draft saved");
    await advance(0);
    expect(regionText(announcer)).toBe("");
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");
  });

  it("announces only the last of several quick messages", async () => {
    const announcer = await renderAnnouncer();

    announcer.announce("3 results");
    await advance(300);
    announcer.announce("2 results");
    await advance(300);
    expect(regionText(announcer)).toBe("");
    await advance(200);
    expect(regionText(announcer)).toBe("2 results");
  });

  it("clears the region after a delay", async () => {
    const announcer = await renderAnnouncer();

    announcer.announce("Draft saved");
    await advance(500);
    await advance(4900);
    expect(regionText(announcer)).toBe("Draft saved");
    await advance(100);
    expect(regionText(announcer)).toBe("");
  });

  it("announces assertive messages sooner, without dropping a polite one", async () => {
    const announcer = await renderAnnouncer();

    announcer.announce("Draft saved");
    announcer.announce("Connection lost", { urgency: "assertive" });
    await advance(100);
    expect(regionText(announcer, "alert")).toBe("Connection lost");
    expect(regionText(announcer, "status")).toBe("");
    await advance(400);
    expect(regionText(announcer, "status")).toBe("Draft saved");
  });

  it("uses its urgency attribute, and polite once that's removed", async () => {
    const announcer = await renderAnnouncer();

    announcer.setAttribute("urgency", "assertive");
    announcer.textContent = "Connection lost";
    await advance(100);
    expect(regionText(announcer, "alert")).toBe("Connection lost");

    announcer.removeAttribute("urgency");
    announcer.textContent = "Connected";
    await advance(500);
    expect(regionText(announcer, "status")).toBe("Connected");
  });

  it("does nothing with an empty message", async () => {
    const announcer = await renderAnnouncer();

    announcer.announce("Draft saved");
    announcer.announce("  ");
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");
  });

  it("cancels only a message that's still waiting", async () => {
    const announcer = await renderAnnouncer();

    const cancelFirst = announcer.announce("3 results");
    const cancelSecond = announcer.announce("2 results");
    cancelFirst();
    await advance(500);
    expect(regionText(announcer)).toBe("2 results");

    cancelSecond();
    await advance(5000);
    expect(regionText(announcer)).toBe("");

    announcer.announce("1 result")();
    await advance(500);
    expect(regionText(announcer)).toBe("");
  });

  it("doesn't repeat its text when it's moved", async () => {
    const announcer = await renderAnnouncer("Draft saved");
    await advance(6000);

    announcer.parentElement?.append(announcer);
    await advance(500);
    expect(regionText(announcer)).toBe("");
  });

  it("announces text set by a morph or a replacement from the server", async () => {
    const announcer = await renderAnnouncer();

    morph(announcer, "<use-announce>Draft saved</use-announce>");
    await advance(500);
    expect(regionText(announcer)).toBe("Draft saved");

    const replacement = replaceWithClone(announcer, "<use-announce>Draft sent</use-announce>");
    await advance(500);
    expect(regionText(replacement)).toBe("Draft sent");
  });

  describe("announce()", () => {
    it("shares one element at the end of the body", async () => {
      announce("Draft saved");
      announce("Connection lost", { urgency: "assertive" });
      await advance(500);

      expect(document.querySelectorAll("body > use-announce")).toHaveLength(1);
      expect(regionText(announcerIn(document.body), "status")).toBe("Draft saved");
      expect(regionText(announcerIn(document.body), "alert")).toBe("Connection lost");
    });

    it("adds nothing for an empty message", () => {
      announce("");

      expect(announcerIn(document.body)).toBeNull();
    });

    it("cancels a waiting message", async () => {
      announce("Draft saved")();
      await advance(500);

      expect(regionText(announcerIn(document.body))).toBe("");
    });

    it("works again after a morph removes the element", async () => {
      announce("Draft saved");
      await advance(500);
      announcerIn(document.body).remove();

      announce("Draft sent");
      await advance(500);
      expect(regionText(announcerIn(document.body))).toBe("Draft sent");
    });

    it("announces inside the open modal dialog, where the page's region is inert", async () => {
      const dialog = document.createElement("dialog");
      dialog.innerHTML = "<button>Save</button>";
      document.body.append(dialog);
      dialog.showModal();

      announce("Draft saved");
      await advance(500);
      expect(regionText(announcerIn(dialog))).toBe("Draft saved");

      dialog.close();
      announce("Draft sent");
      await advance(500);
      expect(regionText(announcerIn(document.body))).toBe("Draft sent");
      expect(regionText(announcerIn(dialog))).toBe("Draft saved");
    });

    it("still announces when the dialog closes before the message is read", async () => {
      const dialog = document.createElement("dialog");
      document.body.append(dialog);
      dialog.showModal();

      announce("Draft saved");
      dialog.close();
      await advance(500);
      expect(regionText(announcerIn(document.body))).toBe("Draft saved");
    });

    it("finds the dialog around an element slotted into a component", async () => {
      const outerDialog = document.createElement("dialog");
      const host = document.createElement("div");
      host.innerHTML = "<button>Save</button>";
      const root = host.attachShadow({ mode: "open" });
      root.innerHTML = "<dialog><slot></slot></dialog>";
      const innerDialog = root.querySelector("dialog") as HTMLDialogElement;
      outerDialog.append(host);
      document.body.append(outerDialog);
      outerDialog.showModal();
      innerDialog.showModal();

      announce("Draft saved", { from: host.querySelector("button") });
      await advance(500);
      expect(regionText(announcerIn(innerDialog))).toBe("Draft saved");
      expect(announcerIn(outerDialog)).toBeNull();
    });
  });
});
