type Area = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Place = "device" | "tab" | "memory";
type Board = Record<string, any>;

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
    if (!board || !Array.isArray(board.items) || !Array.isArray(board.groups))
      throw Error("Invalid draft");
    this.last.set(area, raw);
    const base = JSON.parse(area.getItem(this.baseKey) ?? "null");
    return { board, base };
  }
  private writeTo(area: Area, body: string, base: string | null) {
    const before = area.getItem(this.key);
    if (before !== null && before !== this.last.get(area)) return false;
    // A tab copy can outlive a failed replacement. Keep the draft intact if the
    // browser rejects it and never pair a new copy with an unrelated old base.
    area.setItem(this.key, body);
    this.last.set(area, body);
    if (base !== area.getItem(this.baseKey)) {
      area.removeItem(this.baseKey);
      if (base !== null) area.setItem(this.baseKey, base);
    }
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
