// Collaboration requests sent from this browser. A static site has no server, so the
// first version keeps them in this browser and opens an email draft to the creator.
// Storage can fail (private mode, blocked storage): the page still works without it.

/**
 * Keeps the requests sent from this browser.
 */
export class RequestStore {
  static KEY = "creator-desk.requests.v1";

  constructor(storage = RequestStore.defaultStorage()) {
    this.storage = storage;
    this.items = this.load();
  }

  static defaultStorage() {
    try {
      return typeof localStorage === "undefined" ? null : localStorage;
    } catch (error) {
      return null;
    }
  }

  load() {
    try {
      const text = this.storage ? this.storage.getItem(RequestStore.KEY) : null;
      return text ? JSON.parse(text) : [];
    } catch (error) {
      return [];
    }
  }

  save() {
    try {
      if (this.storage) {
        this.storage.setItem(RequestStore.KEY, JSON.stringify(this.items));
      }
    } catch (error) {
      // Keep working in memory.
    }
  }

  pendingWeeks() {
    return this.items.map((item) => item.weekStart);
  }

  add(request) {
    const id = `CD-${Date.now().toString(36).toUpperCase()}`;
    const item = { id, sentAt: new Date().toISOString(), ...request };
    this.items.push(item);
    this.save();
    return item;
  }
}
