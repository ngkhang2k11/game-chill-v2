export type GameState = 'TITLE_MENU' | 'PLAYING';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type WeatherType =
  | 'sunny'
  | 'shaded'
  | 'rainy'
  | 'rainbow'
  | 'breezy'
  | 'misty'
  | 'meteor_shower';

export type BiomeType =
  | 'meadow'
  | 'tall_grassland'
  | 'bamboo_grove'
  | 'pine_highland'
  | 'wetland_marsh'
  | 'ancient_sanctuary'
  | 'spider_lily_valley'
  | 'misty_coast';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'mythic';

export type TreeKind =
  | 'oak'
  | 'pine'
  | 'birch'
  | 'sapling'
  | 'fruit_tree'
  | 'willow'
  | 'sakura'
  | 'maple'
  | 'bamboo'
  | 'ginkgo'
  | 'lantern_tree'
  | 'crystal_tree'
  | 'mushroom_oak'
  | 'spirit_ancient'
  | 'red_camellia'
  | 'driftwood_pine';

export type FlowerKind =
  | 'daisy'
  | 'bluebell'
  | 'lavender'
  | 'poppy'
  | 'snowdrop'
  | 'chrysanthemum'
  | 'sunflower'
  | 'lantern_bell'
  | 'moon_lotus'
  | 'star_orchid'
  | 'spider_lily'
  | 'sea_thrift';

export type CreatureKind =
  | 'butterfly'
  | 'dragonfly'
  | 'sparrow'
  | 'frog'
  | 'squirrel'
  | 'snail'
  | 'hedgehog'
  | 'rabbit'
  | 'red_fox'
  | 'owl'
  | 'koi'
  | 'white_fawn'
  | 'white_heron'
  | 'glow_moth'
  | 'spirit_fox'
  | 'moss_cat'
  | 'stardust_sprite'
  | 'sea_crab'
  | 'sea_gull';

export interface TreeEntity {
  id: string;
  x: number;
  kind: TreeKind;
  rarity: Rarity;
  height: number;
  canopyRadius: number;
  seed: number;
  hasFruit: boolean;
  fruitCount: number;
  swayOffset: number;
  hitCount: number;
  maxHits: number;
  shakeTimer: number;
  shakeDir: 1 | -1;
  fallState: 'standing' | 'falling' | 'fallen';
  fallProgress: number;
  fallAngle: number;
  fallAngularVel: number;
  fallLandingAngle: number;
  fallImpactTriggered: boolean;
  fallDir: 1 | -1;
}

export interface FlowerEntity {
  id: string;
  x: number;
  kind: FlowerKind;
  rarity: Rarity;
  height: number;
  swayPhase: number;
  colorVariant: number;
}

export interface GrassTuft {
  x: number;
  height: number;
  blades: number;
  phase: number;
  tone: number;
}

export interface BrookSegment {
  startX: number;
  endX: number;
  surfaceOffset: number;
  isCoast?: boolean;
}

export interface CreatureEntity {
  id: string;
  kind: CreatureKind;
  rarity: Rarity;
  homeX: number;
  x: number;
  yOffset: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: 'idle' | 'move' | 'rest' | 'flutter' | 'hop';
  stateTimer: number;
  animPhase: number;
  perchedTreeX?: number;
  perchedY?: number;
  brookBounds?: { startX: number; endX: number };
  startleTimer?: number;
}

export type NpcKind =
  | 'tea_master'
  | 'lantern_girl'
  | 'marsh_fisher'
  | 'wandering_painter'
  | 'wandering_bard';

export interface NpcEntity {
  id: string;
  kind: NpcKind;
  name: string;
  role: string;
  homeX: number;
  x: number;
  facing: 1 | -1;
  animPhase: number;
}

export type StructureKind =
  | 'tea_hut'
  | 'lantern_shrine'
  | 'campfire_camp'
  | 'wooden_dock'
  | 'wind_bell_tower';

export interface StructureEntity {
  id: string;
  kind: StructureKind;
  name: string;
  x: number;
  width: number;
}

export interface StructureInteractionState {
  activated: boolean;
  timesInteracted: number;
  lastActionNote?: string;
}

export interface FloatingLantern {
  x: number;
  y: number;
  vx: number;
  age: number;
  maxAge: number;
  phase: number;
}

export interface SkyLantern {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  phase: number;
  message?: string;
}

export interface CompanionState {
  creatureId: string;
  kind: CreatureKind;
  x: number;
  yOffset: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  animPhase: number;
  remainingTime: number;
  state: 'follow' | 'idle' | 'hop';
}

export interface WorldChunk {
  index: number;
  biome: BiomeType;
  startX: number;
  endX: number;
  trees: TreeEntity[];
  flowers: FlowerEntity[];
  grass: GrassTuft[];
  creatures: CreatureEntity[];
  npcs: NpcEntity[];
  structures: StructureEntity[];
  brook: BrookSegment | null;
}

export type CloudStyle =
  | 'wispy'
  | 'cumulus'
  | 'flat_veil'
  | 'layered_bank'
  | 'horizon_streak';

export interface CloudEntity {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  layer: number; // 0 = ultra-far horizon, 1 = far sky, 2 = mid
  style: CloudStyle;
  opacity: number;
  parallax: number;
  density: number; // shadow strength 0..1
  seed: number;
}

export interface FallingLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  freq: number;
  size: 1 | 2;
  color: string;
  isPetal: boolean;
  isSnow: boolean;
  life: number;
  settled?: boolean;
  settleAge?: number;
}

export interface FallingFruit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  color: string;
  highlight: string;
  age: number;
  settled: boolean;
}

export interface Raindrop {
  x: number;
  y: number;
  length: number;
  speed: number;
}

export interface RainSplash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface WaterRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface Firefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  hue: 'warm' | 'mint' | 'aqua';
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface SparkleMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface SpiritState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  walkCycle: number;
  hopHeight: number;
  hopVel: number;
  glowPulse: number;
  isResting: boolean;
  lanternLit: boolean;
  restTimer: number;
  trail: Array<{ x: number; y: number; age: number; maxAge: number }>;
}

export interface AtmosphereTarget {
  season: Season;
  weather: WeatherType;
  timeOfDay: number; // 0..1 (0=midnight, 0.25=dawn, 0.5=noon, 0.75=dusk)
  autoCycle: boolean;
  cycleSpeed: number; // multiplier: 1 = gentle default
}

export interface AtmosphereVisuals {
  timeOfDay: number;
  sunElevation: number; // -1..1
  nightFactor: number; // 0..1
  sunlightIntensity: number; // 0..1
  cloudCover: number; // 0..1
  rainIntensity: number; // 0..1
  rainbowAlpha: number; // 0..1
  windStrength: number; // 0..1
  starAlpha: number; // 0..1
  fireflyFactor: number; // 0..1
  mistIntensity: number; // 0..1
  auroraAlpha: number; // 0..1
  meteorShowerIntensity: number; // 0..1
}
