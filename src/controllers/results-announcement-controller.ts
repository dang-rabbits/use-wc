import type { ReactiveController, ReactiveControllerHost } from "lit";
import { announce } from "../utils/announce";

/**
 * Announces how many options a search left, such as "12 results" or "No results", since a list
 * changing under a search box isn't announced on its own (WCAG 4.1.3, Status Messages).
 *
 * The host calls `start()` when the user searches or filters, `resultsChanged()` whenever its
 * options change, and `stop()` when the search is over, such as after a pick or when the list
 * closes. Changes outside a search are never announced, and `stop()` cancels a count that hasn't
 * been read yet. An empty message from `getMessage` announces nothing.
 */
export class ResultsAnnouncementController implements ReactiveController {
  #host: ReactiveControllerHost & HTMLElement;
  #getMessage: () => string;
  #searching = false;
  #cancel: (() => void) | null = null;

  constructor(host: ReactiveControllerHost & HTMLElement, getMessage: () => string) {
    this.#host = host;
    this.#getMessage = getMessage;
    host.addController(this);
  }

  hostDisconnected() {
    this.stop();
  }

  start() {
    this.#searching = true;
  }

  stop() {
    this.#searching = false;
    this.#cancel?.();
    this.#cancel = null;
  }

  resultsChanged() {
    if (this.#searching) {
      this.#cancel = announce(this.#getMessage(), { from: this.#host });
    }
  }
}
