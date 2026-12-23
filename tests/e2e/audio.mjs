import { chromium } from "playwright";
import { once } from "node:events";
import assert from "node:assert/strict";
import { create } from "../../dist/src/game/core/world.js";
import { server } from "../../dist/src/server/main.js";

const app = server(false);
app.listen(0, "127.0.0.1");
await once(app, "listening");
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.addInitScript(() => {
    window.sounds = [];
    window.sources = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const buffer = this.buffer;
      if (buffer) {
        const wave = buffer.getChannelData(0);
        let power = 0;
        for (let j = 0; j < wave.length; j += 16) power += wave[j] ** 2;
        window.sources.push(this);
        window.sounds.push({
          seconds: buffer.duration,
          rms: Math.sqrt((power * 16) / wave.length),
          loop: this.loop,
        });
      }
      return start.apply(this, args);
    };
  });
  const url = "http://127.0.0.1:" + app.address().port;
  await page.goto(url);
  const tap = (act) => page.tap('[data-menu="' + act + '"]');
  const level = (channel) =>
    page.locator('[data-volume="' + channel + '"]:visible');
  await page.waitForSelector('[data-menu="settings"]');
  assert.equal(await page.evaluate(() => window.sounds.length), 0);
  await tap("settings");
  const waitForSongs = (n) =>
    page.waitForFunction(
      (n) => window.sounds.filter((v) => v.seconds > 60).length >= n,
      n,
    );
  // A fresh session opens with water. Next track can break a rest immediately.
  await page.waitForFunction(() =>
    window.sounds.some((s) => s.loop && s.seconds > 39 && s.seconds < 40),
  );
  assert.equal(
    await page.locator("[data-current-song]").textContent(),
    "Between tracks",
  );
  assert.equal(await level("ambience").inputValue(), "55");
  await level("ambience").fill("41");
  await page.tap("[data-skip-song]");
  await waitForSongs(1);
  await page.evaluate(() =>
    window.sources.find((s) => s.buffer.duration > 60).stop(),
  );
  await page
    .locator("[data-current-song]")
    .filter({ hasText: "Between tracks" })
    .waitFor();
  await level("effects").fill("29");
  await page.waitForTimeout(600);
  assert.equal(
    await page.evaluate(
      () => window.sounds.filter((s) => s.seconds > 60).length,
    ),
    1,
  );
  for (let i = 2; i <= 4; i++) {
    await page.tap("[data-skip-song]");
    await waitForSongs(i);
  }
  await page.evaluate(async () =>
    (await import("/client/audio/audio.js")).battleMusic(true),
  );
  await waitForSongs(5);
  const songs = await page.evaluate(() =>
    window.sounds.filter((v) => v.seconds > 60),
  );
  assert.equal(new Set(songs.map((v) => v.seconds)).size, 5);
  assert.ok(songs.every((v) => v.rms > 0.04 && v.rms < 0.28));
  assert.ok(songs.at(-1).loop);
  assert.ok(await page.locator("[data-skip-song]").isDisabled());
  await page.evaluate(async () =>
    (await import("/client/audio/audio.js")).battleMusic(false),
  );
  await page
    .locator("[data-current-song]")
    .filter({ hasText: "Between tracks" })
    .waitFor();
  await level("music").fill("0");
  await level("effects").fill("23");
  await page.waitForFunction(() => window.sounds.some((s) => s.seconds === 2));
  await level("effects").fill("0");
  const muted = await page.evaluate(async () => {
    const { sound } = await import("/client/audio/effects.js");
    const n = window.sounds.length;
    sound("build");
    return n === window.sounds.length;
  });
  assert.ok(muted);
  await level("effects").fill("23");
  const fx = await page.evaluate(async () => {
    const { sound } = await import("/client/audio/effects.js");
    const n = window.sounds.length;
    for (const cue of [
      "sail",
      "cannon",
      "storm",
      "impact",
      "sink",
      "splash",
      "flare",
      "upgrade",
      "build",
      "victory",
      "loss",
    ])
      sound(cue, 3);
    return window.sounds.slice(n);
  });
  assert.equal(fx.length, 11);
  assert.ok(fx.every((v) => Number.isFinite(v.rms) && v.rms > 0.008));
  await page.reload();
  await tap("settings");
  assert.equal(await level("music").inputValue(), "0");
  assert.equal(await level("effects").inputValue(), "23");
  await tap("main");
  await tap("new");
  await tap("solo-0");
  await page.waitForSelector('[data-act="menu"]');
  const home = create(1, [0]).ports.find((o) => o.owner === 0);
  await page.evaluate(async (p) => {
    const map = await import("/client/render/map.js");
    map.focus(p);
    map.camera.zoom = 1.8;
  }, home.p);
  await page.waitForFunction(() =>
    window.sounds.some(
      (s) => s.loop && s.seconds > 34 && s.seconds < 35 && s.rms > 0.04,
    ),
  );
  await page.click('[data-act="menu"]');
  await page.click('[data-act="sound"]');
  assert.equal(await level("effects").inputValue(), "23");
  assert.equal(
    await page.evaluate(() => window.sounds.some((v) => v.seconds > 60)),
    false,
  );
  assert.equal(await level("ambience").inputValue(), "41");
  await level("ambience").fill("0");
  await level("music").fill("28");
  await waitForSongs(1);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("blackwake-music")),
    "28",
  );
  assert.equal(
    await page.evaluate(() => localStorage.getItem("blackwake-ambience")),
    "0",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Audio playback, decoded levels, battle theme, mute and settings persistence passed.",
  );
} finally {
  await browser.close();
  app.close();
}
