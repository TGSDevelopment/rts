import { chromium } from "playwright";
import assert from "node:assert/strict";
import { once } from "node:events";
import { server } from "../../dist/src/server/main.js";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined,
});
const app = server(false);
app.listen(0, "127.0.0.1");
await once(app, "listening");
const url = "http://127.0.0.1:" + app.address().port;
const errors = [];
async function player(width, height, options = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    ...options,
  });
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => errors.push(e));
  await page.goto(url);
  // A tab's first visit always opens the title screen.
  await page.click('[data-menu="new"]');
  await page.click('[data-menu="solo-0"]');
  await page.waitForSelector('[data-act="multi"]');
  assert.ok(await page.locator("#menu").isHidden());
  return page;
}
function click(page, act) {
  return page.click('[data-act="' + act + '"]');
}
try {
  const drill = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  drill.setDefaultTimeout(7000);
  drill.on("pageerror", (e) => errors.push(e));
  await drill.goto(url);
  await drill.tap('[data-menu="simulator"]');
  const preview = drill.locator(".matchup > div").first();
  assert.match(await preview.innerText(), /52 power/);
  await drill.selectOption('[name="hull00"]', "line");
  const power = async () =>
    Number((await preview.innerText()).match(/(\d+) power/)[1]);
  const baseline = await power();
  assert.ok(baseline > 52);
  await drill.selectOption('[name="officer0"]', "nelson");
  assert.equal(await power(), baseline + 5);
  await drill.getByText(/faster reload/).waitFor();
  await drill.tap('[data-reading="hull00"] .historyMark');
  await drill.getByRole("dialog", { name: "Ship of the line" }).waitFor();
  await drill.keyboard.press("Escape");
  await drill.tap('[data-reading="officer0"] .historyMark');
  await drill.getByRole("dialog", { name: "Horatio Nelson" }).waitFor();
  await drill.getByRole("button", { name: "Close history" }).tap();
  assert.equal(await power(), baseline + 5);
  await drill.tap('form[data-submit="exercise"] button[type="submit"]');
  await click(drill, "fast");
  await drill.locator(".debrief").waitFor();
  await click(drill, "dismissReport");
  await click(drill, "repeatDrill");
  await click(drill, "manual");
  await drill.locator(".battleBar").waitFor();
  await drill.locator("#unit1.delegated").waitFor();
  await drill.tap('[data-act="unit-1"]');
  await drill.locator("#guard.chosen").waitFor();
  await drill.tap("#engage");
  await drill.locator("#engage.chosen").waitFor();
  await drill.tap("#flagship");
  await drill
    .locator("#unit1 em")
    .filter({ hasText: /Manual/ })
    .waitFor();
  await drill.locator("#unit0.delegated").waitFor();
  await drill.tap('[data-act="unit-0"]');
  await drill.keyboard.press("e");
  await drill.locator("#engage.chosen").waitFor();
  await drill.keyboard.press("g");
  await drill.locator("#guard.chosen").waitFor();
  await drill.keyboard.press("f");
  await drill.locator("#unit1.chosen").waitFor();
  await click(drill, "mainMenu");
  await drill.locator('[data-menu="simulator"]').waitFor();
  assert.deepEqual(
    await drill.evaluate(() => [
      localStorage.getItem("blackwake-saves"),
      localStorage.getItem("blackwake-local-index"),
      sessionStorage.getItem("seat"),
    ]),
    [null, null, null],
  );
  assert.equal(
    await drill.evaluate(() => localStorage.getItem("blackwake-honors")),
    null,
  );
  await drill.close();

  // Exercise the Pages transport with a completed local campaign, including seed zero.
  const history = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  history.setDefaultTimeout(7000);
  history.on("pageerror", (e) => errors.push(e));
  await history.route(url, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace("<html ", "<html data-offline "),
    });
  });
  await history.goto(url);
  const choose = (name) => history.tap('[data-menu="' + name + '"]');
  await choose("new");
  const browse = history.getByRole("button", {
    name: "Browse ships · Sunfall Raiders",
  });
  await browse.tap();
  const catalogue = history.locator("dialog.logbook");
  await catalogue.getByRole("button", { name: /Previous/ }).tap();
  assert.equal(await catalogue.locator("h2").textContent(), "Ship of the line");
  assert.equal(await catalogue.locator("select").inputValue(), "2");
  await catalogue.getByRole("button", { name: /Next/ }).tap();
  assert.equal(await catalogue.locator("h2").textContent(), "Scout sloop");
  await history.keyboard.press("Escape");
  await history.tap(".campaignOptions summary");
  await history.fill('[name="seed"]', "0");
  await history.selectOption('[name="pace"]', "epic");
  await history.selectOption('[name="difficulty"]', "hard");
  await choose("solo-2");
  await history.waitForSelector('[data-act="multi"]');
  await history.evaluate(() => {
    const key = "blackwake-local-" + JSON.parse(sessionStorage.seat).code;
    const saved = JSON.parse(localStorage.getItem(key));
    const ship = saved.game.ships.find((s) => s.owner === 2).members[0];
    ship.name = "The Endurance";
    ship.xp = 90;
    saved.game.winner = 2;
    saved.game.turn = 31;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await history.reload();
  await history.locator(".recordStats").waitFor();
  await history
    .locator(".veteran")
    .filter({ hasText: "The Endurance" })
    .waitFor();
  await history.reload();
  await click(history, "mainMenu");
  await choose("honors");
  await history.getByText(/Fastest win on turn 31/).waitFor();
  assert.equal(await history.locator(".honor").count(), 1);
  assert.match(
    await history.locator(".honor .veteran").innerText(),
    /The Endurance.*90 XP/,
  );
  await choose("replay-0");
  assert.equal(await history.inputValue('[name="seed"]'), "0");
  assert.equal(await history.inputValue('[name="pace"]'), "epic");
  assert.equal(await history.inputValue('[name="difficulty"]'), "hard");
  await choose("solo-1");
  await history.waitForSelector('[data-act="multi"]');
  assert.deepEqual(
    await history.evaluate(() => {
      const game = JSON.parse(
        localStorage.getItem(
          "blackwake-local-" + JSON.parse(sessionStorage.seat).code,
        ),
      ).game;
      return [game.seed, game.turn, game.players[1].human, game.rules.pace];
    }),
    [0, 1, true, "epic"],
  );
  await click(history, "menu");
  await click(history, "new");
  await click(history, "configure");
  await history.locator(".campaignOptions[open]").waitFor();
  assert.equal(await history.inputValue('[name="difficulty"]'), "hard");
  await history.close();
  const gallery = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  gallery.setDefaultTimeout(7000);
  gallery.on("pageerror", (e) => errors.push(e));
  await gallery.goto(url);
  for (const portrait of [true, false]) {
    const suffix = portrait ? "-portrait.webp" : ".webp";
    if (!portrait) await gallery.setViewportSize({ width: 844, height: 390 });
    await gallery.waitForFunction((suffix) => {
      const loading = document.querySelector("#loading");
      return getComputedStyle(loading).backgroundImage.includes(
        "lanterns" + suffix,
      );
    }, suffix);
    for (const [i, scene] of ["passage", "watch", "broadside"].entries()) {
      if (i) await gallery.tap(`[data-menu="scene-${i}"]`);
      await gallery.waitForFunction((file) => {
        const img = document.querySelector("#menu .scene.shown:last-child img");
        return img?.naturalWidth && img.currentSrc.endsWith(file);
      }, scene + suffix);
    }
    await gallery.tap('[data-menu="scene-0"]');
  }
  await gallery.tap('[data-menu="new"]');
  await gallery.tap(".campaignOptions summary");
  await gallery.selectOption('[name="goal"]', "trade");
  await gallery.selectOption('[name="economy"]', "advanced");
  await gallery.selectOption('[name="pace"]', "fast");
  await gallery.fill('[name="seed"]', "12345");
  await gallery
    .locator(".ruleSummary")
    .filter({ hasText: "Deliver 1,000 stores" })
    .waitFor();
  await gallery.tap('[data-menu="solo-0"]');
  await click(gallery, "menu");
  await gallery.getByText(/Production Fast/).waitFor();
  await gallery.tap('article [data-act="factions"]');
  await gallery
    .getByRole("heading", { name: "Deliver 1,000 stores" })
    .waitFor();
  assert.equal(await gallery.locator(".standingRow progress").count(), 4);
  assert.equal(await gallery.locator("#hud").evaluate((h) => h.inert), true);
  await click(gallery, "close");
  await click(gallery, "ports");
  await click(gallery, "admiralty");
  await gallery.tap(".treasury summary");
  assert.equal(await gallery.locator(".budgetLines > span").count(), 5);
  await click(gallery, "iron");
  await gallery.getByText(/46 iron/).waitFor();
  await gallery.tap(".ordersForm summary");
  await gallery.fill("#auto-reserve", "72");
  await gallery.selectOption("#auto-kind", "scout");
  await gallery.tap(".courses summary");
  assert.ok(await gallery.locator('[data-act$="-elite"]').isDisabled());
  await gallery.tap('[data-act$="-pressed"]');
  await gallery.getByText("20 pressed sailors", { exact: true }).waitFor();
  assert.equal(await gallery.locator("details[open][data-section]").count(), 3);
  assert.equal(await gallery.inputValue("#auto-reserve"), "72");
  assert.equal(await gallery.inputValue("#auto-kind"), "scout");
  await click(gallery, "close");
  await click(gallery, "menu");
  await click(gallery, "diplomacy");
  await click(gallery, "commercial-1");
  await gallery.getByText("Peace through turn 6").waitFor();
  await gallery.locator(".ratified").getByText("6 turns remaining").waitFor();
  await click(gallery, "close");
  await gallery.setViewportSize({ width: 320, height: 640 });
  await click(gallery, "ports");
  await gallery.tap('article [data-act^="port-"]');
  await click(gallery, "tab-ledger");
  await gallery.tap("article details summary");
  assert.ok(
    await gallery
      .locator("article.port")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await gallery.close();

  // The roadmap opens from the title screen and flags changes since the last visit.
  const { entries } = await import("../../dist/src/client/menu/roadmap.js");
  const chartroom = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  chartroom.setDefaultTimeout(7000);
  chartroom.on("pageerror", (e) => errors.push(e));
  await chartroom.goto(url);
  // The title banner, painted tools and material atlas also ship in static builds.
  await chartroom.evaluate(async () => {
    for (const asset of ["pennant", "instruments", "cabin"]) {
      const image = new Image();
      image.src = "images/" + asset + ".webp";
      await image.decode();
    }
  });
  assert.match(
    await chartroom
      .locator("#menu .helm")
      .evaluate((el) => getComputedStyle(el, "::before").backgroundImage),
    /pennant\.webp/,
  );
  await chartroom.click('[data-menu="roadmap"]');
  const rows = chartroom.locator("#menu .newsRow");
  const title = () => chartroom.textContent("#menu .storyArt h3");
  const plans = entries.filter((e) => e.status === "buried");
  const releases = entries.filter((e) => e.status === "unearthed");
  assert.equal(await rows.count(), entries.length);
  assert.equal(await chartroom.locator("#menu .newsRow .fresh").count(), 0);
  assert.equal(await title(), releases.at(-1).title);
  await chartroom.click('[data-filter="buried"]');
  assert.equal(await rows.count(), plans.length);
  await rows.first().click();
  assert.equal(await title(), plans[0].title);
  await chartroom.click('[data-step="1"]');
  assert.equal(await title(), plans[1].title);
  assert.ok(await chartroom.locator('[data-step="1"]').isDisabled());
  const search = chartroom.getByRole("searchbox");
  await search.fill("Guns off the Narrows");
  await chartroom.locator(".newsEmpty").waitFor();
  await chartroom.click('[data-filter="unearthed"]');
  assert.equal(await rows.count(), 1);
  assert.equal(await title(), "Songs of the sea");
  await search.fill("zzzzzzzzzz");
  await chartroom.click("[data-reset]");
  assert.equal(await rows.count(), entries.length);
  await chartroom.setViewportSize({ width: 390, height: 844 });
  await chartroom.click("[data-browse]");
  await search.fill("storms");
  await chartroom.click('[data-update="storms"]');
  assert.equal(await title(), "Storms");
  assert.equal(await search.isVisible(), false);
  await chartroom.click("[data-browse]");
  assert.equal(await search.inputValue(), "storms");
  await search.clear();
  await chartroom.click('[data-update="maiden-voyage"]');
  assert.equal(await title(), entries[0].title);
  assert.ok(
    await chartroom
      .locator(".newsReader")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await chartroom.setViewportSize({ width: 844, height: 390 });
  await chartroom.locator(".newsReader li").last().scrollIntoViewIfNeeded();
  await chartroom.setViewportSize({ width: 1280, height: 800 });
  await chartroom.keyboard.press("Escape");
  await chartroom.locator("#menu .atlas").waitFor({ state: "hidden" });
  // Forget the newest entry, as if the last visit came before it.
  await chartroom.evaluate(() => {
    const key = "blackwake-roadmap-seen";
    const seen = localStorage.getItem(key).split(" ");
    localStorage.setItem(key, seen.slice(0, -1).join(" "));
  });
  await chartroom.reload();
  await chartroom.getByText("1 update since your last visit").waitFor();
  await chartroom.click('[data-menu="roadmap"]');
  assert.equal(await chartroom.locator("#menu .newsRow .fresh").count(), 1);
  assert.equal(
    await chartroom.textContent("#menu .storyArt h3"),
    entries.at(-1).title,
  );
  await chartroom.close();

  const phone = await player(390, 844, {
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  const chart = phone.locator("#chart");
  async function tapTile(cell) {
    assert.deepEqual(await chart.boundingBox(), {
      x: 0,
      y: 0,
      ...phone.viewportSize(),
    });
    const { x, y } = await phone.evaluate(
      async (p) => (await import("/client/render/map.js")).screen(p),
      cell,
    );
    await phone.touchscreen.tap(x, y);
  }
  // Pinch out then back in: zooms about the fingers, and neither the pinch
  // nor the finger left behind taps or drags the map.
  const camera = () =>
    phone.evaluate(async () => ({
      ...(await import("/client/render/map.js")).camera,
    }));
  const touch = await phone.context().newCDPSession(phone);
  async function pinch(from, to) {
    const send = (type, gaps) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: gaps.map((d, n) => ({
          x: 195 + (n ? d : -d),
          y: 420,
          id: n,
        })),
      });
    await send("touchStart", [from / 2]);
    await send("touchStart", [from / 2, from / 2]);
    for (let t = 1; t <= 6; t++) {
      const d = (from + ((to - from) * t) / 6) / 2;
      await send("touchMove", [d, d]);
    }
    await send("touchEnd", [to / 2]);
    await send("touchMove", [to / 2 + 60]);
    await send("touchEnd", []);
  }
  assert.ok(await phone.locator("#mini").isHidden());
  await phone.tap('[data-act="foldMap"]');
  await phone.locator("#mini").waitFor();
  await phone.tap('[data-act="sea"]');
  await phone.tap('[data-act="supplyLayer"]');
  await phone.tap(".supplyKey");
  await phone.tap('[data-act="outputLayer"]');
  assert.match(await phone.innerText(".layerLegend"), /Net stores/);
  await phone.tap('[data-act="powerLayer"]');
  assert.match(await phone.innerText(".layerLegend"), /battery/);
  await phone.tap('[data-act="clearLayer"]');
  await phone.tap('[data-act="chart"]');
  await phone.tap('[data-act="foldMap"]');
  assert.ok(await phone.locator("#mini").isHidden());
  const start = await camera();
  await pinch(80, 160);
  assert.ok(Math.abs((await camera()).zoom / start.zoom - 2) < 0.01);
  await pinch(160, 80);
  const end = await camera();
  for (const k of ["x", "y", "zoom"])
    assert.ok(Math.abs(end[k] - start[k]) < 1e-6, k);
  assert.equal(await phone.locator("article").count(), 0);
  await touch.detach();
  await tapTile(1295);
  await phone.locator(".ship").getByText("Windrunner").waitFor();
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.waitForFunction(() => {
    const canvas = document.querySelector("#chart");
    return canvas.width > canvas.height;
  });
  await tapTile(1053);
  await phone.locator("article").getByText("Blackwater Cove").first().waitFor();
  await phone.close();

  const refit = await player(1280, 720);
  const log = await refit.locator("#hud .tool[data-act=log]").boundingBox();
  const mapTools = await refit.locator("#hud .maptools").boundingBox();
  assert.ok(log.x + log.width <= mapTools.x, "Chart controls cover the log");
  const mini = refit.locator("#mini");
  await mini.waitFor();
  const bounds = await mini.boundingBox();
  const card = await refit.locator(".ship").boundingBox();
  assert.ok(
    card.x + card.width <= bounds.x && bounds.y + bounds.height <= mapTools.y,
  );
  assert.ok((await refit.locator("#hud header").boundingBox()).height <= 64);
  // Stress the same rail with late-game totals until the next HUD render.
  const endRight = await refit.evaluate(() => {
    document.querySelector(".turn span").textContent = "Turn 124";
    for (const v of document.querySelectorAll(".resource .amount"))
      v.firstChild.data = "28,000";
    for (const gain of document.querySelectorAll(".resource em"))
      gain.textContent = "+480";
    return document.querySelector(".turn button").getBoundingClientRect().right;
  });
  assert.ok(endRight <= refit.viewportSize().width);
  const mode = (key) => refit.locator(`#controls [aria-keyshortcuts="${key}"]`);
  const active = async (key) =>
    (await mode(key).getAttribute("aria-pressed")) === "true";
  const mapCamera = () =>
    refit.evaluate(async () => ({
      ...(await import("/client/render/map.js")).camera,
    }));
  const initial = await mapCamera();
  await mini.click({ position: { x: 102, y: 50 } });
  assert.notEqual((await mapCamera()).x, initial.x);
  await click(refit, "home");
  assert.deepEqual(await mapCamera(), initial);
  await refit.keyboard.press("F2");
  assert.ok((await active("F2")) && !(await active("F1")));
  await refit.keyboard.down("F3");
  await refit.keyboard.down("F3");
  await refit.keyboard.up("F3");
  assert.ok((await active("F3")) && (await active("F4")));
  await refit.keyboard.press("F4");
  await refit.keyboard.press("F1");
  assert.ok(
    (await active("F1")) && (await active("F3")) && !(await active("F4")),
  );
  assert.deepEqual(await mapCamera(), initial);
  await click(refit, "foldMap");
  assert.ok((await mini.isHidden()) && (await mode("F3").isVisible()));
  await mode("F4").click();
  await refit.keyboard.press("F3");
  assert.ok((await active("F4")) && !(await active("F3")));
  await click(refit, "foldMap");
  await refit.keyboard.press("F5");
  assert.ok(await active("F5"));
  await refit.locator(".layerLegend [data-act=diplomacy]").click();
  await refit
    .locator("article")
    .getByText("Diplomacy", { exact: true })
    .first()
    .waitFor();
  await click(refit, "close");
  await refit.keyboard.press("F6");
  assert.ok((await active("F6")) && !(await active("F5")));
  await refit.keyboard.press("F7");
  assert.ok((await active("F7")) && !(await active("F6")));
  await refit.keyboard.press("F8");
  assert.ok(
    (await active("F8")) && (await active("F4")) && !(await active("F7")),
  );
  assert.deepEqual(await mapCamera(), initial);
  await click(refit, "nextStorm");
  assert.notDeepEqual(await mapCamera(), initial);
  await refit.keyboard.press("F8");
  assert.ok(await refit.locator(".layerLegend").isHidden());
  await click(refit, "home");
  const panelAction = (key) =>
    refit
      .locator(
        (key.startsWith("page-") ? "article .tabs " : "article ") +
          '[data-act="' +
          key +
          '"]',
      )
      .click();
  await click(refit, "manage");
  await refit.locator(".shipTitle").getByText("Rank 1").waitFor();
  await refit.keyboard.press("F2");
  assert.ok(await active("F1"), "Modal dialogs must not switch map view");
  await panelAction("page-tech");
  assert.equal(await refit.locator(".techNode").count(), 20);
  assert.equal(await refit.locator(".purchase button").isDisabled(), true);
  await panelAction("member-2");
  assert.equal(await refit.locator(".techNode").count(), 10);
  await panelAction("tech-topsails");
  await refit.getByText(/Permanently closes Extra gun deck/).waitFor();
  await click(refit, "close");
  await click(refit, "fleet");
  await click(refit, "find-4");
  await click(refit, "page-tech");
  await panelAction("refit-carriages");
  await refit.locator('[data-act="tech-carriages"].installed').waitFor();
  await refit.locator(".shipTitle").getByText("Rank 2").waitFor();
  await refit
    .locator("#toast")
    .getByText(/installed · Rank 2/)
    .waitFor();
  await panelAction("tech-optics");
  assert.match(await refit.locator(".purchase button").innerText(), /10 XP/);
  await panelAction("page-analytics");
  await refit.locator(".snapshot").waitFor();
  await click(refit, "close");
  await click(refit, "menu");
  await click(refit, "diplomacy");
  await click(refit, "commercial-1");
  await refit.getByText("Peace through turn 6").waitFor();
  await click(refit, "close");
  await click(refit, "automation");
  await click(refit, "exercise");
  await refit.getByText("Stop training").waitFor();
  await click(refit, "close");
  let announced = false;
  for (let turn = 2; turn <= 6; turn++) {
    await click(refit, "end");
    await refit.waitForFunction(
      (n) => {
        const decision = document.querySelector(
          '[data-act="fast"]:enabled,[data-act="dismissReport"]',
        );
        if (decision) {
          decision.click();
          return false;
        }
        return document
          .querySelector(".turn")
          ?.textContent.includes("Turn " + n);
      },
      turn,
      { timeout: 8000 },
    );
    const notice = refit.locator(".surveyNotice");
    if (!announced && (await notice.isVisible())) {
      announced = true;
      const destination = notice.locator('[data-act^="locate-"]');
      const target = await destination.getAttribute("data-act");
      assert.match(await destination.innerText(), /First outpost earns/);
      await destination.click();
      await click(refit, "ledger");
      const report = refit.locator('#ledger [data-act="' + target + '"]');
      assert.match(await report.innerText(), /through turn/i);
      await report.click();
      const point = await refit.evaluate(
        async (p) => (await import("/client/render/map.js")).screen(p),
        Number(target.split("-")[1]),
      );
      await refit.mouse.click(point.x, point.y);
      await refit
        .locator("article")
        .getByText(/First outpost earns/)
        .waitFor();
      await click(refit, "close");
    }
  }
  assert.ok(announced);
  await click(refit, "fleet");
  await click(refit, "find-4");
  await click(refit, "page-tech");
  await panelAction("tech-optics");
  await panelAction("refit-optics");
  await refit.locator('[data-act="tech-shot"].closed').waitFor();
  await panelAction("tech-shot");
  assert.equal(await refit.locator(".purchase button").isDisabled(), true);
  await panelAction("page-overview");
  assert.match(await refit.locator(".specs").innerText(), /305 units/);
  await panelAction("plan-deck");
  await refit.locator(".diagram").getByText("Cannons").waitFor();
  await panelAction("page-analytics");
  await refit
    .locator(".serviceLog")
    .getByText(/5 turns training/)
    .waitFor();
  await refit.reload();
  await click(refit, "fleet");
  await click(refit, "find-4");
  await refit.locator(".ship").getByText("Rank 3").waitFor();
  await refit.setViewportSize({ width: 390, height: 844 });
  await click(refit, "page-tech");
  await refit.locator(".branchPicker").getByText("Logistics").click();
  assert.equal(
    await refit
      .locator("article")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  await refit.close();

  const admiral = await player(390, 844, { hasTouch: true, isMobile: true });
  await click(admiral, "manage");
  await click(admiral, "page-command");
  await admiral.locator("#renameFleet").fill("The Western Squadron");
  await click(admiral, "renameFleet");
  await admiral
    .locator(".fleetHead h1")
    .filter({ hasText: "The Western Squadron" })
    .waitFor();
  await admiral.locator("#renameShip").fill("HMS Vanguard");
  await admiral.locator("#renameShip").press("Enter");
  await admiral
    .locator(".shipTitle h2")
    .filter({ hasText: "HMS Vanguard" })
    .waitFor();
  await admiral.tap('.officers [data-history="cook"]');
  const book = admiral.getByRole("dialog", { name: "James Cook" });
  await book.getByText(/Tupaia, a Polynesian navigator/).waitFor();
  assert.ok(
    await book.evaluate(
      (el) =>
        el.querySelector("h2").getBoundingClientRect().top >=
        el.querySelector("header").getBoundingClientRect().bottom,
    ),
  );
  assert.ok(await book.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await admiral.keyboard.press("Escape");
  assert.equal(await admiral.locator(".officers .posted").count(), 0);
  await click(admiral, "captain-nelson");
  await admiral.locator(".officers .posted").waitFor();
  assert.ok(
    await admiral
      .locator("article")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await click(admiral, "navies");
  await click(admiral, "postCaptain-2");
  await click(admiral, "captain-cook");
  await admiral.locator(".officers .posted").waitFor();
  await click(admiral, "navies");
  await click(admiral, "editNavy");
  await admiral.fill("#navyName", "Channel Guard");
  await click(admiral, "navyMember-2");
  await click(admiral, "navyFlag-vane");
  assert.match(
    await admiral.locator('[data-act="navyMember-1"]').innerText(),
    /84 power/i,
  );
  assert.ok(
    await admiral
      .locator("article")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  // Preview heavy guns, then preserve the flagship's reach for the opening attack.
  await click(admiral, "navyFlag-march");
  assert.match(
    await admiral.locator('[data-act="navyMember-1"]').innerText(),
    /63 power/i,
  );
  await click(admiral, "saveNavy");
  await admiral
    .locator(".flagCard")
    .filter({ hasText: "Channel Guard" })
    .waitFor();
  await admiral.reload();
  await admiral
    .locator(".ship h2")
    .filter({ hasText: "The Western Squadron" })
    .waitFor();
  await click(admiral, "manage");
  await admiral
    .locator(".flagLine")
    .filter({ hasText: "Silas March" })
    .waitFor();
  await click(admiral, "editNavy-1");
  await click(admiral, "navyFlag-reed");
  await click(admiral, "saveNavy");
  await admiral.locator(".flagCard").filter({ hasText: "Mara Reed" }).waitFor();
  await click(admiral, "editNavy-1");
  await admiral.locator(".flagBook summary").click();
  await click(admiral, "disbandNavy-1");
  await admiral.locator(".flagCard").waitFor({ state: "detached" });
  await click(admiral, "close");
  await click(admiral, "page-analytics");
  await admiral
    .locator(".weatherStats tr")
    .filter({ hasText: "HMS Vanguard" })
    .filter({ hasText: "Horatio Nelson" })
    .waitFor();
  await click(admiral, "close");
  await click(admiral, "ledger");
  await admiral.locator('#ledger [data-act^="weather-"]').first().tap();
  await admiral.locator("#ledger").waitFor({ state: "hidden" });
  await click(admiral, "fleet");
  await click(admiral, "find-3");
  await click(admiral, "automation");
  await admiral.locator("#threshold").fill("55");
  await click(admiral, "resupply");
  await admiral.locator('[data-act="recall"]').waitFor();
  await click(admiral, "close");
  await click(admiral, "fleet");
  await click(admiral, "find-1");
  await click(admiral, "automation");
  await click(admiral, "explore");
  await admiral.locator('[data-act="explore"].chosen').waitFor();
  assert.equal(
    await admiral
      .getByRole("switch", { name: "Automatic exploration" })
      .getAttribute("aria-checked"),
    "true",
  );
  await click(admiral, "close");
  const enemy = await admiral.evaluate(async () => {
    const map = await import("/client/render/map.js");
    map.focus(1139);
    return map.screen(1139);
  });
  await admiral.touchscreen.tap(enemy.x, enemy.y);
  await click(admiral, "attackNow-5");
  await click(admiral, "salvo");
  await click(admiral, "rotate");
  await admiral.locator(".salvoGrid button:enabled").first().tap();
  await click(admiral, "ready");
  await click(admiral, "light");
  await click(admiral, "flare-19");
  await admiral.locator(".hostile sup").waitFor();
  await admiral.reload();
  await admiral.locator(".hostile sup").waitFor();
  await click(admiral, "fire-19");
  await click(admiral, "homeGrid");
  await admiral.locator(".friendly .hull").first().waitFor();
  assert.ok(
    await admiral
      .locator(".salvo")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await admiral.close();

  const retreat = await player(1280, 800);
  const enemyPosition = await retreat.evaluate(async () =>
    (await import("/client/render/map.js")).screen(1139),
  );
  await retreat.mouse.click(enemyPosition.x, enemyPosition.y);
  await click(retreat, "attackNow-5");
  await click(retreat, "retreat");
  await retreat
    .locator(".debrief")
    .getByText(/Withdrawal/)
    .waitFor();
  assert.equal(
    await retreat
      .locator(".returnShip")
      .filter({ hasText: "Retreated" })
      .count(),
    3,
  );
  await click(retreat, "dismissReport");
  await click(retreat, "fleet");
  await retreat.getByText("Returning for repairs").waitFor();
  await retreat.close();

  const captain = await player(1280, 800);
  await click(captain, "fleet");
  await click(captain, "find-4");
  await click(captain, "manage");
  await click(captain, "page-campaigns");
  assert.equal(await captain.locator(".contract").count(), 4);
  await click(captain, "charter-trade");
  await captain.locator(".contract.current").waitFor();
  await click(captain, "close");
  await click(captain, "ports");
  await captain.locator('[data-act^="port-"]').first().click();
  await click(captain, "tab-defense");
  assert.equal(await captain.locator(".rung").count(), 9);
  await captain.locator('[data-act$="-guns"]').click();
  await captain.locator(".rung.installed").waitFor();
  await click(captain, "close");
  await click(captain, "fleet");
  await click(captain, "find-1");
  const rival = await captain.evaluate(async () =>
    (await import("/client/render/map.js")).screen(1139),
  );
  await captain.mouse.click(rival.x, rival.y);
  await click(captain, "attackNow-5");
  await click(captain, "fast");
  await captain.locator(".quickOdds").waitFor();
  assert.equal(await captain.locator(".returnShip").count(), 6);
  await click(captain, "dismissReport");
  await click(captain, "log");
  await captain.locator(".archive").first().click();
  await captain.locator(".debrief").waitFor();
  await captain.keyboard.press("Escape");
  await captain.locator(".archive").waitFor();
  await captain.close();

  const a = await player(1440, 900);
  const commands = [];
  a.on("websocket", (socket) =>
    socket.on("framesent", (frame) =>
      commands.push(JSON.parse(String(frame.payload))),
    ),
  );
  await a.reload();
  await a.waitForSelector(".ship");
  // Reloading the same tab resumes its seat instead of the title screen.
  assert.ok(await a.locator("#menu").isHidden());
  async function tile(cell) {
    const p = await a.evaluate(
      async (q) => (await import("/client/render/map.js")).screen(q),
      cell,
    );
    await a.mouse.click(p.x, p.y);
  }
  await a.locator("body.onPaper").waitFor({ state: "attached" });
  await a.keyboard.press("l");
  await a.locator("#ledger").getByText("Golden Gull").waitFor();
  await a.keyboard.press("o");
  await a.locator('#ledger [data-act="find-1"]').click();
  await a.keyboard.press("l");
  await a.keyboard.press("m");
  await a.waitForSelector("body:not(.onPaper)", { state: "attached" });
  await a.keyboard.press("m");
  await a.waitForSelector("body.onPaper", { state: "attached" });
  await tile(1295);
  await tile(1297);
  await a.getByText("Establish outpost").waitFor();
  await a.waitForFunction(
    async () => !(await import("/client/render/map.js")).underway(2),
  );
  await tile(1298);
  await click(a, "claim-1298");
  await click(a, "ports");
  await click(a, "port-1298");
  await click(a, "upgrade-1298");
  await click(a, "edit-2");
  await click(a, "commission-scout");
  await a.locator(".job").getByText("Scout sloop", { exact: true }).waitFor();
  await a.getByText("1 / 5 ships", { exact: false }).waitFor();
  await a.locator('[data-act^="cancelJob-"]').first().click();
  await a.locator(".job").waitFor({ state: "hidden" });
  await click(a, "close");
  await click(a, "ports");
  await click(a, "port-1298");
  await click(a, "tab-improve");
  await a.locator(".portRoles summary").click();
  await click(a, "specialize-1298-arsenal");
  await a.getByText(/Island specialization · Naval arsenal/).waitFor();
  await click(a, "improve-1298-cottages");
  await a.locator(".work .pips b.on").first().waitFor();
  await a.locator('[data-act="tab-improve"]').press("ArrowRight");
  await a.locator('[data-act="tab-shipyard"][aria-selected="true"]').waitFor();
  await click(a, "design-line");
  await a.click('.plateFoot [data-history="line"]');
  const note = a.getByRole("dialog", { name: "Ship of the line" });
  const flag = note.locator("select");
  assert.equal(await flag.inputValue(), "0");
  await flag.selectOption("3");
  await note.getByText(/busy strait/).waitFor();
  await a.keyboard.press("Escape");
  assert.equal(
    await a.locator('[data-act="design-line"]').getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await a.isDisabled('[data-act="stage"]'), true);
  await click(a, "design-frigate");
  await click(a, "plan-deck");
  await a.locator(".diagram").getByText("Cannons").waitFor();
  await click(a, "plan-side");
  await a.locator(".diagram").getByText("Sails").waitFor();
  await click(a, "stage");
  await click(a, "design-scout");
  await click(a, "stage");
  await click(a, "unstage-1");
  await click(a, "stage");
  assert.equal(await a.locator(".slots button").count(), 2);
  assert.match(await a.locator(".projected").innerText(), /51 power/);
  assert.equal(await a.locator('.launch [aria-label="Gold"]').count(), 1);
  await click(a, "build-1298-frigate");
  await a.locator(".slots button").first().waitFor({ state: "hidden" });
  assert.deepEqual(commands.filter((c) => c.type === "build").at(-1).escorts, [
    "scout",
  ]);
  await click(a, "tab-ledger");
  await a.locator(".chart").first().waitFor();
  await click(a, "close");
  await a.keyboard.press("p");
  assert.equal(await a.locator(".yardRow").count(), 2);
  await click(a, "research");
  await click(a, "study-engineering");
  await a.locator(".academy progress").waitFor();
  assert.equal(await a.isDisabled('[data-act="doctrine-line"]'), true);
  await click(a, "admiralty");
  await click(a, "sortYards-output");
  await click(a, "inspectYard-1298");
  await a
    .locator(".admiralty .job")
    .getByText("Frigate + Scout sloop")
    .waitFor();
  await a.locator(".ordersForm summary").click();
  await a.locator("#auto-reserve").fill("45");
  await click(a, "appoint-1298");
  await a.getByText(/Maintain 45 spare crew/).waitFor();
  await click(a, "dismissGov-1298");
  await a.getByText(/Production automation off/).waitFor();
  await click(a, "recruit-1298");
  await a.locator(".admiralty .job").getByText("20 sailors").waitFor();
  await click(a, "supplyMap");
  await a.locator(".supplyKey").click();
  await a.keyboard.press("p");
  await click(a, "close");
  await click(a, "fleet");
  await click(a, "find-4");
  await click(a, "route");
  await click(a, "assign-1298");
  await a.getByText("Stop route").waitFor();
  await click(a, "ledger");
  await a
    .locator("#ledger")
    .getByText(/Blackwater Cove → Palm Key/)
    .waitFor();
  await click(a, "ledger");
  await click(a, "fleet");
  await click(a, "find-1");
  await tile(1139);
  await click(a, "attackNow-5");
  await click(a, "manual");
  await a.waitForSelector(".battleBar");
  await click(a, "chain");
  await a.locator("#chain.chosen").waitFor();
  await click(a, "chain");
  await a.mouse.move(240, 222);
  await a.mouse.down();
  await a.mouse.move(432, 465);
  await a.mouse.up();
  await a.waitForFunction(
    () => document.querySelectorAll(".boats .chosen").length === 2,
  );
  await click(a, "column");
  await a.mouse.move(580, 390);
  await a.mouse.down({ button: "right" });
  await a.mouse.move(580, 530);
  await a.mouse.up({ button: "right" });
  await a.keyboard.down("Shift");
  await a.mouse.click(710, 520, { button: "right" });
  await a.keyboard.up("Shift");
  await a.waitForTimeout(200);
  const orders = commands.filter((v) => v.type === "steer");
  assert.deepEqual(orders[0].units, [0, 1]);
  assert.equal(orders[0].formation, "column");
  assert.equal(orders[0].heading, Math.PI / 2);
  assert.ok(orders[1].append);
  await a.keyboard.press("a");
  await a.waitForFunction(
    () => document.querySelectorAll(".boats .chosen").length === 3,
  );
  await a.mouse.click(610, 450);
  await click(a, "boost");
  await a.waitForFunction(
    () => document.querySelector('[data-act="boost"]').disabled,
  );
  const b = await player(1280, 720),
    c = await player(390, 844);
  await click(b, "multi");
  await b.fill("#password", "captain");
  await click(b, "host");
  const code = await b.textContent("article strong");
  await click(c, "multi");
  await c.fill("#password", "captain");
  await c.fill("#code", code);
  await click(c, "join");
  await c.waitForSelector('[data-act="seat-2"]');
  await click(b, "start");
  await c.waitForSelector(".ship");
  await click(c, "ports");
  await c.locator('[data-act^="port-"]').first().click();
  await click(c, "tab-shipyard");
  await c.locator(".diagram").waitFor();
  assert.equal(
    await c
      .locator("article")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
    true,
  );
  await click(c, "close");
  await click(b, "end");
  await click(c, "end");
  for (let j = 0; j < 40; j++) {
    if ((await c.textContent(".turn")).includes("Turn 2")) break;
    for (const p of [b, c])
      await p
        .locator('[data-act="fast"]:enabled,[data-act="dismissReport"]')
        .evaluateAll((nodes) => nodes.forEach((n) => n.click()));
    await c.waitForTimeout(100);
  }
  assert.match(await c.textContent(".turn"), /Turn 2/);
  await c.reload();
  await c.waitForSelector(".ship");
  assert.match(await c.textContent(".identity"), /British Empire/);
  await click(c, "page-analytics");
  await c.locator(".record .chart").first().waitFor();
  await click(c, "close");
  await click(c, "menu");
  await click(c, "new");
  await click(c, "solo-0");
  await c
    .locator(".identity")
    .getByText("Blackwake Corsairs")
    .waitFor({ state: "attached" });
  await click(c, "menu");
  await click(c, "load");
  await click(c, "loadSave-1");
  await c
    .locator(".identity")
    .getByText("British Empire")
    .waitFor({ state: "attached" });
  assert.deepEqual(errors, []);
  console.log(
    "Browser campaign, combat, private lobby and seat restore passed.",
  );
} finally {
  await browser.close();
  app.close();
}
