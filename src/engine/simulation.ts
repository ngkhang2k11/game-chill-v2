import {
  AtmosphereTarget,
  AtmosphereVisuals,
  BiomeType,
  CloudEntity,
  CloudStyle,
  CompanionState,
  CreatureEntity,
  CreatureKind,
  FallingFruit,
  FallingLeaf,
  Firefly,
  FloatingLantern,
  NpcEntity,
  Raindrop,
  RainSplash,
  Season,
  ShootingStar,
  SkyLantern,
  SparkleMote,
  SpiritState,
  StructureEntity,
  StructureInteractionState,
  TreeEntity,
  WaterRipple,
  WeatherType,
  WorldChunk,
} from '../types/game';
import { NatureAudioEngine } from './audio';
import { JOURNAL_ENTRY_MAP } from './journal';
import { SEASON_PALETTES } from './palettes';
import { LOGICAL_HEIGHT } from './renderer';
import {
  CHUNK_WIDTH,
  findNearestBiomeX,
  generateWorldChunk,
  getBiomeAtWorldX,
  getTerrainY,
} from './worldGen';

export interface InputState {
  left: boolean;
  right: boolean;
  fast: boolean;
  jumpRequested: boolean;
}

const WEATHER_ORDER: WeatherType[] = [
  'sunny',
  'shaded',
  'misty',
  'rainy',
  'rainbow',
  'breezy',
  'meteor_shower',
];
const SEASON_ORDER: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const COMPANION_KINDS: ReadonlySet<CreatureKind> = new Set([
  'moss_cat',
  'red_fox',
  'spirit_fox',
  'rabbit',
  'white_fawn',
]);

export class WorldSimulation {
  public worldSeed = 4219;
  public cameraX = 0;
  public logicalWidth = 242;
  public elapsedTime = 0;

  public spirit: SpiritState = {
    x: 90,
    y: getTerrainY(90),
    vx: 0,
    vy: 0,
    facing: 1,
    walkCycle: 0,
    hopHeight: 0,
    hopVel: 0,
    glowPulse: 0,
    isResting: false,
    lanternLit: false,
    restTimer: 0,
    trail: [],
  };

  public target: AtmosphereTarget = {
    season: 'autumn',
    weather: 'misty',
    timeOfDay: 0.78, // Sorrowful late twilight
    autoCycle: true,
    cycleSpeed: 1,
  };

  public visuals: AtmosphereVisuals = {
    timeOfDay: 0.78,
    sunElevation: -0.15,
    nightFactor: 0.52,
    sunlightIntensity: 0.16,
    cloudCover: 0.58,
    rainIntensity: 0,
    rainbowAlpha: 0,
    windStrength: 0.18,
    starAlpha: 0.25,
    fireflyFactor: 0.4,
    mistIntensity: 0.9,
    auroraAlpha: 0,
    meteorShowerIntensity: 0,
  };

  public chunks: Map<number, WorldChunk> = new Map();
  public clouds: CloudEntity[] = [];
  public leaves: FallingLeaf[] = [];
  public fruits: FallingFruit[] = [];
  public raindrops: Raindrop[] = [];
  public splashes: RainSplash[] = [];
  public waterRipples: WaterRipple[] = [];
  public fireflies: Firefly[] = [];
  public shootingStars: ShootingStar[] = [];
  public sparkles: SparkleMote[] = [];
  public floatingLanterns: FloatingLantern[] = [];
  public skyLanterns: SkyLantern[] = [];
  public companion: CompanionState | null = null;
  public structureStates: Map<string, StructureInteractionState> = new Map();
  public externalMistBoost = 0;

  private stepAudioTimer = 0;
  private waterRippleTimer = 0;
  private leafSpawnTimer = 0;
  private fruitSpawnTimer = 1.5;
  private shootingStarTimer = 3.5;
  private sparkleTimer = 0;
  private structureAmbientTimer = 0;
  private weatherAutoTimer = 36;
  private calmBondTimer = 0;
  private lastDayIndex = 0;
  private dayCounter = 0;

  constructor() {
    this.initClouds();
    this.initFireflies();
    this.ensureChunksAround(this.spirit.x);
    this.cameraX = this.spirit.x - this.logicalWidth * 0.42;
  }

  private initClouds(): void {
    this.clouds = [];
    const farStyles: CloudStyle[] = ['horizon_streak', 'flat_veil', 'wispy', 'layered_bank'];
    const midStyles: CloudStyle[] = ['wispy', 'layered_bank', 'cumulus', 'flat_veil'];

    // Layer 0: ultra-distant horizon streaks & faint cloud veils
    for (let i = 0; i < 4; i++) {
      this.clouds.push({
        x: i * 95 + Math.random() * 28,
        y: 30 + Math.random() * 26,
        width: 34 + Math.random() * 26,
        height: 4 + Math.random() * 3,
        speed: 0.45 + Math.random() * 0.45,
        layer: 0,
        style: farStyles[i % farStyles.length],
        opacity: 0.28 + Math.random() * 0.16,
        parallax: 0.025 + Math.random() * 0.025,
        density: 0.35 + Math.random() * 0.2,
        seed: i * 31 + 7,
      });
    }

    // Layer 1: high distant sky clouds
    for (let i = 0; i < 3; i++) {
      this.clouds.push({
        x: i * 115 + 30 + Math.random() * 32,
        y: 10 + Math.random() * 22,
        width: 26 + Math.random() * 20,
        height: 6 + Math.random() * 3,
        speed: 0.95 + Math.random() * 0.75,
        layer: 1,
        style: i === 1 ? 'wispy' : 'layered_bank',
        opacity: 0.44 + Math.random() * 0.18,
        parallax: 0.065 + Math.random() * 0.04,
        density: 0.5 + Math.random() * 0.25,
        seed: i * 47 + 13,
      });
    }

    // Layer 2: mid drifting clouds (still soft & atmospheric)
    for (let i = 0; i < 3; i++) {
      this.clouds.push({
        x: i * 105 + 15 + Math.random() * 30,
        y: 17 + Math.random() * 19,
        width: 24 + Math.random() * 18,
        height: 6 + Math.random() * 4,
        speed: 1.7 + Math.random() * 1.1,
        layer: 2,
        style: midStyles[i % midStyles.length],
        opacity: 0.62 + Math.random() * 0.2,
        parallax: 0.14 + Math.random() * 0.06,
        density: 0.65 + Math.random() * 0.35,
        seed: i * 59 + 19,
      });
    }
  }

  private initFireflies(): void {
    this.fireflies = [];
    const hues: Array<'warm' | 'mint' | 'aqua'> = ['warm', 'warm', 'mint', 'aqua'];
    for (let i = 0; i < 16; i++) {
      const bx = this.spirit.x - 110 + Math.random() * 280;
      const by = getTerrainY(bx) - 5 - Math.random() * 22;
      this.fireflies.push({
        x: bx,
        y: by,
        baseX: bx,
        baseY: by,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.0,
        hue: hues[i % hues.length],
      });
    }
  }

  public getCurrentBiome(): BiomeType {
    return getBiomeAtWorldX(this.spirit.x, this.worldSeed);
  }

  public jumpToBiome(biome: BiomeType): void {
    const targetX = findNearestBiomeX(biome, this.spirit.x, this.worldSeed);
    this.spirit.x = targetX;
    this.spirit.y = getTerrainY(targetX);
    this.spirit.vx = 0;
    this.spirit.isResting = false;
    this.spirit.restTimer = 0;
    this.spirit.trail = [];
    if (this.companion) {
      this.companion.x = targetX - this.spirit.facing * 12;
    }
    this.cameraX = targetX - this.logicalWidth * 0.42;
    this.ensureChunksAround(targetX);
  }

  public toggleRest(audio?: NatureAudioEngine): boolean {
    this.spirit.isResting = !this.spirit.isResting;
    this.spirit.restTimer = 0;
    if (this.spirit.isResting) {
      this.spirit.vx = 0;
    }
    audio?.playRestToggle(this.spirit.isResting);
    return this.spirit.isResting;
  }

  public toggleLantern(audio?: NatureAudioEngine): boolean {
    this.spirit.lanternLit = !this.spirit.lanternLit;
    audio?.playRestToggle(this.spirit.lanternLit);
    return this.spirit.lanternLit;
  }

  public launchSkyLantern(message?: string, audio?: NatureAudioEngine): void {
    const gy = getTerrainY(this.spirit.x);
    this.skyLanterns.push({
      id: `skylantern_${Math.round(this.elapsedTime * 1000)}_${Math.floor(Math.random() * 1000)}`,
      x: this.spirit.x + this.spirit.facing * 3,
      y: gy - 10,
      vx: (Math.random() - 0.5) * 2.5,
      vy: -5.4 - Math.random() * 1.8,
      age: 0,
      maxAge: 34,
      phase: Math.random() * Math.PI * 2,
      message,
    });
    for (let i = 0; i < 10; i++) {
      this.sparkles.push({
        x: this.spirit.x + (Math.random() - 0.5) * 10,
        y: gy - 10 - Math.random() * 6,
        vx: (Math.random() - 0.5) * 6,
        vy: -8 - Math.random() * 7,
        age: 0,
        maxAge: 1.2 + Math.random() * 0.5,
        color: '#fef08a',
      });
    }
    audio?.playSkyLanternChime();
  }

  public collectNearbyDiscoveries(): string[] {
    const found: string[] = [];
    const biome = this.getCurrentBiome();
    const biomeKey = `biome:${biome}`;
    if (JOURNAL_ENTRY_MAP[biomeKey]) found.push(biomeKey);

    for (const chunk of this.chunks.values()) {
      for (const npc of chunk.npcs) {
        if (Math.abs(npc.x - this.spirit.x) <= 68) {
          const key = `npc:${npc.kind}`;
          if (JOURNAL_ENTRY_MAP[key]) found.push(key);
        }
      }
      for (const tree of chunk.trees) {
        if (Math.abs(tree.x - this.spirit.x) <= 64) {
          const key = `flora:${tree.kind}`;
          if (JOURNAL_ENTRY_MAP[key]) found.push(key);
        }
      }
      for (const flower of chunk.flowers) {
        if (Math.abs(flower.x - this.spirit.x) <= 58) {
          const key = `flora:${flower.kind}`;
          if (JOURNAL_ENTRY_MAP[key]) found.push(key);
        }
      }
      for (const creature of chunk.creatures) {
        if (Math.abs(creature.x - this.spirit.x) <= 64) {
          const key = `creature:${creature.kind}`;
          if (JOURNAL_ENTRY_MAP[key]) found.push(key);
        }
      }
    }
    return found;
  }

  public setSeason(season: Season): void {
    if (this.target.season === season) return;
    this.target.season = season;
    this.chunks.clear();
    this.ensureChunksAround(this.spirit.x);
  }

  public ensureChunksAround(centerX: number): void {
    const centerChunk = Math.floor(centerX / CHUNK_WIDTH);
    for (let c = centerChunk - 2; c <= centerChunk + 2; c++) {
      if (!this.chunks.has(c)) {
        this.chunks.set(c, generateWorldChunk(c, this.worldSeed, this.target.season));
      }
    }
    // Prune far chunks to keep memory light
    for (const key of this.chunks.keys()) {
      if (Math.abs(key - centerChunk) > 4) {
        this.chunks.delete(key);
      }
    }
  }

  public getActiveChunks(): WorldChunk[] {
    return Array.from(this.chunks.values());
  }

  public getStructureState(id: string): StructureInteractionState {
    return (
      this.structureStates.get(id) ?? {
        activated: false,
        timesInteracted: 0,
      }
    );
  }

  public getNearestInteractable():
    | { kind: 'npc'; npc: NpcEntity; dist: number }
    | { kind: 'structure'; structure: StructureEntity; dist: number }
    | null {
    let bestNpc: { npc: NpcEntity; dist: number } | null = null;
    let bestStructure: { structure: StructureEntity; dist: number } | null = null;

    for (const chunk of this.chunks.values()) {
      for (const npc of chunk.npcs) {
        const d = Math.abs(npc.x - this.spirit.x);
        if (d <= 20 && (!bestNpc || d < bestNpc.dist)) {
          bestNpc = { npc, dist: d };
        }
      }
      for (const s of chunk.structures) {
        const d = Math.abs(s.x - this.spirit.x);
        const reach = Math.max(20, s.width * 0.72);
        if (d <= reach && (!bestStructure || d < bestStructure.dist)) {
          bestStructure = { structure: s, dist: d };
        }
      }
    }

    if (bestNpc && bestStructure) {
      return bestNpc.dist <= bestStructure.dist + 2
        ? { kind: 'npc', ...bestNpc }
        : { kind: 'structure', ...bestStructure };
    }
    if (bestNpc) return { kind: 'npc', ...bestNpc };
    if (bestStructure) return { kind: 'structure', ...bestStructure };
    return null;
  }

  public performStructureAction(
    structure: StructureEntity,
    actionId: string,
    audio: NatureAudioEngine
  ): string {
    const prev = this.getStructureState(structure.id);
    const sy = getTerrainY(structure.x);
    let note = '';
    let nextActivated = prev.activated;

    if (structure.kind === 'tea_hut') {
      if (actionId === 'brew_tea') {
        nextActivated = true;
        audio.playStructureChime('warm');
        for (let i = 0; i < 8; i++) {
          this.sparkles.push({
            x: structure.x + (Math.random() - 0.5) * 12,
            y: sy - 6 - Math.random() * 6,
            vx: (Math.random() - 0.5) * 5,
            vy: -7 - Math.random() * 6,
            age: 0,
            maxAge: 1.2 + Math.random() * 0.6,
            color: '#fef3c7',
          });
        }
        note = 'Hương trà sen ấm áp tỏa nhẹ dưới mái hiên gỗ.';
      } else if (actionId === 'invite_breeze') {
        this.target.weather = 'breezy';
        audio.playStructureChime('bell');
        note = 'Cơn gió mát vừa ùa qua hiên trà quán, lá rừng khẽ xào xạc.';
      }
    } else if (structure.kind === 'lantern_shrine') {
      if (actionId === 'light_lanterns') {
        nextActivated = !prev.activated || prev.timesInteracted === 0 ? true : true;
        audio.playStructureChime('warm');
        for (let i = 0; i < 12; i++) {
          this.sparkles.push({
            x: structure.x + (Math.random() - 0.5) * 14,
            y: sy - 5 - Math.random() * 12,
            vx: (Math.random() - 0.5) * 7,
            vy: -8 - Math.random() * 8,
            age: 0,
            maxAge: 1.3 + Math.random() * 0.6,
            color: '#fde047',
          });
        }
        note = 'Ánh đèn đá bừng sáng ấm áp, soi dịu một góc rừng cổ.';
      } else if (actionId === 'wish_sky') {
        nextActivated = true;
        audio.playStructureChime('bell');
        if (this.visuals.nightFactor > 0.35) {
          for (let i = 0; i < 3; i++) {
            this.shootingStars.push({
              x: 40 + Math.random() * (this.logicalWidth - 80),
              y: 12 + Math.random() * 28,
              vx: (Math.random() < 0.5 ? 1 : -1) * (135 + Math.random() * 45),
              vy: 42 + Math.random() * 24,
              life: -i * 0.25,
              maxLife: 0.9,
            });
          }
          note = 'Ba vệt sao băng vừa lướt ngang bầu trời đêm theo điều ước của bạn.';
        } else {
          this.target.weather = 'rainbow';
          note = 'Một dải cầu vồng dịu nhẹ vừa hiện lên trên nền trời.';
        }
      }
    } else if (structure.kind === 'campfire_camp') {
      if (actionId === 'stoke_fire') {
        nextActivated = true;
        audio.playStructureChime('warm');
        for (let i = 0; i < 14; i++) {
          this.sparkles.push({
            x: structure.x + (Math.random() - 0.5) * 6,
            y: sy - 3 - Math.random() * 4,
            vx: (Math.random() - 0.5) * 8,
            vy: -12 - Math.random() * 10,
            age: 0,
            maxAge: 1.1 + Math.random() * 0.7,
            color: i % 2 === 0 ? '#fb923c' : '#fef08a',
          });
        }
        note = 'Than hồng bùng lên tí tách, hơi ấm lan khắp khoảng đất trống.';
      } else {
        nextActivated = true;
        audio.playStructureChime('warm');
        note = 'Ngồi lặng bên bếp lửa, nghe tiếng củi khô nổ khẽ thật bình yên.';
      }
    } else if (structure.kind === 'wooden_dock') {
      if (actionId === 'launch_lantern') {
        nextActivated = true;
        audio.playStructureChime('water');
        this.floatingLanterns.push({
          x: structure.x + 8,
          y: sy + 1,
          vx: 3.5 + Math.random() * 2.5,
          age: 0,
          maxAge: 26,
          phase: Math.random() * Math.PI * 2,
        });
        this.waterRipples.push({
          x: structure.x + 8,
          y: sy + 1,
          age: 0,
          maxAge: 0.9,
        });
        note = 'Đèn hoa đăng nhẹ nhàng trôi trên mặt nước lấp lánh.';
      } else {
        audio.playStructureChime('water');
        for (let i = 0; i < 3; i++) {
          this.waterRipples.push({
            x: structure.x + 5 + i * 4,
            y: sy + 1,
            age: -i * 0.14,
            maxAge: 0.85,
          });
        }
        note = 'Vòng sóng nhỏ lan tỏa trên mặt nước mát lành.';
      }
    } else if (structure.kind === 'wind_bell_tower') {
      if (actionId === 'ring_bell') {
        nextActivated = true;
        audio.playStructureChime('bell');
        for (let i = 0; i < 10; i++) {
          this.sparkles.push({
            x: structure.x + (Math.random() - 0.5) * 10,
            y: sy - 18 - Math.random() * 6,
            vx: (Math.random() - 0.5) * 10,
            vy: -5 - Math.random() * 6,
            age: 0,
            maxAge: 1.1,
            color: '#bae6fd',
          });
        }
        note = 'Tiếng chuông gió trong trẻo ngân vang theo từng đợt gió.';
      } else if (actionId === 'shift_season') {
        audio.playStructureChime('bell');
        const idx = SEASON_ORDER.indexOf(this.target.season);
        const nextSeason = SEASON_ORDER[(idx + 1) % SEASON_ORDER.length];
        this.setSeason(nextSeason);
        const labels: Record<Season, string> = {
          spring: 'Mùa Xuân',
          summer: 'Mùa Hạ',
          autumn: 'Mùa Thu',
          winter: 'Mùa Đông',
        };
        note = `Chong chóng xoay nhẹ, mời ${labels[nextSeason]} ghé thăm khu rừng.`;
      }
    }

    this.structureStates.set(structure.id, {
      activated: nextActivated,
      timesInteracted: prev.timesInteracted + 1,
      lastActionNote: note,
    });
    return note;
  }

  public triggerNpcEffect(
    npc: NpcEntity,
    effect: 'play_bard_melody' | 'gift_sparkles' | 'shift_breeze' | undefined,
    audio: NatureAudioEngine
  ): void {
    if (!effect) return;
    if (effect === 'play_bard_melody') {
      audio.playBardMelody();
      const ny = getTerrainY(npc.x);
      for (let i = 0; i < 8; i++) {
        this.sparkles.push({
          x: npc.x + (Math.random() - 0.5) * 10,
          y: ny - 8 - Math.random() * 6,
          vx: (Math.random() - 0.5) * 6,
          vy: -6 - Math.random() * 5,
          age: 0,
          maxAge: 1.3,
          color: '#a7f3d0',
        });
      }
    } else if (effect === 'gift_sparkles') {
      audio.playWonderChime();
      const ny = getTerrainY(this.spirit.x);
      for (let i = 0; i < 10; i++) {
        this.sparkles.push({
          x: this.spirit.x + (Math.random() - 0.5) * 12,
          y: ny - 6 - Math.random() * 8,
          vx: (Math.random() - 0.5) * 7,
          vy: -7 - Math.random() * 6,
          age: 0,
          maxAge: 1.2,
          color: '#fef08a',
        });
      }
    } else if (effect === 'shift_breeze') {
      this.target.weather = 'breezy';
      audio.playStructureChime('bell');
    }
  }

  public step(
    rawDt: number,
    input: InputState,
    audio: NatureAudioEngine,
    isPlaying: boolean
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsedTime += dt;

    this.updateAtmosphere(dt);
    this.updateSpirit(dt, input, audio, isPlaying);
    this.ensureChunksAround(this.spirit.x);
    this.updateClouds(dt);
    this.updateTrees(dt, audio);
    this.updateCreatures(dt, audio, isPlaying);
    this.updateCompanion(dt, audio, isPlaying);
    this.updateNpcsAndStructures(dt);
    this.updateFloatingLanterns(dt);
    this.updateSkyLanterns(dt);
    this.updateLeaves(dt);
    this.updateFruits(dt);
    this.updateRain(dt);
    this.updateWaterRipples(dt);
    this.updateFireflies(dt);
    this.updateShootingStars(dt);
    this.updateSparkles(dt);

    audio.update(dt, this.elapsedTime, this.visuals, this.target.season, this.getCurrentBiome());
  }

  public handleCanvasClick(
    worldX: number,
    worldY: number,
    audio: NatureAudioEngine
  ): 'creature' | 'tree' | null {
    // 1. Check creatures first (smaller targets)
    for (const chunk of this.chunks.values()) {
      for (const c of chunk.creatures) {
        const cy = getTerrainY(c.x) - c.yOffset - 3;
        if (Math.abs(worldX - c.x) <= 10 && Math.abs(worldY - cy) <= 10) {
          this.startleCreature(c, worldX, audio);
          return 'creature';
        }
      }
    }

    // 2. Check standing trees
    for (const chunk of this.chunks.values()) {
      for (const tree of chunk.trees) {
        if (tree.fallState !== 'standing') continue;
        const gy = getTerrainY(tree.x);
        const hitHalfW = Math.max(8, tree.canopyRadius + 3);
        if (
          Math.abs(worldX - tree.x) <= hitHalfW &&
          worldY >= gy - tree.height - 6 &&
          worldY <= gy + 4
        ) {
          this.hitTree(tree, worldX, audio);
          return 'tree';
        }
      }
    }

    return null;
  }

  private startleCreature(
    c: CreatureEntity,
    sourceX: number,
    audio: NatureAudioEngine
  ): void {
    const away: 1 | -1 = c.x >= sourceX ? 1 : -1;
    c.facing = away;
    c.startleTimer = 1.6;
    c.stateTimer = 1.4;

    const isAirborne =
      c.kind === 'butterfly' ||
      c.kind === 'dragonfly' ||
      c.kind === 'glow_moth' ||
      c.kind === 'stardust_sprite' ||
      c.kind === 'white_heron' ||
      c.kind === 'sparrow' ||
      c.kind === 'owl';

    audio.playStartleSound(isAirborne);

    const cy = getTerrainY(c.x) - c.yOffset - 4;
    for (let i = 0; i < 5; i++) {
      this.sparkles.push({
        x: c.x + (Math.random() - 0.5) * 6,
        y: cy + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 16 + away * 8,
        vy: -10 - Math.random() * 10,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
        color: '#fef3c7',
      });
    }

    if (c.kind === 'white_heron') {
      c.state = 'flutter';
      c.vx = away * 40;
      c.vy = 24;
      c.stateTimer = 4;
      return;
    }

    if (c.kind === 'koi') {
      c.vx = away * 18;
      this.waterRipples.push({
        x: c.x,
        y: getTerrainY(c.x) + 1,
        age: 0,
        maxAge: 0.85,
      });
      return;
    }

    if (
      c.kind === 'butterfly' ||
      c.kind === 'dragonfly' ||
      c.kind === 'glow_moth' ||
      c.kind === 'stardust_sprite'
    ) {
      c.state = 'flutter';
      c.vx = away * 34;
      c.vy = 14;
      return;
    }

    if (c.perchedTreeX !== undefined) {
      c.perchedTreeX = undefined;
      c.perchedY = undefined;
      c.state = c.kind === 'squirrel' ? 'hop' : 'flutter';
      c.vx = away * (c.kind === 'squirrel' ? 24 : 34);
      c.vy = c.kind === 'squirrel' ? 22 : 20;
      return;
    }

    if (c.kind === 'moss_cat') {
      c.state = 'hop';
      c.vx = away * 14;
      c.vy = 18;
      return;
    }

    c.state = 'hop';
    c.vx = away * (c.kind === 'snail' ? 6 : 36);
    c.vy = c.kind === 'snail' ? 8 : 24;
  }

  private getTreeLeafColors(tree: TreeEntity): string[] {
    const pal = SEASON_PALETTES[this.target.season];
    if (tree.kind === 'sakura') {
      return this.target.season === 'winter'
        ? ['#dbeafe', '#e2e8f0']
        : ['#f9a8d4', '#fbcfe8', '#cc6e8f'];
    }
    if (tree.kind === 'maple') {
      return this.target.season === 'autumn'
        ? ['#d9482b', '#ff8b42', '#9c281b']
        : pal.leafDropColors;
    }
    if (tree.kind === 'ginkgo') {
      return this.target.season === 'autumn'
        ? ['#eab308', '#fef08a', '#a16207']
        : pal.leafDropColors;
    }
    if (tree.kind === 'mushroom_oak' || tree.kind === 'crystal_tree') {
      return ['#5eead4', '#9ef7f2', '#3b8c6e'];
    }
    return pal.leafDropColors;
  }

  private hitTree(tree: TreeEntity, clickX: number, audio: NatureAudioEngine): void {
    tree.hitCount += 1;
    tree.shakeTimer = 0.42;
    tree.shakeDir = clickX >= tree.x ? -1 : 1;

    const isBreaking = tree.hitCount >= tree.maxHits;
    audio.playTreeTap(isBreaking);

    const gy = getTerrainY(tree.x);
    const colors = this.getTreeLeafColors(tree);
    const leafBurst = isBreaking ? 22 : 7 + tree.hitCount * 2;
    const canopyCenterY = gy - tree.height + Math.round(tree.canopyRadius * 0.55);

    for (let i = 0; i < leafBurst; i++) {
      const lx = tree.x + (Math.random() - 0.5) * Math.max(8, tree.canopyRadius * 1.6);
      const rawLy = canopyCenterY + (Math.random() - 0.5) * Math.max(6, tree.canopyRadius * 1.2);
      const ly = Math.min(rawLy, getTerrainY(lx) - 3);
      this.leaves.push({
        x: lx,
        y: ly,
        vx: (Math.random() - 0.5) * 24 + this.visuals.windStrength * 10,
        vy: 8 + Math.random() * 13,
        phase: Math.random() * Math.PI * 2,
        freq: 2.2 + Math.random() * 2.0,
        size: Math.random() < 0.35 ? 2 : 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        isPetal: tree.kind === 'sakura',
        isSnow: this.target.season === 'winter' && Math.random() < 0.45,
        life: 0,
      });
    }

    // Drop fruits if tree bears fruit
    if (tree.hasFruit && this.target.season !== 'winter' && (isBreaking || Math.random() < 0.75)) {
      const pal = SEASON_PALETTES[this.target.season];
      const fc = pal.fruitColors[Math.floor(Math.random() * pal.fruitColors.length)];
      const dropCount = isBreaking ? 2 : 1;
      for (let f = 0; f < dropCount; f++) {
        const fx = tree.x + (Math.random() - 0.5) * Math.max(4, tree.canopyRadius);
        const fy = Math.min(canopyCenterY, getTerrainY(fx) - 3);
        this.fruits.push({
          x: fx,
          y: fy,
          vx: (Math.random() - 0.5) * 14,
          vy: 4,
          bounces: 0,
          color: fc.body,
          highlight: fc.highlight,
          age: 0,
          settled: false,
        });
      }
    }

    // Startle any creature perched on this tree
    for (const chunk of this.chunks.values()) {
      for (const c of chunk.creatures) {
        if (c.perchedTreeX === tree.x) {
          this.startleCreature(c, tree.x, audio);
        }
      }
    }

    if (isBreaking) {
      tree.fallState = 'falling';
      tree.fallProgress = 0;
      tree.fallAngle = 0;
      tree.fallAngularVel = 0.28;
      tree.fallImpactTriggered = false;
      tree.fallDir = clickX <= tree.x ? 1 : -1;
      tree.fallLandingAngle = this.computeTreeLandingAngle(tree);
    }
  }

  private computeTreeLandingAngle(tree: TreeEntity): number {
    const baseGy = getTerrainY(tree.x);
    const pivotY = baseGy - 2;
    const r = tree.canopyRadius;
    const localCanopyY = 2 - tree.height + Math.round(r * 0.45);

    const hitsTerrainAt = (theta: number): boolean => {
      const angle = tree.fallDir * theta;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const toWorld = (lx: number, ly: number) => ({
        wx: tree.x + lx * cosA - ly * sinA,
        wy: pivotY + lx * sinA + ly * cosA,
      });

      // 1. Check trunk points
      const trunkSamples = [0.35, 0.62];
      for (const frac of trunkSamples) {
        const pt = toWorld(0, 2 - tree.height * frac);
        if (pt.wy + 1 >= getTerrainY(pt.wx)) {
          return true;
        }
      }

      // 2. Check canopy collision by tree kind
      if (tree.kind === 'bamboo') {
        for (const bx of [-2, 2]) {
          for (const frac of [0.55, 0.92]) {
            const pt = toWorld(bx, 2 - tree.height * frac);
            if (pt.wy >= getTerrainY(pt.wx) - 1) return true;
          }
        }
        return false;
      }

      if (tree.kind === 'pine') {
        const tiers = 3;
        for (let t = 0; t < tiers; t++) {
          const tierY = 2 - tree.height + t * Math.round((tree.height * 0.56) / tiers);
          const tierW = Math.round(r * (0.5 + t * 0.24));
          const tierH = Math.round(tree.height * 0.25);
          for (const side of [-1, 1]) {
            const corner = toWorld(side * tierW, tierY + tierH);
            if (corner.wy >= getTerrainY(corner.wx) - 1) return true;
          }
        }
        const tip = toWorld(0, 2 - tree.height);
        return tip.wy >= getTerrainY(tip.wx) - 1;
      }

      if (tree.kind === 'willow') {
        const c = toWorld(0, localCanopyY);
        const rx = r;
        const ry = Math.round(r * 0.72);
        const downExtent = Math.hypot(rx * sinA, ry * cosA);
        return c.wy + downExtent >= getTerrainY(c.wx) - 1;
      }

      const clusters =
        tree.kind === 'sapling'
          ? [{ dx: 0, dy: 0, rad: r }]
          : [
              { dx: -Math.round(r * 0.4), dy: 1, rad: Math.round(r * 0.72) },
              { dx: Math.round(r * 0.4), dy: 2, rad: Math.round(r * 0.68) },
              { dx: 0, dy: -Math.round(r * 0.2), rad: Math.round(r * 0.86) },
            ];

      for (const cl of clusters) {
        const c = toWorld(cl.dx, localCanopyY + cl.dy + 1);
        const rx = cl.rad;
        const ry = Math.round(cl.rad * 0.78);
        const downExtent = Math.hypot(rx * sinA, ry * cosA);
        if (
          c.wy + downExtent >= getTerrainY(c.wx) - 1 ||
          c.wy + downExtent >= getTerrainY(c.wx + tree.fallDir * Math.max(2, Math.round(rx * 0.5))) - 1
        ) {
          return true;
        }
      }
      return false;
    };

    for (let theta = 0.25; theta <= Math.PI * 0.52; theta += 0.025) {
      if (hitsTerrainAt(theta)) {
        return Math.max(0.5, theta - 0.02);
      }
    }
    return Math.PI * 0.48;
  }

  private updateTrees(dt: number, audio: NatureAudioEngine): void {
    for (const chunk of this.chunks.values()) {
      for (const tree of chunk.trees) {
        if (tree.shakeTimer > 0) {
          tree.shakeTimer = Math.max(0, tree.shakeTimer - dt);
        }
        if (tree.fallState === 'falling') {
          const gravityTorque = 4.8 * Math.sin(Math.max(0.2, tree.fallAngle));
          tree.fallAngularVel += gravityTorque * dt;
          tree.fallAngle += tree.fallAngularVel * dt;

          if (tree.fallAngle >= tree.fallLandingAngle) {
            tree.fallAngle = tree.fallLandingAngle;

            if (!tree.fallImpactTriggered) {
              tree.fallImpactTriggered = true;
              audio.playTreeFallThud();

              const baseGy = getTerrainY(tree.x);
              const pivotY = baseGy - 2;
              const angle = tree.fallDir * tree.fallAngle;
              const localCanopyDist = tree.height - Math.round(tree.canopyRadius * 0.5);
              const canopyWorldX = tree.x + localCanopyDist * Math.sin(angle);
              const canopyWorldY = pivotY - localCanopyDist * Math.cos(angle);
              const colors = this.getTreeLeafColors(tree);

              for (let i = 0; i < 14; i++) {
                const lx = canopyWorldX + (Math.random() - 0.5) * Math.max(8, tree.canopyRadius * 1.4);
                const groundLimit = getTerrainY(lx) - 3;
                const ly = Math.min(canopyWorldY - Math.random() * 4, groundLimit);
                this.leaves.push({
                  x: lx,
                  y: ly,
                  vx: (Math.random() - 0.5) * 20 + tree.fallDir * 8,
                  vy: 4 + Math.random() * 8,
                  phase: Math.random() * Math.PI * 2,
                  freq: 2.2 + Math.random() * 1.8,
                  size: Math.random() < 0.35 ? 2 : 1,
                  color: colors[Math.floor(Math.random() * colors.length)],
                  isPetal: tree.kind === 'sakura',
                  isSnow: this.target.season === 'winter' && Math.random() < 0.45,
                  life: 0,
                });
              }

              for (let i = 0; i < 10; i++) {
                const sx = canopyWorldX + (Math.random() - 0.5) * 16;
                this.sparkles.push({
                  x: sx,
                  y: Math.min(canopyWorldY, getTerrainY(sx) - 2) - Math.random() * 4,
                  vx: (Math.random() - 0.5) * 18,
                  vy: -8 - Math.random() * 10,
                  age: 0,
                  maxAge: 0.6 + Math.random() * 0.4,
                  color: colors[Math.floor(Math.random() * colors.length)],
                });
              }
            }

            if (tree.fallAngularVel > 0.85) {
              tree.fallAngularVel = -tree.fallAngularVel * 0.26;
            } else {
              tree.fallAngularVel = 0;
              tree.fallProgress = 1;
              tree.fallState = 'fallen';
            }
          } else {
            tree.fallProgress = Math.min(1, tree.fallAngle / Math.max(0.1, tree.fallLandingAngle));
          }
        }
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    if (this.target.autoCycle) {
      // 1 full day = ~160 seconds at 1x speed
      const deltaDay = (dt / 160) * this.target.cycleSpeed;
      const prev = this.target.timeOfDay;
      this.target.timeOfDay = (this.target.timeOfDay + deltaDay) % 1;
      if (this.target.timeOfDay < prev) {
        this.dayCounter += 1;
        // Gently advance season every 2 full days in autoCycle
        if (this.dayCounter - this.lastDayIndex >= 2) {
          this.lastDayIndex = this.dayCounter;
          const idx = SEASON_ORDER.indexOf(this.target.season);
          this.setSeason(SEASON_ORDER[(idx + 1) % SEASON_ORDER.length]);
        }
      }

      // Gently shift weather every ~36-50 seconds
      this.weatherAutoTimer -= dt * this.target.cycleSpeed;
      if (this.weatherAutoTimer <= 0) {
        this.weatherAutoTimer = 34 + Math.random() * 20;
        const currIdx = WEATHER_ORDER.indexOf(this.target.weather);
        if (this.target.weather === 'rainy') {
          // Rain naturally clears into rainbow!
          this.target.weather = 'rainbow';
        } else if (this.target.weather === 'rainbow') {
          this.target.weather = 'sunny';
        } else {
          const nextPick = WEATHER_ORDER[(currIdx + 1 + Math.floor(Math.random() * 2)) % WEATHER_ORDER.length];
          this.target.weather = nextPick;
        }
      }
    }

    this.visuals.timeOfDay = this.target.timeOfDay;

    // Calculate sun elevation & night factor from timeOfDay (0=midnight, 0.5=noon)
    const angle = (this.visuals.timeOfDay - 0.25) * Math.PI * 2;
    const elev = Math.sin(angle); // +1 at noon, -1 at midnight
    this.visuals.sunElevation = elev;
    const night = Math.max(0, Math.min(1, (-elev + 0.15) / 0.55));
    this.visuals.nightFactor = night;

    // Target weather parameters
    let targetCloud = 0.25;
    let targetRain = 0;
    let targetRainbow = 0;
    let targetWind = 0.24;
    let targetMist = 0;
    let targetMeteor = 0;

    switch (this.target.weather) {
      case 'sunny':
        targetCloud = 0.22;
        targetRain = 0;
        targetRainbow = 0;
        targetWind = 0.2;
        break;
      case 'shaded':
        targetCloud = 0.72;
        targetRain = 0;
        targetRainbow = 0;
        targetWind = 0.35;
        break;
      case 'misty':
        targetCloud = 0.56;
        targetRain = 0;
        targetRainbow = 0;
        targetWind = 0.14;
        targetMist = 1.0;
        break;
      case 'rainy':
        targetCloud = 0.88;
        targetRain = 1.0;
        targetRainbow = 0;
        targetWind = 0.58;
        targetMist = 0.22;
        break;
      case 'rainbow':
        targetCloud = 0.36;
        targetRain = 0;
        targetRainbow = night < 0.5 ? 1.0 : 0.25;
        targetWind = 0.28;
        break;
      case 'breezy':
        targetCloud = 0.42;
        targetRain = 0;
        targetRainbow = 0;
        targetWind = 0.88;
        break;
      case 'meteor_shower':
        targetCloud = 0.14;
        targetRain = 0;
        targetRainbow = 0;
        targetWind = 0.18;
        targetMist = 0.12;
        targetMeteor = 1.0;
        break;
    }

    // Coastal mist gently curls over Misty Coast shoreline
    if (this.getCurrentBiome() === 'misty_coast') {
      targetMist = Math.max(targetMist, 0.48);
    }
    if (this.externalMistBoost > 0) {
      targetMist = Math.min(1.0, targetMist + this.externalMistBoost);
    }

    // Subtle natural morning dew mist near dawn when calm
    const t = this.visuals.timeOfDay;
    if (t >= 0.19 && t <= 0.34 && targetWind < 0.5) {
      const dawnBell = Math.sin(((t - 0.19) / 0.15) * Math.PI);
      targetMist = Math.max(targetMist, dawnBell * 0.38);
    }

    const lerpRate = Math.min(1, dt * 1.1);
    this.visuals.cloudCover += (targetCloud - this.visuals.cloudCover) * lerpRate;
    this.visuals.rainIntensity += (targetRain - this.visuals.rainIntensity) * lerpRate;
    this.visuals.rainbowAlpha += (targetRainbow - this.visuals.rainbowAlpha) * lerpRate;
    this.visuals.windStrength += (targetWind - this.visuals.windStrength) * lerpRate;
    this.visuals.mistIntensity += (targetMist - this.visuals.mistIntensity) * lerpRate;
    this.visuals.meteorShowerIntensity +=
      (targetMeteor - this.visuals.meteorShowerIntensity) * lerpRate;

    const dayLight = Math.max(0, Math.min(1, (elev + 0.15) / 0.65));
    this.visuals.sunlightIntensity =
      dayLight * (1 - this.visuals.rainIntensity * 0.75) * (1 - this.visuals.cloudCover * 0.45);
    this.visuals.starAlpha = Math.max(
      this.visuals.meteorShowerIntensity * 0.62,
      Math.max(0, (night - 0.35) / 0.65) * (1 - this.visuals.cloudCover * 0.7)
    );
    this.visuals.fireflyFactor =
      this.target.season === 'winter'
        ? 0
        : Math.max(0, (night - 0.2) / 0.8) * (1 - this.visuals.rainIntensity * 0.85);

    // Subtle aurora ribbons on clear nights (stronger in winter & autumn)
    const seasonAuroraBias =
      this.target.season === 'winter' ? 1.0 : this.target.season === 'autumn' ? 0.65 : 0.35;
    const auroraTarget =
      night > 0.55 && this.visuals.cloudCover < 0.58 && this.visuals.rainIntensity < 0.15
        ? ((night - 0.55) / 0.45) *
          seasonAuroraBias *
          (0.45 + 0.55 * Math.max(0, Math.sin(this.elapsedTime * 0.12)))
        : 0;
    this.visuals.auroraAlpha += (auroraTarget - this.visuals.auroraAlpha) * Math.min(1, dt * 0.5);
  }

  private updateSpirit(
    dt: number,
    input: InputState,
    audio: NatureAudioEngine,
    isPlaying: boolean
  ): void {
    const moveDir = isPlaying ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
    if (moveDir !== 0 || (isPlaying && input.jumpRequested)) {
      this.spirit.isResting = false;
      this.spirit.restTimer = 0;
    }

    const maxSpeed = input.fast ? 54 : 30;
    const targetVx = this.spirit.isResting ? 0 : moveDir * maxSpeed;

    this.spirit.vx += (targetVx - this.spirit.vx) * Math.min(1, dt * 8);
    this.spirit.x += this.spirit.vx * dt;

    if (moveDir !== 0) {
      this.spirit.facing = moveDir > 0 ? 1 : -1;
    }

    if (this.spirit.isResting) {
      this.spirit.restTimer += dt;
      if (Math.random() < dt * 1.4) {
        this.sparkles.push({
          x: this.spirit.x + (Math.random() - 0.5) * 14,
          y: this.spirit.y - 3 - Math.random() * 5,
          vx: (Math.random() - 0.5) * 2,
          vy: -3 - Math.random() * 3,
          age: 0,
          maxAge: 1.2 + Math.random() * 0.5,
          color: this.spirit.lanternLit ? '#fef08a' : '#d1fae5',
        });
      }
    }

    const speedAbs = Math.abs(this.spirit.vx);
    const inBrookNow = this.isPointInBrook(this.spirit.x);
    if (speedAbs > 2) {
      this.spirit.walkCycle += dt * (speedAbs * 0.28);
      this.stepAudioTimer -= dt;
      if (this.stepAudioTimer <= 0 && this.spirit.hopHeight < 1.2) {
        this.stepAudioTimer = input.fast ? 0.26 : 0.38;
        audio.playFootstep(inBrookNow);
      }
      if (inBrookNow && this.spirit.hopHeight < 1.5) {
        this.waterRippleTimer -= dt;
        if (this.waterRippleTimer <= 0) {
          this.waterRippleTimer = 0.28;
          this.waterRipples.push({
            x: this.spirit.x,
            y: getTerrainY(this.spirit.x) + 1,
            age: 0,
            maxAge: 0.75,
          });
        }
      }
    } else {
      this.spirit.walkCycle = 0;
      this.stepAudioTimer = 0.08;
    }

    // Soft floaty hop
    if (isPlaying && input.jumpRequested && this.spirit.hopHeight <= 0.5) {
      this.spirit.hopVel = 46;
    }
    if (this.spirit.hopHeight > 0 || this.spirit.hopVel > 0) {
      this.spirit.hopHeight += this.spirit.hopVel * dt;
      this.spirit.hopVel -= 145 * dt;
      if (this.spirit.hopHeight <= 0) {
        this.spirit.hopHeight = 0;
        this.spirit.hopVel = 0;
      }
    }

    const groundY = getTerrainY(this.spirit.x);
    this.spirit.y += (groundY - this.spirit.y) * Math.min(1, dt * 18);

    // Light trail motes
    if (speedAbs > 10 && Math.random() < dt * 14) {
      this.spirit.trail.push({
        x: this.spirit.x - this.spirit.facing * 2 + (Math.random() - 0.5) * 3,
        y: this.spirit.y - this.spirit.hopHeight - 4 - Math.random() * 6,
        age: 0,
        maxAge: 0.65 + Math.random() * 0.4,
      });
    }
    for (let i = this.spirit.trail.length - 1; i >= 0; i--) {
      const t = this.spirit.trail[i];
      t.age += dt;
      t.y -= dt * 4;
      if (t.age >= t.maxAge) {
        this.spirit.trail.splice(i, 1);
      }
    }

    // Smooth camera follow
    const desiredCamX = this.spirit.x - this.logicalWidth * 0.42;
    this.cameraX += (desiredCamX - this.cameraX) * Math.min(1, dt * 4.5);
  }

  private isPointInBrook(worldX: number): boolean {
    const cIdx = Math.floor(worldX / CHUNK_WIDTH);
    const chunk = this.chunks.get(cIdx);
    if (!chunk || !chunk.brook) return false;
    return worldX >= chunk.brook.startX && worldX <= chunk.brook.endX;
  }

  private updateClouds(dt: number): void {
    const speedScale = 0.8 + this.visuals.windStrength * 1.4;
    for (const c of this.clouds) {
      c.x += c.speed * speedScale * dt;
    }
  }

  private updateCreatures(dt: number, audio: NatureAudioEngine, isPlaying: boolean): void {
    for (const chunk of this.chunks.values()) {
      for (const c of chunk.creatures) {
        const distToSpirit = Math.abs(c.x - this.spirit.x);
        if (isPlaying && (c.rarity === 'rare' || c.rarity === 'mythic') && distToSpirit < 36) {
          audio.playWonderChime();
        }

        c.stateTimer -= dt;
        if (c.startleTimer && c.startleTimer > 0) {
          c.startleTimer = Math.max(0, c.startleTimer - dt);
        }

        const isStartled = (c.startleTimer ?? 0) > 0;

        // Flying insects, sea gulls & sprites
        if (
          c.kind === 'butterfly' ||
          c.kind === 'dragonfly' ||
          c.kind === 'glow_moth' ||
          c.kind === 'stardust_sprite' ||
          c.kind === 'sea_gull'
        ) {
          if (isStartled) {
            c.x += c.vx * dt;
            c.vx *= Math.max(0, 1 - dt * 1.8);
            c.yOffset = Math.min(28, c.yOffset + c.vy * dt);
            c.vy *= Math.max(0, 1 - dt * 2.5);
            c.homeX = c.x;
          } else if (c.kind === 'sea_gull') {
            c.x += Math.sin(this.elapsedTime * 0.65 + c.animPhase) * 16 * dt;
            c.yOffset = 15 + Math.sin(this.elapsedTime * 1.4 + c.animPhase) * 4;
            c.facing = Math.cos(this.elapsedTime * 0.65 + c.animPhase) >= 0 ? 1 : -1;
          } else {
            c.x += Math.sin(this.elapsedTime * 1.1 + c.animPhase) * 10 * dt;
            c.yOffset = 10 + Math.sin(this.elapsedTime * 2.1 + c.animPhase) * 6;
            c.facing = Math.cos(this.elapsedTime * 1.1 + c.animPhase) >= 0 ? 1 : -1;
          }
          continue;
        }

        // Brook Koi swimming back & forth in brook bounds
        if (c.kind === 'koi') {
          if (c.brookBounds) {
            const minX = c.brookBounds.startX + 4;
            const maxX = c.brookBounds.endX - 4;
            if (c.vx === 0) c.vx = 5;
            if (!isStartled && Math.abs(c.vx) > 6) {
              c.vx = (c.vx >= 0 ? 1 : -1) * 5;
            }
            c.x += c.vx * dt;
            if (c.x <= minX) {
              c.x = minX;
              c.vx = Math.abs(c.vx);
            } else if (c.x >= maxX) {
              c.x = maxX;
              c.vx = -Math.abs(c.vx);
            }
            c.facing = c.vx >= 0 ? 1 : -1;
          }
          continue;
        }

        // Moss cat rests cozily under trees (unless startled)
        if (c.kind === 'moss_cat') {
          if (c.yOffset > 0 || c.vy > 0 || isStartled) {
            c.x += c.vx * dt;
            c.vx *= Math.max(0, 1 - dt * 2.6);
            c.yOffset += c.vy * dt;
            c.vy -= 75 * dt;
            if (c.yOffset <= 0) {
              c.yOffset = 0;
              c.vy = 0;
              c.homeX = c.x;
              if (!isStartled) {
                c.state = 'rest';
                c.vx = 0;
              }
            }
          } else {
            c.state = 'rest';
            c.vx = 0;
          }
          continue;
        }

        // White heron: stands gracefully, glides away smoothly if spirit walks very close or startled
        if (c.kind === 'white_heron') {
          if (c.state === 'flutter') {
            c.x += c.vx * dt;
            c.yOffset += c.vy * dt;
            c.vy -= 26 * dt;
            if (c.yOffset <= 0) {
              c.yOffset = 0;
              c.vx = 0;
              c.vy = 0;
              c.state = 'idle';
              c.homeX = c.x;
              c.stateTimer = 3;
            }
            continue;
          }
          if (distToSpirit < 22 && c.stateTimer <= 0) {
            const away = c.x >= this.spirit.x ? 1 : -1;
            c.facing = away;
            c.state = 'flutter';
            c.vx = away * 32;
            c.vy = 18;
            c.stateTimer = 4;
          } else {
            c.facing = this.spirit.x >= c.x ? 1 : -1;
          }
          continue;
        }

        // Perched owls & tree sparrows
        if (c.perchedTreeX !== undefined) {
          c.facing = this.spirit.x >= c.x ? 1 : -1;
          continue;
        }

        // Apply hop gravity for ground/unperched creatures
        if (c.yOffset > 0 || c.vy > 0) {
          c.yOffset += c.vy * dt;
          c.vy -= 78 * dt;
          if (c.yOffset <= 0) {
            c.yOffset = 0;
            c.vy = 0;
          }
        }

        if (isStartled) {
          c.x += c.vx * dt;
          c.vx *= Math.max(0, 1 - dt * 1.4);
          c.homeX = c.x;
          continue;
        }

        // Ground creatures gentle AI
        if (c.stateTimer <= 0) {
          const r = Math.random();
          if (r < 0.45) {
            c.state = 'idle';
            c.vx = 0;
            c.stateTimer = 1.8 + Math.random() * 3.2;
          } else {
            c.state = c.kind === 'rabbit' || c.kind === 'frog' ? 'hop' : 'move';
            const wanderDir = c.x > c.homeX + 26 ? -1 : c.x < c.homeX - 26 ? 1 : Math.random() < 0.5 ? 1 : -1;
            c.facing = wanderDir;
            const speed =
              c.kind === 'snail'
                ? this.visuals.rainIntensity > 0.15 || this.visuals.mistIntensity > 0.3
                  ? 3.2
                  : 1.5
                : c.kind === 'hedgehog'
                ? 7
                : c.kind === 'white_fawn'
                ? 12
                : 16;
            c.vx = wanderDir * speed;
            c.stateTimer = 0.7 + Math.random() * 1.6;
          }
        }

        // Shy creatures gently step aside if spirit walks right up to them
        if (
          distToSpirit < 16 &&
          !this.spirit.isResting &&
          c.kind !== 'spirit_fox' &&
          c.kind !== 'white_fawn' &&
          c.kind !== 'snail' &&
          this.companion?.creatureId !== c.id
        ) {
          const away = c.x >= this.spirit.x ? 1 : -1;
          c.facing = away;
          c.vx = away * (c.kind === 'sea_crab' ? 20 : 18);
          c.state = c.kind === 'rabbit' || c.kind === 'frog' ? 'hop' : 'move';
          c.stateTimer = 0.8;
        }

        c.x += c.vx * dt;
      }
    }
  }

  private updateCompanion(dt: number, audio: NatureAudioEngine, isPlaying: boolean): void {
    // Check if an active companion expires
    if (this.companion) {
      this.companion.remainingTime -= dt;
      if (this.companion.remainingTime <= 0) {
        const gy = getTerrainY(this.companion.x);
        for (let i = 0; i < 6; i++) {
          this.sparkles.push({
            x: this.companion.x + (Math.random() - 0.5) * 6,
            y: gy - 3 - Math.random() * 4,
            vx: (Math.random() - 0.5) * 8,
            vy: -5 - Math.random() * 5,
            age: 0,
            maxAge: 0.9,
            color: '#d1fae5',
          });
        }
        this.companion = null;
      } else {
        const desiredX = this.spirit.x - this.spirit.facing * 12;
        const diff = desiredX - this.companion.x;
        const absDiff = Math.abs(diff);
        if (absDiff > 4) {
          const speed = absDiff > 32 ? 48 : 26;
          this.companion.vx = Math.sign(diff) * speed;
          this.companion.facing = diff >= 0 ? 1 : -1;
          this.companion.state = this.companion.kind === 'rabbit' ? 'hop' : 'follow';
          this.companion.x += this.companion.vx * dt;
          if (this.companion.kind === 'rabbit' && this.companion.yOffset <= 0 && absDiff > 6) {
            this.companion.vy = 20;
          }
        } else {
          this.companion.vx = 0;
          this.companion.state = 'idle';
          this.companion.facing = this.spirit.facing;
        }
        if (this.companion.yOffset > 0 || this.companion.vy > 0) {
          this.companion.yOffset += this.companion.vy * dt;
          this.companion.vy -= 85 * dt;
          if (this.companion.yOffset <= 0) {
            this.companion.yOffset = 0;
            this.companion.vy = 0;
          }
        }
      }
      return;
    }

    if (!isPlaying) return;

    // Gentle bonding: stand calm or rest near a tameable creature (or when a settled fruit is nearby)
    const isCalm = Math.abs(this.spirit.vx) < 2.2;
    let candidate: CreatureEntity | null = null;
    for (const chunk of this.chunks.values()) {
      for (const c of chunk.creatures) {
        if (!COMPANION_KINDS.has(c.kind)) continue;
        if ((c.startleTimer ?? 0) > 0) continue;
        const d = Math.abs(c.x - this.spirit.x);
        if (d <= 28) {
          candidate = c;
          break;
        }
      }
      if (candidate) break;
    }

    const fruitNearSpirit = this.fruits.some(
      (f) => f.settled && Math.abs(f.x - this.spirit.x) <= 32
    );

    if (candidate && (isCalm || fruitNearSpirit)) {
      const rate = this.spirit.isResting || fruitNearSpirit ? 1.8 : 0.75;
      this.calmBondTimer += dt * rate;
      if (this.calmBondTimer >= 1.6) {
        this.calmBondTimer = 0;
        this.companion = {
          creatureId: candidate.id,
          kind: candidate.kind,
          x: candidate.x,
          yOffset: 0,
          vx: 0,
          vy: 0,
          facing: this.spirit.facing,
          animPhase: candidate.animPhase,
          remainingTime: 44,
          state: 'follow',
        };
        audio.playCompanionChime();
        const cy = getTerrainY(candidate.x);
        for (let i = 0; i < 8; i++) {
          this.sparkles.push({
            x: candidate.x + (Math.random() - 0.5) * 8,
            y: cy - 3 - Math.random() * 5,
            vx: (Math.random() - 0.5) * 7,
            vy: -6 - Math.random() * 6,
            age: 0,
            maxAge: 1.0,
            color: '#fef08a',
          });
        }
      }
    } else {
      this.calmBondTimer = Math.max(0, this.calmBondTimer - dt * 0.5);
    }
  }

  private updateLeaves(dt: number): void {
    const pal = SEASON_PALETTES[this.target.season];
    const isWinter = this.target.season === 'winter';
    const spawnRate =
      this.target.season === 'autumn'
        ? 8 + this.visuals.windStrength * 14
        : isWinter
        ? 10 + this.visuals.windStrength * 8
        : 2 + this.visuals.windStrength * 6;

    this.leafSpawnTimer += dt * spawnRate;
    while (this.leafSpawnTimer >= 1) {
      this.leafSpawnTimer -= 1;
      const wx = this.cameraX - 20 + Math.random() * (this.logicalWidth + 50);
      const col = pal.leafDropColors[Math.floor(Math.random() * pal.leafDropColors.length)];
      this.leaves.push({
        x: wx,
        y: isWinter ? -2 : 24 + Math.random() * 52,
        vx: 5 + this.visuals.windStrength * 16,
        vy: isWinter ? 9 + Math.random() * 7 : 7 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        freq: 1.8 + Math.random() * 1.4,
        size: 1,
        color: col,
        isPetal: this.target.season === 'spring',
        isSnow: isWinter,
        life: 0,
      });
    }

    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i];
      l.life += dt;
      if (l.settled) {
        l.settleAge = (l.settleAge ?? 0) + dt;
        const gy = getTerrainY(l.x);
        const stopY = gy - (l.size === 2 ? 2 : 1);
        if (l.y > stopY) l.y = stopY;
        if (l.settleAge >= 2.2 || l.life > 14) {
          this.leaves.splice(i, 1);
        }
        continue;
      }

      l.phase += l.freq * dt;
      l.x += (l.vx + Math.sin(l.phase) * 8) * dt;
      l.y += l.vy * dt;
      const gy = getTerrainY(l.x);
      const stopY = gy - (l.size === 2 ? 2 : 1);
      if (l.y >= stopY) {
        l.y = stopY;
        l.settled = true;
        l.settleAge = 0;
      } else if (l.life > 12) {
        this.leaves.splice(i, 1);
      }
    }
  }

  private updateFruits(dt: number): void {
    if (this.target.season !== 'winter') {
      this.fruitSpawnTimer -= dt * (0.7 + this.visuals.windStrength * 1.4);
      if (this.fruitSpawnTimer <= 0) {
        this.fruitSpawnTimer = 2.8 + Math.random() * 4.5;
        const fruitTrees: Array<{ x: number; y: number; r: number }> = [];
        for (const chunk of this.chunks.values()) {
          for (const tree of chunk.trees) {
            if (tree.fallState !== 'standing') continue;
            if (tree.hasFruit && Math.abs(tree.x - this.spirit.x) < this.logicalWidth * 0.6) {
              fruitTrees.push({
                x: tree.x,
                y: getTerrainY(tree.x) - tree.height + Math.round(tree.canopyRadius * 0.7),
                r: tree.canopyRadius,
              });
            }
          }
        }
        if (fruitTrees.length > 0) {
          const picked = fruitTrees[Math.floor(Math.random() * fruitTrees.length)];
          const pal = SEASON_PALETTES[this.target.season];
          const fc = pal.fruitColors[Math.floor(Math.random() * pal.fruitColors.length)];
          this.fruits.push({
            x: picked.x + (Math.random() - 0.5) * picked.r * 1.1,
            y: picked.y,
            vx: (Math.random() - 0.5) * 8,
            vy: 6,
            bounces: 0,
            color: fc.body,
            highlight: fc.highlight,
            age: 0,
            settled: false,
          });
        }
      }
    }

    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      f.age += dt;
      if (!f.settled) {
        f.vy += 120 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        const gy = getTerrainY(f.x);
        if (f.y >= gy) {
          f.y = gy;
          if (f.bounces < 2 && Math.abs(f.vy) > 16) {
            f.vy = -f.vy * 0.35;
            f.vx *= 0.6;
            f.bounces += 1;
          } else {
            f.vy = 0;
            f.vx = 0;
            f.settled = true;
          }
        }
      }
      if (f.age > 6.5) {
        this.fruits.splice(i, 1);
      }
    }
  }

  private updateRain(dt: number): void {
    const targetCount = Math.round(this.visuals.rainIntensity * 58);
    while (this.raindrops.length < targetCount) {
      this.raindrops.push({
        x: this.cameraX + Math.random() * (this.logicalWidth + 40),
        y: Math.random() * LOGICAL_HEIGHT,
        length: 3 + Math.floor(Math.random() * 2),
        speed: 105 + Math.random() * 35,
      });
    }
    if (this.raindrops.length > targetCount) {
      this.raindrops.length = targetCount;
    }

    for (const r of this.raindrops) {
      r.x -= r.speed * 0.22 * dt;
      r.y += r.speed * dt;
      if (r.y >= 110) {
        if (Math.random() < 0.22) {
          this.splashes.push({
            x: this.cameraX + (((r.x - this.cameraX) % this.logicalWidth) + this.logicalWidth) % this.logicalWidth,
            y: getTerrainY(r.x),
            age: 0,
            maxAge: 0.22,
          });
        }
        r.y = -4 - Math.random() * 14;
        r.x = this.cameraX + Math.random() * (this.logicalWidth + 40);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      this.splashes[i].age += dt;
      if (this.splashes[i].age >= this.splashes[i].maxAge) {
        this.splashes.splice(i, 1);
      }
    }
  }

  private updateWaterRipples(dt: number): void {
    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      this.waterRipples[i].age += dt;
      if (this.waterRipples[i].age >= this.waterRipples[i].maxAge) {
        this.waterRipples.splice(i, 1);
      }
    }
  }

  private updateFireflies(dt: number): void {
    if (this.visuals.fireflyFactor <= 0.02) return;
    for (const f of this.fireflies) {
      // Keep fireflies wrapped near camera so the forest stays alive everywhere
      if (f.x < this.cameraX - 40) {
        f.x += this.logicalWidth + 80;
        f.baseX = f.x;
        f.baseY = getTerrainY(f.x) - 8 - Math.random() * 34;
      } else if (f.x > this.cameraX + this.logicalWidth + 40) {
        f.x -= this.logicalWidth + 80;
        f.baseX = f.x;
        f.baseY = getTerrainY(f.x) - 8 - Math.random() * 34;
      }
      // Gently drift closer when spirit is sitting/resting peacefully
      if (this.spirit.isResting && Math.abs(f.baseX - this.spirit.x) < 60) {
        const pullX = (this.spirit.x - f.baseX) * Math.min(1, dt * 0.25);
        const targetY = getTerrainY(this.spirit.x) - 9;
        const pullY = (targetY - f.baseY) * Math.min(1, dt * 0.2);
        f.baseX += pullX;
        f.baseY += pullY;
      }
      f.x = f.baseX + Math.sin(this.elapsedTime * 0.7 + f.phase) * 8;
      f.y = f.baseY + Math.cos(this.elapsedTime * 1.1 + f.phase * 1.3) * 5;
    }
  }

  private updateShootingStars(dt: number): void {
    const isShower = this.visuals.meteorShowerIntensity > 0.25;
    if (this.visuals.starAlpha > 0.25 || isShower) {
      this.shootingStarTimer -= dt;
      if (this.shootingStarTimer <= 0) {
        this.shootingStarTimer = isShower
          ? 0.28 + Math.random() * 0.55
          : 3.5 + Math.random() * 6.5;
        const fromLeft = Math.random() < 0.65;
        this.shootingStars.push({
          x: fromLeft ? 20 + Math.random() * 150 : this.logicalWidth - 20 - Math.random() * 110,
          y: 6 + Math.random() * 44,
          vx: (fromLeft ? 1 : -1) * (135 + Math.random() * 65),
          vy: 42 + Math.random() * 32,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.45,
        });
      }
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife) {
        this.shootingStars.splice(i, 1);
      }
    }
  }

  private updateSparkles(dt: number): void {
    this.sparkleTimer -= dt;
    if (this.sparkleTimer <= 0) {
      this.sparkleTimer = 0.14;
      for (const chunk of this.chunks.values()) {
        for (const tree of chunk.trees) {
          if (tree.fallState !== 'standing') continue;
          if (tree.rarity !== 'rare' && tree.rarity !== 'mythic') continue;
          if (Math.abs(tree.x - this.spirit.x) > this.logicalWidth * 0.7) continue;
          if (Math.random() < (tree.rarity === 'mythic' ? 0.55 : 0.28)) {
            this.sparkles.push({
              x: tree.x + (Math.random() - 0.5) * tree.canopyRadius * 1.5,
              y: getTerrainY(tree.x) - Math.random() * tree.height,
              vx: (Math.random() - 0.5) * 4,
              vy: -6 - Math.random() * 6,
              age: 0,
              maxAge: 1.0 + Math.random() * 0.8,
              color:
                tree.kind === 'crystal_tree' || tree.kind === 'mushroom_oak'
                  ? '#a5f3fc'
                  : tree.rarity === 'mythic'
                  ? '#fef08a'
                  : '#fde68a',
            });
          }
        }
        for (const flower of chunk.flowers) {
          if (flower.rarity !== 'rare' && flower.rarity !== 'mythic') continue;
          if (Math.random() < 0.24) {
            this.sparkles.push({
              x: flower.x + (Math.random() - 0.5) * 4,
              y: getTerrainY(flower.x) - flower.height - 1,
              vx: 0,
              vy: -5 - Math.random() * 4,
              age: 0,
              maxAge: 0.9,
              color:
                flower.rarity === 'mythic'
                  ? '#f5d0fe'
                  : flower.kind === 'lantern_bell'
                  ? '#fde68a'
                  : '#67e8f9',
            });
          }
        }
        for (const creature of chunk.creatures) {
          if (creature.rarity !== 'rare' && creature.rarity !== 'mythic') continue;
          if (Math.random() < 0.35) {
            this.sparkles.push({
              x: creature.x + (Math.random() - 0.5) * 6,
              y: getTerrainY(creature.x) - creature.yOffset - 3 - Math.random() * 6,
              vx: (Math.random() - 0.5) * 4,
              vy: -5 - Math.random() * 5,
              age: 0,
              maxAge: 0.9 + Math.random() * 0.5,
              color: creature.rarity === 'mythic' ? '#fef08a' : '#bae6fd',
            });
          }
        }
      }
    }

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.age += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.age >= sp.maxAge) {
        this.sparkles.splice(i, 1);
      }
    }
  }

  private updateNpcsAndStructures(dt: number): void {
    this.structureAmbientTimer -= dt;
    const emitAmbient = this.structureAmbientTimer <= 0;
    if (emitAmbient) {
      this.structureAmbientTimer = 0.45;
    }

    for (const chunk of this.chunks.values()) {
      for (const npc of chunk.npcs) {
        const dist = Math.abs(npc.x - this.spirit.x);
        if (dist < 36) {
          npc.facing = this.spirit.x >= npc.x ? 1 : -1;
        }
      }

      if (emitAmbient) {
        for (const s of chunk.structures) {
          if (Math.abs(s.x - this.spirit.x) > this.logicalWidth * 0.75) continue;
          const st = this.getStructureState(s.id);
          const sy = getTerrainY(s.x);
          if (s.kind === 'campfire_camp') {
            if (Math.random() < (st.activated ? 0.85 : 0.45)) {
              this.sparkles.push({
                x: s.x + (Math.random() - 0.5) * 4,
                y: sy - 4,
                vx: (Math.random() - 0.5) * 3 + this.visuals.windStrength * 3,
                vy: -7 - Math.random() * 6,
                age: 0,
                maxAge: 0.9 + Math.random() * 0.5,
                color: Math.random() < 0.5 ? '#fb923c' : '#fef08a',
              });
            }
          } else if (s.kind === 'tea_hut' && st.activated && Math.random() < 0.55) {
            this.sparkles.push({
              x: s.x + 3,
              y: sy - 5,
              vx: this.visuals.windStrength * 2,
              vy: -5 - Math.random() * 3,
              age: 0,
              maxAge: 1.0,
              color: '#f8fafc',
            });
          }
        }
      }
    }
  }

  private updateFloatingLanterns(dt: number): void {
    for (let i = this.floatingLanterns.length - 1; i >= 0; i--) {
      const l = this.floatingLanterns[i];
      l.age += dt;
      l.x += (l.vx + this.visuals.windStrength * 2.5) * dt;
      l.y = getTerrainY(l.x) + 1 + Math.sin(this.elapsedTime * 2.2 + l.phase) * 0.4;
      if (l.age >= l.maxAge) {
        this.floatingLanterns.splice(i, 1);
      }
    }
  }

  private updateSkyLanterns(dt: number): void {
    for (let i = this.skyLanterns.length - 1; i >= 0; i--) {
      const s = this.skyLanterns[i];
      s.age += dt;
      const sway = Math.sin(this.elapsedTime * 1.4 + s.phase) * 2.2;
      s.x += (s.vx + this.visuals.windStrength * 3.8 + sway) * dt;
      s.y += s.vy * dt;
      if (s.age >= s.maxAge || s.y < -12) {
        this.skyLanterns.splice(i, 1);
      }
    }
  }
}
