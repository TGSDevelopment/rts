import { perspective, fighting } from "./sight.js";
import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { WebSocketServer, WebSocket } from "ws";
import {chooseSeed} from "./campaign.js";
import { order, tick, create, upgradeSave } from "./engine.js";
import type { Game } from "./world.js";
import { pathToFileURL } from "node:url";

type Seat = { name: string; key: string };
type Room = {
  code: string;
  hash: string;
  host: number;
  seats: (Seat | null)[];
  game?: Game;
};
type Client = { room?: Room; seat: number; count: number; alive: boolean };
const files: Record<string, string> = {
  "/": "public/index.html",
  "/style.css": "public/style.css",
  ...Object.fromEntries(
    [
      "client.js",
      "world.js",
      "map.js",
      "ui.js",
      "harbor.js",
      "refit.js",
      "fleet.js",
      "strategy.js",
      "reports.js",
      "admiralty.js",
      "resources.js",
      "helm.js",
      "table.js",
      "colony.js",
      "charts.js",
      "local.js",
      "menu.js",
      "audio.js",
      "effects.js",
      "production.js",
      "campaign.js",
      "rivals.js",
      "research.js",
      "academy.js",
      "dispatch.js",
      "dispatches.js",
      "exercise.js",
      "exerciseMenu.js",
      "honors.js",
      "economy.js",
      "embassy.js",
      "diplomacy.js",
      "workshop.js",
      "roadmap.js",
      "engine.js",
      "automation.js",
      "captains.js",
      "weather.js",
      "salvo.js",
      "orders.js",
      "sight.js",
      "tactics.js",
    ].map((f) => ["/" + f, "dist/src/" + f]),
  ),
  ...Object.fromEntries(
    [
      "coasts",
      "overhead",
      "ocean",
      "ships",
      "captain",
      "desk",
      "etchings",
      "plates",
      "refits",
      "voyages",
      "buildings",
    ].map((f) => ["/" + f + ".png", "public/" + f + ".png"]),
  ),
  ...Object.fromEntries(
    ["passage", "watch", "broadside", "lanterns"].flatMap((scene) =>
      ["", "-portrait"].map((suffix) => {
        const path = "/paintings/" + scene + suffix + ".webp";
        return [path, "public" + path];
      }),
    ),
  ),
  ...Object.fromEntries(
    [
      "black-nag",
      "greensleeves",
      "drunken-sailor",
      "blow-the-man-down",
      "narrows",
    ].map((track) => [
      "/music/" + track + ".mp3",
      "public/music/" + track + ".mp3",
    ]),
  ),
  "/title.woff2":
    "node_modules/@fontsource/cinzel/files/cinzel-latin-700-normal.woff2",
  "/body.woff2":
    "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2",
};
const mime: Record<string, string> = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
  mp3: "audio/mpeg",
};
export function server(save = true) {
  if (save) mkdirSync("saves", { recursive: true });
  const http = createServer((req, res) => {
    const path = files[(req.url ?? "").split("?")[0]];
    if (typeof path !== "string" || !existsSync(path)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": mime[path.split(".").at(-1)!],
      "Cache-Control":
        path.endsWith("png") || path.endsWith("webp") || path.endsWith("mp3")
          ? "public, max-age=86400"
          : "no-cache",
    });
    res.end(readFileSync(path));
  });
  const ws = new WebSocketServer({ server: http, maxPayload: 4096 });
  const rooms = new Map<string, Room>(),
    clients = new Map<WebSocket, Client>();
  const send = (sock: WebSocket, msg: object) => {
    if (sock.readyState === 1 && sock.bufferedAmount < 512000)
      sock.send(JSON.stringify(msg));
  };
  const filename = (code: string) => "saves/" + code + ".json";
  function persist(r: Room) {
    if (!save) return;
    const file = filename(r.code);
    writeFileSync(file + ".tmp", JSON.stringify(r), { mode: 0o600 });
    renameSync(file + ".tmp", file);
  }
  function broadcast(r: Room, write = true) {
    const views = r.game
      ? r.seats.map((seat, i) => (seat ? perspective(r.game!, i) : undefined))
      : [];
    if (write) persist(r);
    const seats = r.seats.map((s, i) =>
      s
        ? {
            name: s.name,
            online: [...clients.values()].some(
              (c) => c.room === r && c.seat === i,
            ),
          }
        : null,
    );
    for (const [sock, c] of clients)
      if (c.room === r)
        send(sock, {
          code: r.code,
          host: r.host,
          private: !!r.hash,
          finishedSeed: !r.hash && r.game?.winner !== undefined && !r.game.practice ? r.game.seed : undefined,
          seats,
          seat: c.seat,
          key: r.seats[c.seat]?.key,
          game: views[c.seat],
        });
  }
  function lookup(code: string) {
    if (!/^[A-F0-9]{6}$/.test(code))
      throw Error("Enter the six-character match code.");
    if (!rooms.has(code) && save && existsSync(filename(code)))
      rooms.set(code, JSON.parse(readFileSync(filename(code), "utf8")));
    const r = rooms.get(code);
    if (!r) throw Error("No match with that code on this host.");
    if (r.game) upgradeSave(r.game);
    return r;
  }
  function attach(c: Client, r: Room, i: number) {
    const old = c.room;
    for (const [other, x] of clients)
      if (x.room === r && x.seat === i) {
        delete x.room;
        other.close(4001, "Seat resumed elsewhere");
      }
    c.room = r;
    c.seat = i;
    if (old && old !== r) broadcast(old, false);
    broadcast(r);
  }
  let admissions = 0;
  ws.on("connection", (sock) => {
    const c: Client = { seat: -1, count: 0, alive: true };
    clients.set(sock, c);
    sock.on("error", () => sock.terminate());
    sock.on("pong", () => (c.alive = true));
    sock.on("close", () => {
      clients.delete(sock);
      if (c.room) broadcast(c.room, false);
    });
    sock.on("message", (raw) => {
      try {
        if (++c.count > 45) return;
        const a = JSON.parse(raw.toString());
        if (["join", "host", "solo", "resume"].includes(a.type)) {
          if (++admissions > 25)
            throw Error("Please wait a moment and try again.");
          if (a.type === "resume") {
            const r = lookup(a.code),
              i = r.seats.findIndex((s) => s && s.key === a.key);
            if (i < 0) throw Error("Seat unavailable.");
            attach(c, r, i);
            return;
          }
          const name =
            String(a.name || "Captain")
              .trim()
              .replace(/[^a-zA-Z0-9 ._-]/g, "")
              .slice(0, 20) || "Captain";
          const seat = { name, key: randomBytes(24).toString("hex") };
          const password = String(a.password ?? "");
          if (a.type === "join") {
            const r = lookup(a.code);
            if (
              !r.hash ||
              !timingSafeEqual(
                scryptSync(password, r.code, 32),
                Buffer.from(r.hash, "hex"),
              )
            )
              throw Error("Incorrect match password.");
            if (r.game) throw Error("This match has already started.");
            const i = r.seats.findIndex((s) => !s);
            if (i < 0) throw Error("Match full.");
            r.seats[i] = seat;
            attach(c, r, i);
            return;
          }
          let code: string;
          do {
            code = randomBytes(3).toString("hex").toUpperCase();
          } while (rooms.has(code) || (save && existsSync(filename(code))));
          const i =
            Number.isInteger(a.seat) && a.seat >= 0 && a.seat < 4 ? a.seat : 0;
          const solo = a.type === "solo";
          if (!solo && (password.length < 6 || password.length > 100))
            throw Error("Choose a password of 6 to 100 characters.");
          const r: Room = {
            code,
            seats: [null, null, null, null],
            hash: solo ? "" : scryptSync(password, code, 32).toString("hex"),
            host: i,
          };
          r.seats[i] = seat;
          if (solo) r.game = create(chooseSeed(a.seed,randomBytes(4).readUInt32LE()),[i],a.rules);
          rooms.set(code, r);
          attach(c, r, i);
          return;
        }
        const r = c.room;
        if (!r) throw Error("Join a match first.");
        if (
          a.type === "bot" &&
          r.host === c.seat &&
          Number.isInteger(a.seat) &&
          r.seats[a.seat] &&
          ![...clients.values()].some((x) => x.room === r && x.seat === a.seat)
        ) {
          r.seats[a.seat] = null;
          if (r.game) {
            r.game.players[a.seat].human = false;
            if (
              r.game.players.every((p) => !p.human || p.done) &&
              !r.game.duel &&
              r.game.winner === undefined
            ) {
              r.game.players[c.seat].done = false;
              order(r.game, c.seat, { type: "end" });
            }
          }
        } else if (r.game) {
          const live = r.game.duel?.live;
          order(r.game, c.seat, a);
          if (live && live === r.game.duel?.live) return;
        } else if (
          a.type === "seat" &&
          Number.isInteger(a.seat) &&
          a.seat >= 0 &&
          a.seat < 4 &&
          !r.seats[a.seat]
        ) {
          r.seats[a.seat] = r.seats[c.seat];
          r.seats[c.seat] = null;
          if (c.seat === r.host) r.host = a.seat;
          c.seat = a.seat;
        } else if (a.type === "start" && r.host === c.seat) {
          r.game = create(
            randomBytes(4).readUInt32LE(),
            r.seats.flatMap((s, i) => (s ? [i] : [])),
          );
        } else throw Error("That seat is unavailable.");
        broadcast(r);
      } catch (e) {
        send(sock, {
          error: e instanceof Error ? e.message : "Invalid command.",
        });
      }
    });
  });
  let n = 0;
  const timer = setInterval(() => {
    n++;
    if (n % 20 === 0) {
      admissions = 0;
      for (const c of clients.values()) c.count = 0;
    }
    if (n % 400 === 0)
      for (const [s, c] of clients) {
        if (!c.alive) s.terminate();
        else {
          c.alive = false;
          s.ping();
        }
      }
    for (const r of rooms.values()) {
      const g = r.game;
      if (!g?.duel) continue;
      const before = g.duel;
      tick(g, 0.05);
      if (before !== g.duel) broadcast(r);
      else if (g.duel.live && n % 2 === 0) {
        if (n % 100 === 0) persist(r);
        for (const [sock, c] of clients)
          if (c.room === r && fighting(g, c.seat))
            send(sock, { live: g.duel.live });
      }
    }
  }, 50);
  http.on("close", () => clearInterval(timer));
  return http;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT || 3000);
  const lan = process.argv.includes("--lan");
  server().listen(
    port,
    process.env.HOST || (lan ? "0.0.0.0" : "127.0.0.1"),
    () => {
      console.log("Blackwake · http://localhost:" + port);
      if (lan)
        for (const items of Object.values(networkInterfaces()))
          for (const item of items ?? [])
            if (item.family === "IPv4" && !item.internal)
              console.log(
                "Network address · http://" + item.address + ":" + port,
              );
    },
  );
}
