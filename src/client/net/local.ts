import { exercise } from "../../game/combat/exercise.js";
import { chooseSeed } from "../../game/core/campaign.js";
import { create, order, tick, upgradeSave } from "../../game/core/engine.js";
import { perspective } from "../../game/core/sight.js";
import type { Game, Order } from "../../game/core/world.js";

// A stand-in for the WebSocket server when the game is served as static files
// (GitHub Pages). It runs the same engine in the page for solo campaigns and
// keeps saves in this browser. Multiplayer still needs `npm run host`.
type Room = {
  code: string;
  key: string;
  seat: number;
  name: string;
  game: Game;
};
const PREFIX = "blackwake-local-",
  INDEX = "blackwake-local-index",
  KEEP = 6;
const hex = (bytes: number) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

export class LocalSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  private room?: Room;
  private timer = 0;
  private steps = 0;
  constructor() {
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    });
  }
  send(raw: string) {
    try {
      this.handle(JSON.parse(raw));
    } catch (e) {
      this.emit({ error: e instanceof Error ? e.message : "Invalid command." });
    }
  }
  close() {
    this.readyState = 3;
    clearInterval(this.timer);
    this.persist();
  }
  // Serialize now, deliver later: the client gets a snapshot, like the network.
  private emit(msg: object) {
    const data = JSON.stringify(msg);
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data }));
  }
  private handle(a: Record<string, unknown>) {
    if (a.type === "exercise") {
      this.room = {
        code: "Practice" + hex(3),
        key: "",
        seat: 0,
        name: "Captain",
        game: exercise(a, crypto.getRandomValues(new Uint32Array(1))[0]),
      };
      this.broadcast();
      return;
    }
    if (a.type === "solo") {
      const seat =
        Number.isInteger(a.seat) &&
        (a.seat as number) >= 0 &&
        (a.seat as number) < 4
          ? (a.seat as number)
          : 0;
      const name =
        String(a.name || "Captain")
          .trim()
          .replace(/[^a-zA-Z0-9 ._-]/g, "")
          .slice(0, 20) || "Captain";
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      this.room = {
        code: hex(3).toUpperCase(),
        key: hex(24),
        seat,
        name,
        game: create(chooseSeed(a.seed, seed), [seat], a.rules),
      };
      this.broadcast();
      return;
    }
    if (a.type === "resume") {
      let saved: Room | undefined;
      try {
        saved =
          JSON.parse(localStorage.getItem(PREFIX + a.code) || "null") ??
          undefined;
      } catch {}
      if (!saved || saved.key !== a.key)
        throw Error("That saved game is not in this browser.");
      upgradeSave(saved.game);
      this.room = saved;
      this.broadcast();
      return;
    }
    if (["host", "join", "start", "seat", "bot"].includes(String(a.type)))
      throw Error(
        "Multiplayer needs the game server. See the README to host a match.",
      );
    const r = this.room;
    if (!r) throw Error("Start a campaign first.");
    const live = r.game.duel?.live;
    order(r.game, r.seat, a as unknown as Order);
    if (live && live === r.game.duel?.live) return this.emit({ live });
    this.broadcast();
  }
  private broadcast() {
    const r = this.room!;
    this.persist();
    this.emit({
      code: r.code,
      host: r.seat,
      private: false,
      finishedSeed:
        r.game.winner !== undefined && !r.game.practice
          ? r.game.seed
          : undefined,
      seats: [0, 1, 2, 3].map((i) =>
        i === r.seat ? { name: r.name, online: true } : null,
      ),
      seat: r.seat,
      key: r.key,
      game: perspective(r.game, r.seat),
    });
    if (!this.timer) this.timer = window.setInterval(() => this.step(), 50);
  }
  // Match the server cadence, including immediate gunnery events.
  private step() {
    const g = this.room?.game;
    if (!g?.duel) return;
    this.steps++;
    const before = g.duel;
    const shots = before.live?.shots.length,
      impacts = before.live?.fx.length;
    tick(g, 0.05);
    if (before !== g.duel) this.broadcast();
    else if (
      g.duel.live &&
      (this.steps % 2 === 0 ||
        shots !== g.duel.live.shots.length ||
        impacts !== g.duel.live.fx.length)
    ) {
      if (this.steps % 100 === 0) this.persist();
      this.emit({ live: g.duel.live });
    }
  }
  private persist() {
    const r = this.room;
    if (!r || r.game.practice) return;
    try {
      const index: string[] = JSON.parse(localStorage.getItem(INDEX) || "[]");
      const next = [r.code, ...index.filter((c) => c !== r.code)];
      for (const old of next.slice(KEEP)) localStorage.removeItem(PREFIX + old);
      localStorage.setItem(INDEX, JSON.stringify(next.slice(0, KEEP)));
      localStorage.setItem(PREFIX + r.code, JSON.stringify(r));
    } catch {
      // Storage full or blocked: play continues, the save is simply skipped.
    }
  }
}
