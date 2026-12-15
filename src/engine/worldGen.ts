import { NPC_PROFILES, STRUCTURE_PROFILES } from '../data/worldContent';
import {
  BiomeType,
  BrookSegment,
  CreatureEntity,
  CreatureKind,
  FlowerEntity,
  FlowerKind,
  GrassTuft,
  NpcEntity,
  NpcKind,
  Rarity,
  Season,
  StructureEntity,
  StructureKind,
  TreeEntity,
  TreeKind,
  WorldChunk,
} from '../types/game';

export const CHUNK_WIDTH = 180;

export const BIOME_ORDER: BiomeType[] = [
  'meadow',
  'tall_grassland',
  'bamboo_grove',
  'pine_highland',
  'wetland_marsh',
  'spider_lily_valley',
  'misty_coast',
  'ancient_sanctuary',
];

// Each biome stretch weight in chunks (tall_grassland is wide: 5 chunks = 900px)
const BIOME_SPAN_CHUNKS: Array<{ biome: BiomeType; chunks: number }> = [
  { biome: 'meadow', chunks: 2 },
  { biome: 'tall_grassland', chunks: 5 },
  { biome: 'bamboo_grove', chunks: 2 },
  { biome: 'pine_highland', chunks: 3 },
  { biome: 'wetland_marsh', chunks: 2 },
  { biome: 'spider_lily_valley', chunks: 2 },
  { biome: 'misty_coast', chunks: 2 },
  { biome: 'ancient_sanctuary', chunks: 2 },
];
const TOTAL_BIOME_CYCLE_CHUNKS = BIOME_SPAN_CHUNKS.reduce((acc, s) => acc + s.chunks, 0);

export function hashInt(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Low-detail cozy rolling ground profile around y = 110 in a 136px-tall logical canvas.
 */
export function getTerrainY(worldX: number): number {
  const wave1 = Math.sin(worldX * 0.0068) * 3.8;
  const wave2 = Math.sin(worldX * 0.018 + 1.4) * 1.6;
  return Math.round(110 + wave1 + wave2);
}

/**
 * Smoothly cycles through biomes, with a wide 5-chunk (900px) Tall Grassland expanse
 * right after the starting Meadow.
 */
export function getBiomeAtChunk(chunkIndex: number, worldSeed: number): BiomeType {
  void worldSeed;
  const pos = ((chunkIndex % TOTAL_BIOME_CYCLE_CHUNKS) + TOTAL_BIOME_CYCLE_CHUNKS) % TOTAL_BIOME_CYCLE_CHUNKS;
  let accum = 0;
  for (const span of BIOME_SPAN_CHUNKS) {
    accum += span.chunks;
    if (pos < accum) {
      return span.biome;
    }
  }
  return 'meadow';
}

export function getBiomeAtWorldX(worldX: number, worldSeed: number): BiomeType {
  const chunkIndex = Math.floor(worldX / CHUNK_WIDTH);
  return getBiomeAtChunk(chunkIndex, worldSeed);
}

export function findNearestBiomeX(targetBiome: BiomeType, fromX: number, worldSeed: number): number {
  const startChunk = Math.floor(fromX / CHUNK_WIDTH);
  for (let offset = 0; offset < 40; offset++) {
    for (const dir of offset === 0 ? [0] : [1, -1]) {
      const ci = startChunk + offset * dir;
      if (getBiomeAtChunk(ci, worldSeed) === targetBiome) {
        return ci * CHUNK_WIDTH + Math.round(CHUNK_WIDTH * 0.42);
      }
    }
  }
  return fromX;
}

function pickRarity(biome: BiomeType, rng: () => number): Rarity {
  const roll = rng();
  if (biome === 'ancient_sanctuary' || biome === 'spider_lily_valley') {
    if (roll < 0.14) return 'mythic';
    if (roll < 0.4) return 'rare';
    if (roll < 0.72) return 'uncommon';
    return 'common';
  }
  if (roll < 0.04) return 'mythic';
  if (roll < 0.15) return 'rare';
  if (roll < 0.44) return 'uncommon';
  return 'common';
}

function pickTreeKind(
  biome: BiomeType,
  rarity: Rarity,
  _season: Season,
  rng: () => number
): TreeKind {
  if (biome === 'spider_lily_valley') {
    if (rarity === 'mythic') return rng() < 0.5 ? 'spirit_ancient' : 'red_camellia';
    if (rarity === 'rare') return rng() < 0.55 ? 'red_camellia' : 'lantern_tree';
    if (rarity === 'uncommon') return rng() < 0.55 ? 'red_camellia' : 'willow';
    return rng() < 0.5 ? 'maple' : 'willow';
  }

  if (biome === 'misty_coast') {
    if (rarity === 'mythic') return 'spirit_ancient';
    if (rarity === 'rare') return rng() < 0.6 ? 'lantern_tree' : 'driftwood_pine';
    if (rarity === 'uncommon') return 'driftwood_pine';
    return rng() < 0.65 ? 'driftwood_pine' : 'pine';
  }

  if (biome === 'bamboo_grove') {
    if (rarity === 'mythic') return 'spirit_ancient';
    if (rarity === 'rare') return rng() < 0.55 ? 'ginkgo' : 'lantern_tree';
    if (rarity === 'uncommon') return rng() < 0.55 ? 'willow' : 'bamboo';
    return 'bamboo';
  }

  if (biome === 'pine_highland') {
    if (rarity === 'mythic') return 'spirit_ancient';
    if (rarity === 'rare') return rng() < 0.65 ? 'mushroom_oak' : 'crystal_tree';
    if (rarity === 'uncommon') return rng() < 0.55 ? 'birch' : 'maple';
    return rng() < 0.72 ? 'pine' : 'birch';
  }

  if (biome === 'wetland_marsh') {
    if (rarity === 'mythic') return 'spirit_ancient';
    if (rarity === 'rare') return rng() < 0.6 ? 'lantern_tree' : 'mushroom_oak';
    if (rarity === 'uncommon') return 'willow';
    return rng() < 0.65 ? 'willow' : 'sapling';
  }

  if (biome === 'ancient_sanctuary') {
    if (rarity === 'mythic') return rng() < 0.55 ? 'spirit_ancient' : 'sakura';
    if (rarity === 'rare') return rng() < 0.5 ? 'crystal_tree' : 'lantern_tree';
    if (rarity === 'uncommon') return rng() < 0.5 ? 'sakura' : 'ginkgo';
    return rng() < 0.55 ? 'sakura' : 'maple';
  }

  if (biome === 'tall_grassland') {
    if (rarity === 'mythic') return 'spirit_ancient';
    if (rarity === 'rare') return 'willow';
    return rng() < 0.6 ? 'sapling' : 'birch';
  }

  // Meadow
  if (rarity === 'mythic') return rng() < 0.5 ? 'spirit_ancient' : 'sakura';
  if (rarity === 'rare') return rng() < 0.5 ? 'lantern_tree' : 'ginkgo';
  if (rarity === 'uncommon') return rng() < 0.6 ? 'fruit_tree' : 'maple';
  const r = rng();
  if (r < 0.45) return 'oak';
  if (r < 0.75) return 'birch';
  return 'sapling';
}

function pickFlowerKind(
  biome: BiomeType,
  rarity: Rarity,
  season: Season,
  rng: () => number
): FlowerKind {
  if (biome === 'spider_lily_valley') {
    if (rarity === 'mythic' && rng() < 0.35) return 'star_orchid';
    return rng() < 0.8 ? 'spider_lily' : 'lantern_bell';
  }
  if (biome === 'misty_coast') {
    if (rarity === 'rare') return 'moon_lotus';
    return rng() < 0.72 ? 'sea_thrift' : 'bluebell';
  }
  if (season === 'winter' && rarity === 'common') return 'snowdrop';
  if (rarity === 'mythic') return 'star_orchid';
  if (rarity === 'rare') {
    if (biome === 'wetland_marsh') return 'moon_lotus';
    if (biome === 'ancient_sanctuary') return rng() < 0.5 ? 'lantern_bell' : 'star_orchid';
    return rng() < 0.55 ? 'moon_lotus' : 'lantern_bell';
  }
  if (biome === 'tall_grassland') return rng() < 0.55 ? 'lavender' : rng() < 0.85 ? 'chrysanthemum' : 'daisy';
  if (biome === 'wetland_marsh') return rng() < 0.6 ? 'bluebell' : 'moon_lotus';
  if (biome === 'pine_highland') return rng() < 0.55 ? 'lavender' : 'snowdrop';
  if (biome === 'ancient_sanctuary') return rng() < 0.5 ? 'lantern_bell' : 'lavender';
  if (biome === 'bamboo_grove') return rng() < 0.5 ? 'bluebell' : 'daisy';

  // Meadow
  if (season === 'autumn') return rng() < 0.65 ? 'chrysanthemum' : 'sunflower';
  const r = rng();
  if (r < 0.38) return 'daisy';
  if (r < 0.7) return 'poppy';
  return 'sunflower';
}

function pickCreatureKind(
  biome: BiomeType,
  rarity: Rarity,
  hasBrook: boolean,
  rng: () => number
): CreatureKind {
  if (biome === 'misty_coast') {
    if (rarity === 'mythic') return 'stardust_sprite';
    if (rarity === 'rare') return rng() < 0.65 ? 'sea_gull' : 'white_heron';
    if (rarity === 'uncommon') return rng() < 0.65 ? 'sea_crab' : 'koi';
    return rng() < 0.5 ? 'sea_crab' : 'sea_gull';
  }

  if (biome === 'spider_lily_valley') {
    if (rarity === 'mythic') return rng() < 0.5 ? 'stardust_sprite' : 'moss_cat';
    if (rarity === 'rare') return rng() < 0.55 ? 'spirit_fox' : 'glow_moth';
    if (rarity === 'uncommon') return rng() < 0.55 ? 'red_fox' : 'owl';
    return rng() < 0.55 ? 'glow_moth' : 'butterfly';
  }

  if (rarity === 'mythic') {
    if (biome === 'bamboo_grove' || biome === 'pine_highland') return 'moss_cat';
    if (biome === 'ancient_sanctuary') return 'stardust_sprite';
    return rng() < 0.5 ? 'moss_cat' : 'stardust_sprite';
  }
  if (rarity === 'rare') {
    if (hasBrook && (biome === 'wetland_marsh' || biome === 'bamboo_grove') && rng() < 0.55) {
      return 'white_heron';
    }
    if (biome === 'ancient_sanctuary') return rng() < 0.5 ? 'spirit_fox' : 'glow_moth';
    if (biome === 'pine_highland' || biome === 'tall_grassland') return rng() < 0.5 ? 'white_fawn' : 'spirit_fox';
    return rng() < 0.5 ? 'white_fawn' : 'glow_moth';
  }
  if (rarity === 'uncommon') {
    if (hasBrook && rng() < 0.48) return 'koi';
    if (biome === 'pine_highland') return rng() < 0.45 ? 'red_fox' : rng() < 0.75 ? 'owl' : 'hedgehog';
    if (biome === 'tall_grassland') return rng() < 0.55 ? 'rabbit' : 'red_fox';
    if (biome === 'wetland_marsh') return rng() < 0.5 ? 'koi' : 'frog';
    return rng() < 0.55 ? 'rabbit' : 'hedgehog';
  }

  // Common
  if (hasBrook && rng() < 0.45) return 'frog';
  if (biome === 'tall_grassland') return rng() < 0.55 ? 'dragonfly' : 'butterfly';
  if (biome === 'wetland_marsh') return rng() < 0.55 ? 'dragonfly' : 'snail';
  if (biome === 'pine_highland') return rng() < 0.5 ? 'squirrel' : 'snail';
  const r = rng();
  if (r < 0.35) return 'butterfly';
  if (r < 0.65) return 'sparrow';
  if (r < 0.85) return 'dragonfly';
  return 'snail';
}

function pickStructureKind(biome: BiomeType, hasBrook: boolean, rng: () => number): StructureKind {
  if (biome === 'spider_lily_valley') {
    return rng() < 0.6 ? 'lantern_shrine' : 'wind_bell_tower';
  }
  if (biome === 'misty_coast') {
    return hasBrook && rng() < 0.65 ? 'wooden_dock' : 'campfire_camp';
  }
  if (biome === 'wetland_marsh') {
    if (hasBrook) return rng() < 0.78 ? 'wooden_dock' : 'tea_hut';
    return rng() < 0.5 ? 'tea_hut' : 'lantern_shrine';
  }
  if (biome === 'ancient_sanctuary') {
    return rng() < 0.7 ? 'lantern_shrine' : 'wind_bell_tower';
  }
  if (biome === 'bamboo_grove') {
    return rng() < 0.6 ? 'tea_hut' : 'lantern_shrine';
  }
  if (biome === 'pine_highland') {
    return rng() < 0.6 ? 'campfire_camp' : 'wind_bell_tower';
  }
  if (biome === 'tall_grassland') {
    return rng() < 0.6 ? 'wind_bell_tower' : 'campfire_camp';
  }
  // Meadow
  const r = rng();
  if (r < 0.42) return 'tea_hut';
  if (r < 0.74) return 'campfire_camp';
  return 'wind_bell_tower';
}

function getStructureWidth(kind: StructureKind): number {
  switch (kind) {
    case 'tea_hut':
      return 26;
    case 'lantern_shrine':
      return 18;
    case 'campfire_camp':
      return 18;
    case 'wooden_dock':
      return 24;
    case 'wind_bell_tower':
      return 16;
  }
}

function pickNpcKind(biome: BiomeType, hasBrook: boolean, rng: () => number): NpcKind {
  if (biome === 'spider_lily_valley') {
    return rng() < 0.6 ? 'lantern_girl' : 'wandering_painter';
  }
  if (biome === 'misty_coast') {
    return rng() < 0.55 ? 'marsh_fisher' : 'wandering_bard';
  }
  if (biome === 'wetland_marsh' || (hasBrook && rng() < 0.35)) {
    return 'marsh_fisher';
  }
  if (biome === 'ancient_sanctuary') {
    return rng() < 0.65 ? 'lantern_girl' : 'wandering_bard';
  }
  if (biome === 'bamboo_grove') {
    return rng() < 0.55 ? 'wandering_bard' : 'tea_master';
  }
  if (biome === 'pine_highland') {
    return rng() < 0.55 ? 'wandering_painter' : 'wandering_bard';
  }
  if (biome === 'tall_grassland') {
    return rng() < 0.55 ? 'wandering_painter' : 'lantern_girl';
  }
  const r = rng();
  if (r < 0.38) return 'tea_master';
  if (r < 0.72) return 'wandering_painter';
  return 'lantern_girl';
}

export function generateWorldChunk(
  chunkIndex: number,
  worldSeed: number,
  season: Season
): WorldChunk {
  const startX = chunkIndex * CHUNK_WIDTH;
  const endX = startX + CHUNK_WIDTH;
  const biome = getBiomeAtChunk(chunkIndex, worldSeed);
  const seed = hashInt(chunkIndex * 7919 + worldSeed * 131);
  const rng = createRng(seed);

  // Biome-driven brooks, wetland ponds & misty coastal tides
  let brook: BrookSegment | null = null;
  if (biome === 'misty_coast') {
    const bx = startX + 76 + rng() * 18;
    const bw = 72 + rng() * 22;
    brook = {
      startX: Math.round(bx),
      endX: Math.round(Math.min(endX - 8, bx + bw)),
      surfaceOffset: 1,
      isCoast: true,
    };
  } else {
    const brookChance =
      chunkIndex === 0
        ? 0
        : biome === 'wetland_marsh'
        ? 0.82
        : biome === 'tall_grassland'
        ? 0.1
        : biome === 'bamboo_grove'
        ? 0.46
        : biome === 'pine_highland'
        ? 0.16
        : biome === 'spider_lily_valley'
        ? 0.25
        : 0.3;

    if (rng() < brookChance) {
      const bx = startX + 36 + rng() * 64;
      const bw = biome === 'wetland_marsh' ? 40 + rng() * 34 : 26 + rng() * 24;
      brook = {
        startX: Math.round(bx),
        endX: Math.round(bx + bw),
        surfaceOffset: 1,
      };
    }
  }

  const isInBrook = (x: number) =>
    brook !== null && x >= brook.startX - 5 && x <= brook.endX + 5;

  // Ultra-sparse, lonely interactive structures (stride of 10 chunks, ~48% roll)
  const structures: StructureEntity[] = [];
  const structSlot = ((chunkIndex % 10) + 10) % 10 === 4;
  if (structSlot && rng() < (biome === 'wetland_marsh' || biome === 'misty_coast' ? 0.65 : 0.48)) {
    const kind = pickStructureKind(biome, brook !== null, rng);
    const width = getStructureWidth(kind);
    let sx = Math.round(startX + 32 + rng() * (CHUNK_WIDTH - 64));

    if (kind === 'wooden_dock' && brook) {
      sx = brook.startX + 4;
    } else if (isInBrook(sx) || isInBrook(sx - width * 0.5) || isInBrook(sx + width * 0.5)) {
      sx = brook ? (brook.startX - startX > 48 ? brook.startX - 20 : brook.endX + 20) : sx;
    }

    if (sx > startX + 18 && sx < endX - 18 && (kind === 'wooden_dock' || !isInBrook(sx))) {
      structures.push({
        id: `struct_${chunkIndex}_0`,
        kind,
        name: STRUCTURE_PROFILES[kind].name,
        x: sx,
        width,
      });
    }
  }

  const isNearStructure = (x: number, pad = 6) =>
    structures.some((s) => Math.abs(x - s.x) <= s.width * 0.5 + pad);

  // Ultra-sparse, solitary wanderer NPCs (staggered 12-chunk stride, ~45% roll)
  const npcs: NpcEntity[] = [];
  const npcSlot = ((chunkIndex % 12) + 12) % 12 === 7;
  if (npcSlot && rng() < 0.45) {
    const npcKind = pickNpcKind(biome, brook !== null, rng);
    const profile = NPC_PROFILES[npcKind];
    let nx = Math.round(startX + 28 + rng() * (CHUNK_WIDTH - 56));
    if (npcKind === 'marsh_fisher' && brook) {
      nx = Math.max(startX + 14, brook.startX - 4);
    } else if (isInBrook(nx)) {
      nx = brook ? (brook.startX - startX > 36 ? brook.startX - 10 : brook.endX + 10) : nx;
    }
    if (isNearStructure(nx, 6) && structures[0]) {
      nx = structures[0].x + (structures[0].x < startX + CHUNK_WIDTH * 0.5 ? 28 : -28);
    }
    if (!isInBrook(nx)) {
      npcs.push({
        id: `npc_${chunkIndex}_0`,
        kind: npcKind,
        name: profile.name,
        role: profile.role,
        homeX: nx,
        x: nx,
        facing: rng() < 0.5 ? 1 : -1,
        animPhase: rng() * Math.PI * 2,
      });
    }
  }

  // Fewer, cleaner chunky trees per chunk (tall_grassland is wide open with 0-1 lone tree)
  const trees: TreeEntity[] = [];
  const treeSlots =
    biome === 'tall_grassland'
      ? rng() < 0.45
        ? 1
        : 0
      : biome === 'misty_coast'
      ? 1 + Math.floor(rng() * 2)
      : biome === 'meadow'
      ? 2 + Math.floor(rng() * 2)
      : 2 + Math.floor(rng() * 3);
  for (let i = 0; i < treeSlots; i++) {
    const slotBase = startX + 16 + (i * (CHUNK_WIDTH - 32)) / treeSlots;
    const x = Math.round(slotBase + (rng() - 0.5) * 20);
    if (isInBrook(x) || isNearStructure(x, 6)) continue;

    const rarity = pickRarity(biome, rng);
    const kind = pickTreeKind(biome, rarity, season, rng);
    const baseHeight =
      kind === 'sapling'
        ? 14 + Math.floor(rng() * 6)
        : kind === 'spirit_ancient'
        ? 38 + Math.floor(rng() * 8)
        : rarity === 'rare'
        ? 31 + Math.floor(rng() * 8)
        : 24 + Math.floor(rng() * 11);

    const canopyRadius =
      kind === 'sapling'
        ? 5 + Math.floor(rng() * 3)
        : kind === 'pine' || kind === 'driftwood_pine'
        ? 8 + Math.floor(rng() * 4)
        : Math.round(baseHeight * (0.36 + rng() * 0.1));

    const hasFruit = kind === 'fruit_tree' || (kind === 'oak' && rng() < 0.35);
    const maxHits = baseHeight >= 28 ? 5 : baseHeight >= 20 ? 4 : 3;

    trees.push({
      id: `tree_${chunkIndex}_${i}`,
      x,
      kind,
      rarity,
      height: baseHeight,
      canopyRadius,
      seed: hashInt(seed + i * 97),
      hasFruit,
      fruitCount: hasFruit ? 2 + Math.floor(rng() * 3) : 0,
      swayOffset: rng() * Math.PI * 2,
      hitCount: 0,
      maxHits,
      shakeTimer: 0,
      shakeDir: 1,
      fallState: 'standing',
      fallProgress: 0,
      fallAngle: 0,
      fallAngularVel: 0,
      fallLandingAngle: Math.PI * 0.44,
      fallImpactTriggered: false,
      fallDir: 1,
    });
  }

  // Grass tufts: tall_grassland grows lush, sweeping 6-8px grass nearly as tall as the 8px player!
  const grass: GrassTuft[] = [];
  const grassStepMin = biome === 'tall_grassland' ? 2 : biome === 'misty_coast' ? 9 : 6;
  const grassStepRand = biome === 'tall_grassland' ? 2 : 4;
  for (let gx = startX + 2; gx < endX; gx += grassStepMin + Math.floor(rng() * grassStepRand)) {
    if (brook && gx >= brook.startX - 4 && gx <= brook.endX + 4) continue;
    if (isNearStructure(gx, 0)) continue;
    grass.push({
      x: gx,
      height:
        biome === 'tall_grassland'
          ? 6 + Math.floor(rng() * 3) // 6..8px (player height is ~7-8px)
          : biome === 'wetland_marsh'
          ? 3 + Math.floor(rng() * 4)
          : 2 + Math.floor(rng() * 3),
      blades: biome === 'tall_grassland' ? 2 + Math.floor(rng() * 2) : 1 + Math.floor(rng() * 2),
      phase: biome === 'tall_grassland' ? gx * 0.08 + rng() * 0.4 : rng() * Math.PI * 2,
      tone: Math.floor(rng() * 3),
    });
  }

  // Fewer, cleaner flowers (4 to 8 per chunk; richer in spider_lily_valley & meadow)
  const flowers: FlowerEntity[] = [];
  const flowerCount =
    biome === 'spider_lily_valley'
      ? 8 + Math.floor(rng() * 4)
      : biome === 'meadow'
      ? 5 + Math.floor(rng() * 4)
      : 3 + Math.floor(rng() * 4);
  for (let i = 0; i < flowerCount; i++) {
    const fx = Math.round(startX + 6 + rng() * (CHUNK_WIDTH - 12));
    if (brook && fx >= brook.startX - 2 && fx <= brook.endX + 2) continue;
    if (isNearStructure(fx, 1)) continue;
    const rarity = pickRarity(biome, rng);
    const kind = pickFlowerKind(biome, rarity, season, rng);
    flowers.push({
      id: `flower_${chunkIndex}_${i}`,
      x: fx,
      kind,
      rarity,
      height: kind === 'spider_lily' ? 4 + Math.floor(rng() * 2) : 3 + Math.floor(rng() * 3),
      swayPhase: rng() * Math.PI * 2,
      colorVariant: Math.floor(rng() * 3),
    });
  }

  // Small creatures (1 to 2 per chunk)
  const creatures: CreatureEntity[] = [];
  const creatureCount = 1 + (rng() < 0.65 ? 1 : 0);
  for (let i = 0; i < creatureCount; i++) {
    const rarity = pickRarity(biome, rng);
    const kind = pickCreatureKind(biome, rarity, brook !== null, rng);
    let cx = Math.round(startX + 16 + rng() * (CHUNK_WIDTH - 32));
    let brookBounds: { startX: number; endX: number } | undefined;

    if ((kind === 'frog' || kind === 'koi' || kind === 'white_heron') && brook) {
      if (kind === 'white_heron') {
        cx = rng() < 0.5 ? brook.startX - 2 : brook.endX + 2;
      } else {
        cx = Math.round(brook.startX + 4 + rng() * Math.max(5, brook.endX - brook.startX - 8));
        brookBounds = { startX: brook.startX, endX: brook.endX };
      }
    } else if (kind === 'sea_crab' && brook) {
      cx = rng() < 0.5 ? brook.startX - 4 : brook.endX + 4;
    }

    let perchedTreeX: number | undefined;
    let perchedY: number | undefined;
    if ((kind === 'owl' || kind === 'sparrow' || kind === 'squirrel') && trees.length > 0) {
      const host = trees[Math.floor(rng() * trees.length)];
      if (kind === 'owl' || rng() < 0.4) {
        perchedTreeX = host.x;
        perchedY = Math.round(host.height * 0.55);
        cx = host.x;
      }
    } else if (kind === 'moss_cat' && trees.length > 0) {
      const host = trees[Math.floor(rng() * trees.length)];
      cx = host.x + (rng() < 0.5 ? -5 : 5);
    }

    creatures.push({
      id: `creature_${chunkIndex}_${i}`,
      kind,
      rarity,
      homeX: cx,
      x: cx,
      yOffset:
        kind === 'butterfly' ||
        kind === 'dragonfly' ||
        kind === 'glow_moth' ||
        kind === 'stardust_sprite' ||
        kind === 'sea_gull'
          ? 7 + rng() * 14
          : kind === 'koi'
          ? -1
          : perchedY ?? 0,
      vx: kind === 'koi' ? (rng() < 0.5 ? 4 : -4) : 0,
      vy: 0,
      facing: rng() < 0.5 ? 1 : -1,
      state: kind === 'moss_cat' ? 'rest' : 'idle',
      stateTimer: 1 + rng() * 3,
      animPhase: rng() * Math.PI * 2,
      perchedTreeX,
      perchedY,
      brookBounds,
    });
  }

  return {
    index: chunkIndex,
    biome,
    startX,
    endX,
    trees,
    flowers,
    grass,
    creatures,
    npcs,
    structures,
    brook,
  };
}
