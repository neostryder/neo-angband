import { readFileSync } from "node:fs";

const pack = new URL("../packages/content/pack/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, pack), "utf8"));
const records = (name) => read(name).records;

/** A fresh player and item for producers that accept live Core objects. */
export async function createKnowledgeFixture() {
  const core = await import("../packages/core/dist/index.js");
  const objects = new core.ObjRegistry({
    objectBase: read("object_base"),
    object: read("object"),
    egoItem: read("ego_item"),
    artifact: read("artifact"),
    curse: read("curse"),
    brand: read("brand"),
    slay: read("slay"),
    activation: read("activation"),
    objectProperty: read("object_property"),
    flavor: read("flavor"),
  });
  const players = core.bindPlayer({
    races: records("p_race"),
    classes: records("class"),
    properties: records("player_property"),
    timed: records("player_timed"),
    shapes: records("shape"),
    bodies: records("body"),
    history: records("history"),
    realms: records("realm"),
  });
  const race = players.raceByName("Human");
  const player = core.blankPlayer(race, players.classByName("Warrior"), players.bodies[race.body]);
  const kind = objects.kinds.find(({ tval, name }) => tval === core.TV.RING && name === "the Mouse");
  const item = core.objectNew(kind);
  Object.assign(item, { tval: kind.tval, sval: kind.sval, weight: kind.weight, number: 1, pval: 37 });
  item.flags.on(core.OF.FREE_ACT);
  item.modifiers[core.OBJ_MOD.SPEED] = -13;

  const rng = new core.Rng(7);
  const curseIndex = objects.curses.findIndex((curse) => curse?.name === "teleportation");
  if (curseIndex < 1 || !core.appendObjectCurse(rng, item, curseIndex, 20, objects.curses)) {
    throw new Error("could not attach the fixture's ring curse");
  }
  const env = core.makeRuneEnv(() => null, (value) => rng.randcalcVaries(value), {
    brands: objects.brands,
    slays: objects.slays,
    curses: objects.curses,
    properties: objects.properties,
    elementNames: ["acid", "lightning", "fire", "frost"],
    msg: () => {},
  });
  const knowledge = new core.FlavorKnowledge(objects.ordinaryKindCount);
  const flavors = core.flavorInit(7, knowledge, {
    kinds: objects.kinds,
    flavors: objects.flavors,
    nameSections: new Map(),
  });
  const desc = {
    isAware: (kind) => knowledge.isAware(kind),
    isTried: (kind) => knowledge.wasTried(kind),
    hasFlavor: (kind) => flavors.hasFlavor(kind),
    flavorText: (kind) => flavors.text(kind),
  };
  const shadow = core.objectKnownShadow(item, player, env, desc);
  const runes = core.buildRuneList(env).filter((rune) => core.objectHasRune(env, item, rune));
  const hiddenRunes = runes.filter((rune) => !core.playerKnowsRune(player, rune));

  return {
    item,
    player,
    env,
    desc,
    known: {
      name: core.objectDesc(item, core.ODESC.FULL, player, env, desc),
      flavor: desc.flavorText(kind),
      aware: desc.isAware(kind),
      runes: runes.filter((rune) => core.playerKnowsRune(player, rune)).map(core.runeName),
      curses: objects.curses.filter((_, i) => shadow.curses?.[i]?.power).map(({ name }) => name),
      modifiers: shadow.modifiers,
      pval: shadow.pval,
    },
    hidden: {
      flavorName: kind.name,
      runes: hiddenRunes.filter(({ variety }) => variety !== "curse").map(core.runeName),
      curses: hiddenRunes.filter(({ variety }) => variety === "curse").map(({ name }) => name),
      modifiers: [
        { name: "speed", value: item.modifiers[core.OBJ_MOD.SPEED] },
        { name: "pval", value: item.pval },
      ],
    },
  };
}
