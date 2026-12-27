type Area = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Place = "device" | "tab" | "memory";
type Board = Record<string, any>;
function isBoard(value: any): value is Board {
  return !!value && Array.isArray(value.items) && Array.isArray(value.groups);
}

// Keep the existing per-account, per-workspace keys readable. Never overwrite
// a different draft observed since this tab loaded its own working copy.
export class DraftStorage {
  private key: string;
  private shared: Area;
  private tab: Area;
  private last = new Map<Area, string>();
  location: Place = "device";
  constructor(key: string, shared: Area, tab: Area) {
    this.key = key;
    this.shared = shared;
    this.tab = tab;
  }
  private get baseKey() {
    return this.key + ".base";
  }
  raw() {
    return this.tab.getItem(this.key) ?? this.shared.getItem(this.key);
  }
  load(): { board: Board; base: Board | null } | null {
    const tab = this.tab.getItem(this.key);
    const area = tab !== null ? this.tab : this.shared;
    const raw = tab ?? area.getItem(this.key);
    if (raw === null) return null;
    this.location = area === this.tab ? "tab" : "device";
    const board = JSON.parse(raw);
    if (!isBoard(board)) throw Error("Invalid draft");
    this.last.set(area, raw);
    // Losing the comparison base must never hide a readable draft. With a
    // null base, DraftReview requires both copies to be backed up separately.
    let base: Board | null = null;
    try {
      const stored = JSON.parse(area.getItem(this.baseKey) ?? "null");
      if (isBoard(stored)) base = stored;
    } catch {
      // A malformed or inaccessible base is not safe for reconciliation.
    }
    return { board, base };
  }
  private writeTo(area: Area, body: string, base: string | null) {
    const before = area.getItem(this.key);
    if (before !== null && before !== this.last.get(area)) return false;
    // Invalidate a different comparison base before replacing the draft.
    // If clearing it fails, leave the old pair intact and try tab storage.
    // If the new base cannot be written, the new draft has no trusted base.
    const changedBase = base !== area.getItem(this.baseKey);
    if (changedBase) area.removeItem(this.baseKey);
    area.setItem(this.key, body);
    this.last.set(area, body);
    if (changedBase && base !== null) area.setItem(this.baseKey, base);
    return true;
  }
  write(board: Board, base: Board | null): Place {
    const body = JSON.stringify(board);
    const previous = base === null ? null : JSON.stringify(base);
    for (const area of this.location === "device"
      ? [this.shared, this.tab]
      : [this.tab]) {
      try {
        if (this.writeTo(area, body, previous))
          return (this.location = area === this.shared ? "device" : "tab");
      } catch {
        // A quota or privacy setting can affect the two areas independently.
      }
    }
    return (this.location = "memory");
  }
  acknowledge(board: Board) {
    const sent = JSON.stringify(board);
    // Ignore stale responses for earlier queued writes.
    if (
      this.location !== "memory" &&
      this.last.get(this.location === "device" ? this.shared : this.tab) !==
        sent
    )
      return;
    for (const [area, raw] of this.last) {
      try {
        if (area.getItem(this.key) === raw) {
          area.removeItem(this.key);
          area.removeItem(this.baseKey);
        }
      } catch {
        // A remote save already completed. Do not retry a successful write.
      }
    }
    this.last.clear();
    this.location = "device";
  }
}
