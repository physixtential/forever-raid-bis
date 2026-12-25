// Raid night: who gains most from each drop, for a roster of real raiders.
// Rules only, no page code, so the tests can run it. Reads ../bis-data.json.
(function (root) {
  "use strict";

  const SLOTS = {
    Head: ["head"], Neck: ["neck"], Shoulder: ["shoulder"], Back: ["back"], Chest: ["chest"], Wrist: ["wrist"],
    Hands: ["hands"], Waist: ["waist"], Legs: ["legs"], Feet: ["feet"], Ring: ["finger1", "finger2"],
    Trinket: ["trinket1", "trinket2"],
  };
  const SLOT_NAME = {
    head: "Head", neck: "Neck", shoulder: "Shoulder", back: "Back", chest: "Chest", wrist: "Wrist", hands: "Hands",
    waist: "Waist", legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket",
    trinket2: "Trinket", main_hand: "Main hand", off_hand: "Off hand", ranged: "Ranged",
  };
  // Head of Onyxia is handed in for one of three rewards.
  const QUEST_PIECE = { Pendant: ["neck"], Signet: ["finger1", "finger2"], Talisman: ["trinket1", "trinket2"] };

  // The gear slots a drop can go in, from the slot text in the data.
  function slotsOf(text, piece) {
    if (SLOTS[text]) return SLOTS[text];
    const tier = /^Tier 1 (\w+) token/.exec(text);
    if (tier) return SLOTS[tier[1][0].toUpperCase() + tier[1].slice(1)] || [];
    if (/^Quest item/.test(text)) return QUEST_PIECE[Object.keys(QUEST_PIECE).find(k => (piece || "").includes(k))] || [];
    if (/^Ranged/.test(text)) return ["ranged"];
    if (/^(Held in off hand|Off hand)/.test(text)) return ["off_hand"];
    if (/^One-hand/.test(text)) return ["main_hand", "off_hand"];
    if (/^(Main hand|Two-hand)/.test(text)) return ["main_hand"];
    return [];
  }

  const CLASS_WORDS = {
    warrior: "Warrior", warr: "Warrior", war: "Warrior", paladin: "Paladin", pally: "Paladin", pala: "Paladin",
    hunter: "Hunter", hunt: "Hunter", rogue: "Rogue", rog: "Rogue", priest: "Priest", shaman: "Shaman", sham: "Shaman",
    shammy: "Shaman", mage: "Mage", warlock: "Warlock", lock: "Warlock", druid: "Druid", drood: "Druid",
  };
  // Short names players use, as the words of the spec or build they mean.
  const SHORT = {
    ret: "retribution paladin", bm: "beast mastery hunter", mm: "marksmanship hunter", marks: "marksmanship hunter",
    sv: "survival hunter", surv: "survival hunter", weave: "weaving", assa: "assassination rogue", sin: "assassination rogue",
    muti: "mutilate rogue", hemo: "hemorrhage rogue", sub: "subtlety rogue", backstab: "backstab rogue", swords: "sinister strike rogue",
    spriest: "shadow priest", ele: "elemental shaman", enh: "enhancement shaman", enhance: "enhancement shaman",
    ffb: "frostfire bolt mage", aff: "affliction warlock", affli: "affliction warlock", demo: "demonology warlock",
    destro: "destruction warlock", smruin: "sm/ruin warlock", boomkin: "balance druid", moonkin: "balance druid", boomie: "balance druid",
    kitty: "feral cat druid", cat: "feral cat druid", dw: "dual wield",
  };
  const ROLE_WORDS = {
    tank: "tank", prot: "tank", protection: "tank", bear: "tank", healer: "healer", heal: "healer", heals: "healer",
    resto: "healer", restoration: "healer", disc: "healer", discipline: "healer", holy: "healer",
  };

  const toBase64 = text => {
    const bytes = new TextEncoder().encode(text);
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const fromBase64 = code =>
    new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));

  function create(data) {
    const builds = new Map(), items = new Map(), pieceOf = new Map(), buildList = [];
    for (const b of data.builds) {
      const build = { id: b.build, cls: b.class, spec: b.specKey, label: b.label, dps: b.dps, gear: b.gear };
      const spec = b.specKey.split("-")[1].replace("beastmastery", "beast mastery").replace("survivalmelee", "survival melee");
      build.words = new Set((spec + " " + b.label + " " + b.class).toLowerCase().split(/[^a-z]+/).filter(Boolean));
      build.name = b.label.toLowerCase().split(/[^a-z]+/).filter(Boolean);
      builds.set(build.id, build);
      buildList.push(build);
    }
    for (const l of data.loot) {
      const item = {
        id: l.itemId, name: l.name, quality: l.quality, raid: l.raid, boss: l.boss, slot: l.slot, token: l.token,
        bis: new Map(l.bisFor.map(x => [x.build, x])), near: new Map(l.nearBis.map(x => [x.build, x])),
        wear: new Set(l.wearableBy), classes: new Set(l.wearableBy.map(id => builds.get(id) && builds.get(id).cls)),
        pieces: l.turnsInto.map(t => t.itemId),
      };
      items.set(item.id, item);
      for (const t of l.turnsInto) pieceOf.set(t.itemId, item.id);   // a tier piece comes from its token
    }
    // The drop a set piece comes from: the item itself, or the token it is made from.
    const dropOf = g => items.get(g.itemId) || items.get(pieceOf.get(g.itemId));
    // Owning either the piece or the token that makes it counts.
    const owns = (r, id) => r.have.has(id) || r.have.has(pieceOf.get(id));

    const gearFor = (build, item) => build.gear.find(g => g.itemId === item.id || pieceOf.get(g.itemId) === item.id);

    // What a drop does for one raider:
    //   has   already has it
    //   bis   in their build's best set: value = DPS over what they have in that slot, or over
    //         the next best item in the game when the page does not know what they wear
    //   near  not in the set: short = how far below the best set they would be with it
    //   done  close to best, but they already have the best (or something closer) for that slot
    //   wear  can wear it, no number: far from best, or a tank or healer (only damage is simulated)
    //   no    cannot wear it
    function gain(r, item) {
      if (r.have.has(item.id)) return { kind: "has" };
      const build = builds.get(r.build);
      if (!build) return { kind: item.classes.has(r.cls) ? "wear" : "no" };
      const best = item.bis.get(build.id);
      if (best) {
        const g = gearFor(build, item);
        const worn = g ? g.nextBest.filter(n => owns(r, n.itemId)).sort((a, b) => b.dpsChange - a.dpsChange)[0] : null;
        return { kind: "bis", value: worn ? Math.max(0, -worn.dpsChange) : best.dpsValue, over: worn ? worn.name : null, piece: best.piece };
      }
      const near = item.near.get(build.id);
      if (near) {
        const slots = build.gear.filter(g => slotsOf(item.slot, near.piece).includes(g.slot));
        const filled = g => owns(r, g.itemId) || g.nextBest.some(n => owns(r, n.itemId) && -n.dpsChange <= near.dpsShort);
        if (slots.length && slots.every(filled)) return { kind: "done" };
        return { kind: "near", short: near.dpsShort, piece: near.piece };
      }
      return { kind: item.wear.has(build.id) ? "wear" : "no" };
    }

    const ORDER = { bis: 0, near: 1, wear: 2, done: 3, has: 4, no: 5 };

    // Everyone in the roster against one drop, most useful first.
    // even: among those it is best for, the fewest wins go first.
    function rank(item, raiders, log, even) {
      const wins = new Map();
      for (const w of log || []) wins.set(w.name, (wins.get(w.name) || 0) + 1);
      return raiders.map(r => Object.assign({ raider: r, wins: wins.get(r.name) || 0 }, gain(r, item)))
        .filter(x => x.kind !== "no")
        .sort((a, b) => ORDER[a.kind] - ORDER[b.kind]
          || (a.kind === "bis" && even ? a.wins - b.wins : 0)
          || (a.kind === "bis" ? b.value - a.value : a.kind === "near" ? a.short - b.short : 0)
          || a.wins - b.wins || a.raider.name.localeCompare(b.raider.name));
    }

    // One raider's best set: every slot with where it comes from and whether they have it.
    function sheet(r) {
      const build = builds.get(r.build);
      if (!build) return [];
      return build.gear.map(g => {
        const drop = dropOf(g);
        return {
          slot: SLOT_NAME[g.slot], id: drop ? drop.id : g.itemId, itemId: g.itemId, name: g.name, quality: g.quality,
          drop: drop || null, source: g.source, has: owns(r, g.itemId),
          value: drop && drop.bis.get(build.id) ? drop.bis.get(build.id).dpsValue : g.nextBest[0] ? Math.max(0, -g.nextBest[0].dpsChange) : null,
        };
      });
    }

    // Bosses of a raid by what they can still do for this roster. worth is the average over the
    // boss's drops of the biggest gain in the roster, so it assumes every drop is equally likely:
    // real drop rates are not in the data.
    function board(raid, raiders) {
      const bosses = new Map();
      for (const item of items.values()) {
        if (item.raid !== raid) continue;
        if (!bosses.has(item.boss)) bosses.set(item.boss, { boss: item.boss, drops: 0, total: 0, wants: [] });
        const b = bosses.get(item.boss);
        b.drops++;
        const needs = rank(item, raiders).filter(x => x.kind === "bis");
        if (needs.length) {
          b.total += needs[0].value;
          b.wants.push({ item, needs });
        }
      }
      return [...bosses.values()].map(b => {
        b.worth = b.drops ? b.total / b.drops : 0;
        b.needs = b.wants.reduce((n, w) => n + w.needs.length, 0);
        b.wants.sort((x, y) => y.needs.reduce((s, n) => s + n.value, 0) - x.needs.reduce((s, n) => s + n.value, 0));
        return b;
      }).sort((a, b) => b.worth - a.worth || b.needs - a.needs);
    }

    // Best and near-best pieces for sale. prices: Map of itemID to copper.
    // One row per item with who it is for and how far below their best set it leaves them.
    function forSale(prices, raiders) {
      const rows = new Map();
      for (const r of raiders) {
        const build = builds.get(r.build);
        if (!build) continue;
        for (const g of build.gear) {
          if (owns(r, g.itemId)) continue;
          const have = g.nextBest.filter(n => owns(r, n.itemId)).map(n => -n.dpsChange);
          const bar = have.length ? Math.min(...have) : Infinity;
          for (const o of [{ itemId: g.itemId, name: g.name, short: 0 }, ...g.nextBest.map(n => ({ itemId: n.itemId, name: n.name, short: Math.max(0, -n.dpsChange) }))]) {
            const price = prices.get(o.itemId);
            if (!price || o.short >= bar || owns(r, o.itemId)) continue;
            if (!rows.has(o.itemId)) rows.set(o.itemId, { itemId: o.itemId, name: o.name, slot: SLOT_NAME[g.slot], price, who: [] });
            const row = rows.get(o.itemId), seen = row.who.find(w => w.raider === r);
            if (!seen) row.who.push({ raider: r, short: o.short });
            else seen.short = Math.min(seen.short, o.short);   // rings and trinkets come up twice
          }
        }
      }
      const out = [...rows.values()];
      for (const row of out) row.who.sort((a, b) => a.short - b.short);
      return out.sort((a, b) => a.who[0].short - b.who[0].short || a.price - b.price);
    }

    // "Thunk, fury" / "Zara - frost mage" / "Mend holy priest" to a raider, or null.
    function parseLine(line) {
      const parts = line.trim().split(/[\s,;:|\t]+|\s-\s/).filter(Boolean);
      if (parts.length < 2) return null;
      const name = parts[0].split("-")[0].slice(0, 24);
      const text = parts.slice(1).join(" ").toLowerCase();
      const words = text.split(/[^a-z]+/).filter(Boolean).flatMap(w => (SHORT[w] ? SHORT[w].split(/[^a-z]+/) : [w]));
      const cls = words.map(w => CLASS_WORDS[w]).find(Boolean) || null;
      const role = words.map(w => ROLE_WORDS[w]).find(Boolean) || null;
      if (role && !(words.includes("shock"))) {   // Holy Shock is a damage build
        const only = { protection: null, prot: null, bear: "Druid", discipline: "Priest", disc: "Priest" };
        const c = cls || words.map(w => only[w]).find(Boolean) || null;
        return c ? { name, cls: c, role, build: null, have: new Set() } : null;
      }
      let pick = null, top = 0;
      for (const b of buildList) {
        if (cls && b.cls !== cls) continue;
        // Most words in common; then a build named in full; then the one that does most damage.
        const common = words.filter(w => b.words.has(w) || CLASS_WORDS[w] === b.cls).length;
        const score = common ? common + (b.name.every(w => words.includes(w)) ? 0.5 : 0) : 0;
        if (score > top || (score === top && score > 0 && b.dps > pick.dps)) { pick = b; top = score; }
      }
      return pick ? { name, cls: pick.cls, role: "dps", build: pick.id, have: new Set() } : null;
    }

    function parseRoster(text) {
      const raiders = [], failed = [];
      for (const line of text.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const r = parseLine(line);
        if (!r) failed.push(line.trim());
        else if (!raiders.some(x => x.name.toLowerCase() === r.name.toLowerCase())) raiders.push(r);
      }
      return { raiders, failed };
    }

    // The whole state as one short line of text, for a link or another device.
    const CODE = "RN1.";
    const encode = state => CODE + toBase64(JSON.stringify([
      state.raiders.map(r => [r.name, r.build || r.cls + "/" + r.role, [...r.have]]),
      state.log.map(w => [w.item, w.name, w.day]),
    ]));
    function decode(code) {
      try {
        const [raiders, log] = JSON.parse(fromBase64(code.trim().slice(CODE.length)));
        return {
          raiders: raiders.map(([name, what, have]) => {
            const b = builds.get(what), [cls, role] = b ? [b.cls, "dps"] : String(what).split("/");
            return { name: String(name).slice(0, 24), cls, role: role || "dps", build: b ? b.id : null, have: new Set(have.filter(Number.isInteger)) };
          }).filter(r => r.name && (r.build || CLASSES.has(r.cls))),
          log: log.map(([item, name, day]) => ({ item, name: String(name), day: String(day) })).filter(w => items.has(w.item)),
        };
      } catch (e) { return null; }
    }
    const isCode = text => text.trim().startsWith(CODE);
    const CLASSES = new Set(Object.values(CLASS_WORDS));

    return { builds, buildList, items, raids: data.raids, gain, rank, sheet, board, forSale, parseLine, parseRoster, encode, decode, isCode, slotsOf };
  }

  const api = { create, SLOT_NAME };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Council = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
