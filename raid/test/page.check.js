// Drives the raid page the way a raid leader would, and fails on any page error. Needs Playwright.
// python3 -m http.server 8000 (in the repository's folder), then
// node raid/test/page.check.js http://localhost:8000/raid/index.html [prefix for pictures]
const { chromium } = require("playwright");
const assert = require("assert");
(async () => {
  const url = process.argv[2],
    out = process.argv[3];
  const b = await chromium.launch();
  let shots = 0;
  const run = async (w, h, scheme) => {
    const ctx = await b.newContext({
      viewport: { width: w, height: h },
      colorScheme: scheme,
      hasTouch: w < 700,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    const click = async (t) => {
      await p.locator(t).first().click();
      await p.waitForTimeout(80);
    };
    const shot = async (n) => {
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(over <= 0, n + " overflows by " + over + " at " + w);
      if (out) await p.screenshot({ path: `${out}-${n}-${w}.png`, fullPage: true });
      shots++;
    };
    await p.goto(url);
    await p.waitForSelector(".drops");
    assert(await p.getByText("This is for every spec").count(), "no-roster note");
    await click("[data-act=drop]");
    assert((await p.locator(".who li").count()) > 0, "specs ranked without a roster");
    await shot("nobody");
    await p.goto(url + "#bosses");
    await p.waitForSelector("table");
    await shot("bosses-nobody");
    await p.goto(url + "#roster");
    await p.waitForSelector("#add");
    await p.fill(
      "#add",
      "Thunk, fury\nZara frost mage\nMend holy priest\nPew, bm hunter\nStab combat rogue\nGrim destro\nBoom balance druid\nLight ret\nWho knows",
    );
    await click("[data-act=add]");
    assert(/8 raiders added/.test(await p.textContent("#addnote")), await p.textContent("#addnote"));
    assert(/Who knows/.test(await p.textContent("#addnote")));
    await shot("roster");
    await click("[data-act=open][data-name=Zara]");
    await p.waitForSelector(".have");
    const n0 = await p.locator(".have.on").count();
    await p.locator(".have input").first().check();
    await p.waitForTimeout(80);
    assert.equal(await p.locator(".have.on").count(), n0 + 1);
    await shot("sheet");
    await p.selectOption("#spec", { index: 3 });
    await p.waitForTimeout(80);
    await p.goto(url + "#tonight");
    await p.waitForSelector(".drops");
    await click("[data-act=clear]").catch(() => {});
    const items = p.locator("[data-act=drop]");
    const k = Math.min(3, await items.count());
    for (let i = 0; i < k; i++) {
      await items.nth(i).click();
      await p.waitForTimeout(60);
    }
    assert.equal(await p.locator(".card").count(), k);
    await click("[data-act=give]");
    assert((await p.locator(".won").count()) === 1, "won shown");
    await click("[data-act=even]");
    await shot("loot");
    await click("[data-act=undo]");
    assert.equal(await p.locator(".won").count(), 0);
    await click("[data-act=give]");
    await p.goto(url + "#bosses");
    await p.waitForSelector("table");
    await shot("bosses");
    await p.goto(url + "#buy");
    await p.waitForSelector("table", { timeout: 20000 });
    await shot("buy");
    await p.goto(url + "#roster");
    await p.waitForSelector("[data-act=copy]");
    await click("[data-act=copy]");
    const code = await p.evaluate(() => navigator.clipboard.readText());
    assert(/^RN1\./.test(code), code.slice(0, 20));
    await click("[data-act=wipe]");
    assert.equal(await p.locator("[data-act=open]").count(), 8, "first tap only asks");
    await click("[data-act=wipe]");
    assert.equal(await p.locator("[data-act=open]").count(), 0);
    await p.fill("#add", code);
    await click("[data-act=add]");
    assert.equal(await p.locator("[data-act=open]").count(), 8, "code restores the roster");
    await p.reload();
    await p.waitForSelector("[data-act=open]");
    assert.equal(await p.locator("[data-act=open]").count(), 8, "survives a reload");
    assert.deepEqual(errs, []);
    await ctx.close();
  };
  await Promise.all([run(390, 844, "dark"), run(720, 900, "light"), run(1200, 900, "dark")]);
  console.log("raid page OK,", shots, "views checked");
  await b.close();
})().catch((e) => {
  console.error("FAILED", e.message);
  process.exit(1);
});
