import { loadState, readable } from '../game/state.js';

/**
 * Keeps progress safe in the browser's storage: a backup from the start of every session, and only one
 * open tab may write at a time (an old tab in the background would otherwise overwrite newer progress).
 */
export class Store {
  /** onTaken: another tab started playing. */
  constructor(key, onTaken = () => {}, storage = globalThis.localStorage) {
    Object.assign(this, { key, storage, onTaken });
    this.id = Math.random().toString(36).slice(2);
    this.closed = false;
    this.stale = false;
    this.restored = false;
    globalThis.addEventListener?.('storage', (e) => {
      if (e.key === key) this.stale = true;
      if (e.key === `${key}.tab` && e.newValue && e.newValue !== this.id) {
        const was = this.closed;
        this.stale = this.closed = true;
        if (!was) this.onTaken();
      }
    });
  }
  #get(k) {
    try {
      return this.storage.getItem(k);
    } catch {
      return null;
    }
  } // private window: play without saving
  #set(k, v) {
    try {
      this.storage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  }
  load() {
    const raw = this.#get(this.key),
      backup = this.#get(`${this.key}.backup`);
    if (readable(raw)) {
      this.#set(`${this.key}.backup`, raw);
      return loadState(raw);
    }
    if (raw) this.#set(`${this.key}.broken`, raw); // keep it, in case it can be repaired by hand
    if (readable(backup)) {
      this.restored = true;
      return loadState(backup);
    }
    return loadState(null);
  }
  /** Call when play begins: other tabs stop writing. */
  claim() {
    this.#set(`${this.key}.tab`, this.id);
  }
  save(state) {
    return !this.closed && this.#set(this.key, JSON.stringify(state));
  }
  /** Delete this game and never write again. */
  erase() {
    this.closed = true;
    Store.remove(this.key, this.storage);
  }
  static remove(key, storage = globalThis.localStorage) {
    for (const k of ['', '.backup', '.tab', '.broken'])
      try {
        storage.removeItem(key + k);
      } catch {
        /* private window */
      }
  }
}
