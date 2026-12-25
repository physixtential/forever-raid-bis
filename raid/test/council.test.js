// node --test raid/test/
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { create } = require("../council.js");
const data = require(path.join(__dirname, "../../bis-data.json"));
const C = create(data);

const raider = (name, build, have = []) => ({ name, build, cls: C.builds.get(build).cls, role: "dps", have: new Set(have) });
const FURY = "warrior_dps__pre_bis_fury", ARMS = "warrior_dps__pre_bis_arms";

test("every raid piece in every best set can be traced to a drop, or says where it comes from", () => {
  for (const b of C.buildList) {
    for (const row of C.sheet(raider("X", b.id))) {
      assert.ok(row.slot, `${b.label}: a slot has no name`);
      assert.ok(row.drop || row.source, `${b.label} ${row.name}`);
      if (row.drop) assert.ok(row.drop.bis.has(b.id), `${row.name} is in ${b.label}'s set but not listed as its drop`);
    }
  }
});

test("every drop knows which gear slots it can fill", () => {
  for (const item of C.items.values()) {
    const piece = [...item.bis.values(), ...item.near.values()].map(x => x.piece).find(Boolean);
    if (/^Quest item/.test(item.slot) && !piece) continue;
    assert.ok(C.slotsOf(item.slot, piece).length > 0, item.name + ": " + item.slot);
  }
});

test("the biggest gain comes first, and a win moves the drop on", () => {
  const item = [...C.items.values()].find(i => i.bis.has(FURY) && i.bis.has(ARMS));
  const a = raider("Fury", FURY), b = raider("Arms", ARMS);
  const rows = C.rank(item, [a, b], []);
  assert.deepEqual(rows.map(r => r.kind), ["bis", "bis"]);
  assert.ok(rows[0].value >= rows[1].value);
  rows[0].raider.have.add(item.id);
  const next = C.rank(item, [a, b], []);
  assert.equal(next[0].raider, rows[1].raider);
  assert.equal(next[1].kind, "has");
});

test("sharing evenly puts fewer wins first, but never above someone it is best for", () => {
  const item = [...C.items.values()].find(i => i.bis.size >= 2 && i.near.size >= 1);
  const [x, y] = [...item.bis.keys()], z = [...item.near.keys()][0];
  const people = [raider("X", x), raider("Y", y), raider("Z", z)];
  const first = C.rank(item, people, [])[0].raider.name;
  const rows = C.rank(item, people, [{ item: 1, name: first, day: "" }, { item: 2, name: first, day: "" }], true);
  assert.notEqual(rows[0].raider.name, first);
  assert.equal(rows[2].raider.name, "Z");
});

test("a known stand-in gives the real gain over it", () => {
  for (const b of C.buildList) {
    for (const g of b.gear) {
      const item = C.items.get(g.itemId);
      if (!item || g.nextBest.length < 2 || !(g.nextBest[1].dpsChange < g.nextBest[0].dpsChange - 1)) continue;
      const plain = C.gain(raider("A", b.id), item), worn = C.gain(raider("B", b.id, [g.nextBest[1].itemId]), item);
      assert.equal(worn.over, g.nextBest[1].name);
      assert.ok(Math.abs(worn.value + g.nextBest[1].dpsChange) < 1e-9);
      assert.ok(plain.over === null);
      return;
    }
  }
  assert.fail("no case found");
});

test("a near-best drop is no use to someone who has the best", () => {
  for (const item of C.items.values()) {
    for (const [id, near] of item.near) {
      const slots = C.slotsOf(item.slot, near.piece), gear = C.builds.get(id).gear.filter(g => slots.includes(g.slot));
      if (gear.length !== 1) continue;
      assert.equal(C.gain(raider("A", id), item).kind, "near");
      assert.equal(C.gain(raider("A", id, [gear[0].itemId]), item).kind, "done");
      return;
    }
  }
});

test("rosters read the way people write them", () => {
  const { raiders, failed } = C.parseRoster([
    "Thunk, fury", "Zara - frost mage", "Mend holy priest", "Bulwark: prot warrior", "Pew\tBM", "Stab, combat venom",
    "Boom boomkin", "Zap ele", "Smash enh", "Light holy shock", "Claw bear", "Grim destro", "Whisper-Faerlina, shadow priest",
    "nonsense", "Foo purple", "thunk, arms",
  ].join("\n"));
  const got = Object.fromEntries(raiders.map(r => [r.name, r.build || r.cls + " " + r.role]));
  assert.equal(got.Thunk, FURY);
  assert.match(got.Zara, /^mage_dps__frost/);
  assert.equal(got.Mend, "Priest healer");
  assert.equal(got.Bulwark, "Warrior tank");
  assert.equal(got.Pew, "hunter_dps__bm");
  assert.equal(got.Stab, "rogue_dps__combat_venom");
  assert.equal(got.Boom, "druid_balance__default");
  assert.equal(got.Zap, "shaman_elemental__default");
  assert.equal(got.Smash, "shaman_enhancement__default");
  assert.equal(got.Light, "paladin_retribution__holy_shock");
  assert.equal(got.Claw, "Druid tank");
  assert.equal(got.Grim, "warlock_dps__destro");
  assert.equal(got.Whisper, "priest_dps__shadow");
  assert.deepEqual(failed, ["nonsense", "Foo purple"]);
  assert.equal(raiders.filter(r => r.name.toLowerCase() === "thunk").length, 1);
});

test("every build is found by its own name", () => {
  for (const b of C.buildList) assert.equal(C.parseLine(`Name, ${b.label} ${b.cls}`).build, b.id, b.label);
});

test("tanks and healers are listed for what they can wear, without a number", () => {
  const item = [...C.items.values()].find(i => i.classes.has("Priest") && !i.classes.has("Warrior"));
  const rows = C.rank(item, C.parseRoster("Mend holy priest\nBulwark prot warrior").raiders, []);
  assert.deepEqual(rows.map(r => [r.raider.name, r.kind]), [["Mend", "wear"]]);
});

test("the boss board counts only what is still needed", () => {
  const r = raider("A", FURY);
  const before = C.board("Hyjal Summit", [r]);
  const boss = before[0];
  assert.ok(boss.worth > 0 && boss.needs > 0);
  for (const w of boss.wants) r.have.add(w.item.id);
  const after = C.board("Hyjal Summit", [r]).find(b => b.boss === boss.boss);
  assert.equal(after.needs, 0);
  assert.equal(after.worth, 0);
});

test("for sale: only what beats what they have, once per person", () => {
  const b = C.builds.get("druid_feralcat__defaults"), r = raider("Cat", b.id);
  const legs = b.gear.find(g => g.slot === "legs"), alt = legs.nextBest[0];
  const prices = new Map(b.gear.flatMap(g => [g.itemId, ...g.nextBest.map(n => n.itemId)]).map(id => [id, 10000]));
  const rows = C.forSale(prices, [r]);
  assert.ok(rows.some(x => x.itemId === alt.itemId));
  for (const x of rows) assert.equal(x.who.length, 1);
  assert.equal(rows[0].who[0].short, 0);
  r.have.add(legs.itemId);
  assert.ok(!C.forSale(prices, [r]).some(x => x.itemId === alt.itemId && x.slot === "Legs"));
});

test("the code brings a roster back, and nonsense does not break it", () => {
  const { raiders } = C.parseRoster("Thünk, fury\nMend holy priest");
  const item = [...C.items.keys()][0];
  raiders[0].have.add(item);
  const code = C.encode({ raiders, log: [{ item, name: "Thünk", day: "2026-12-25" }] });
  const back = C.decode(code);
  assert.deepEqual(back.raiders.map(r => [r.name, r.build, r.cls, r.role, [...r.have]]), raiders.map(r => [r.name, r.build, r.cls, r.role, [...r.have]]));
  assert.deepEqual(back.log, [{ item, name: "Thünk", day: "2026-12-25" }]);
  assert.ok(C.isCode(code));
  for (const bad of ["RN1.", "RN1.%%%", "RN1.e30", "RN1." + Buffer.from("[1,2]").toString("base64")]) assert.equal(C.decode(bad), null, bad);
});
