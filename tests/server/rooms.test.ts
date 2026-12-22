import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { server } from "../../src/server/main.js";
import { WebSocket } from "ws";
test("private rooms authenticate, sync, reject wrong orders and reconnect", async (t) => {
  const app = server(false);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  const sockets: WebSocket[] = [];
  t.after(() => {
    for (const s of sockets) s.terminate();
    app.close();
  });
  const connect = async () => {
    const s = new WebSocket(
      "ws://127.0.0.1:" + (app.address() as AddressInfo).port,
    );
    sockets.push(s);
    await once(s, "open");
    return s;
  };
  const a = await connect(),
    b = await connect();
  async function receive(s: WebSocket) {
    const [data] = await once(s, "message");
    return JSON.parse(data.toString());
  }
  async function send(s: WebSocket, type: string, payload = {}) {
    const msg = receive(s);
    s.send(JSON.stringify({ type, ...payload }));
    return msg;
  }
  const password = "test-lobby",
    host = await send(a, "host", { password }),
    code = host.code;
  assert.match(
    (await send(b, "join", { password: "bad", code })).error,
    /password/,
  );
  const update = receive(a);
  const guest = await send(b, "join", { password, code });
  assert.equal((await update).seats[1].online, true);
  assert.equal(guest.seat, 1);
  assert.ok(!JSON.stringify(guest).includes(host.key));
  const start = receive(b);
  const game = await send(a, "start");
  const otherView = (await start).game;
  assert.equal(otherView.seed, 0);
  assert.equal(otherView.charts, undefined);
  assert.equal(otherView.players[0].gold, 0);
  assert.ok(otherView.ships.every((v: { id: number }) => v.id !== 4));
  assert.ok(game.game.ships.some((v: { id: number }) => v.id === 4));
  assert.notDeepEqual(otherView.sight.clear, game.game.sight.clear);
  assert.ok(
    (await send(b, "sail", { id: 1, target: game.game.ships[0].p + 1 })).error,
  );
  const other = receive(b);
  const moved = await send(a, "sail", {
    id: 1,
    target: game.game.ships[0].p + 1,
  });
  const movedOther = (await other).game;
  assert.equal(
    movedOther.ships.find((v: { id: number }) => v.id === 1).p,
    moved.game.ships[0].p,
  );
  const offline = receive(a);
  b.close();
  await offline;
  const c = await connect(),
    resume = await send(c, "resume", { key: guest.key, code });
  assert.equal(resume.seat, 1);
  assert.deepEqual(resume.game, movedOther);
  const defense = receive(c);
  await send(a, "attack", { id: 1, target: 5 });
  assert.deepEqual((await defense).game.duel.ids, [1, 5]);
  const decision = receive(a);
  const live = await send(c, "manual");
  assert.ok(live.game.duel.live);
  assert.deepEqual((await decision).game.duel.live, live.game.duel.live);
  c.send(JSON.stringify({ type: "steer", units: [3], x: 640, y: 290 }));
  for (let j = 0; j < 5; j++) {
    const frame = await receive(a);
    if (frame.live?.units[3].course[0]?.x === 640) return;
  }
  assert.fail("The other captain did not receive the helm order.");
});
