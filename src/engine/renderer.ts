import {
  AtmosphereVisuals,
  BiomeType,
  CloudEntity,
  CompanionState,
  CreatureEntity,
  FallingFruit,
  FallingLeaf,
  Firefly,
  FloatingLantern,
  FlowerEntity,
  GrassTuft,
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
  WorldChunk,
} from '../types/game';
import {
  SEASON_PALETTES,
  SkyPalette,
  darkenColor,
  lerpColor,
  lightenColor,
  sampleSkyPalette,
} from './palettes';
import { CHUNK_WIDTH, getBiomeAtWorldX, getTerrainY, hashInt } from './worldGen';

export const LOGICAL_HEIGHT = 136;

export interface RenderContextData {
  cameraX: number;
  logicalWidth: number;
  elapsedTime: number;
  season: Season;
  visuals: AtmosphereVisuals;
  chunks: WorldChunk[];
  clouds: CloudEntity[];
  leaves: FallingLeaf[];
  fruits: FallingFruit[];
  raindrops: Raindrop[];
  splashes: RainSplash[];
  waterRipples: WaterRipple[];
  fireflies: Firefly[];
  shootingStars: ShootingStar[];
  sparkles: SparkleMote[];
  floatingLanterns: FloatingLantern[];
  skyLanterns: SkyLantern[];
  companion: CompanionState | null;
  structureStates: Map<string, StructureInteractionState>;
  activeInteractableId: string | null;
  spirit: SpiritState;
}

export class PixelWorldRenderer {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = 242;
    this.offscreen.height = LOGICAL_HEIGHT;
    const ctx = this.offscreen.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not create offscreen 2D context');
    }
    ctx.imageSmoothingEnabled = false;
    this.offCtx = ctx;
  }

  public getOffscreenCanvas(): HTMLCanvasElement {
    return this.offscreen;
  }

  public render(targetCanvas: HTMLCanvasElement, data: RenderContextData): void {
    const w = Math.max(160, Math.round(data.logicalWidth));
    const h = LOGICAL_HEIGHT;

    if (this.offscreen.width !== w || this.offscreen.height !== h) {
      this.offscreen.width = w;
      this.offscreen.height = h;
      this.offCtx.imageSmoothingEnabled = false;
    }

    const ctx = this.offCtx;
    const sky = sampleSkyPalette(
      data.season,
      data.visuals.timeOfDay,
      data.visuals.cloudCover,
      data.visuals.rainIntensity
    );
    const seasonPal = SEASON_PALETTES[data.season];

    // 1. Sky with pixel dithering bands
    this.drawSky(ctx, w, h, sky);

    // 2. Stars, Aurora & Shooting Stars
    if (data.visuals.auroraAlpha > 0.03) {
      this.drawAurora(ctx, w, data.cameraX, data.elapsedTime, data.visuals.auroraAlpha);
    }
    if (data.visuals.starAlpha > 0.02 || data.visuals.meteorShowerIntensity > 0.05) {
      if (data.visuals.starAlpha > 0.02) {
        this.drawStars(ctx, w, data.cameraX, data.elapsedTime, data.visuals.starAlpha);
      }
      this.drawShootingStars(
        ctx,
        data.shootingStars,
        Math.max(data.visuals.starAlpha, data.visuals.meteorShowerIntensity * 0.9)
      );
    }

    // 3. Sun & Moon
    this.drawCelestials(ctx, w, h, data.visuals, sky);

    // 4. Rainbow (cầu vồng)
    if (data.visuals.rainbowAlpha > 0.02) {
      this.drawRainbow(ctx, w, data.visuals.rainbowAlpha, data.elapsedTime);
    }

    // 5. Ultra-far Horizon & Far Sky Clouds (behind distant hills)
    this.drawClouds(ctx, w, data.cameraX, data.clouds, sky, 0);
    this.drawClouds(ctx, w, data.cameraX, data.clouds, sky, 1);

    // 6. Parallax Distant Hills
    this.drawParallaxHills(ctx, w, data.cameraX, sky);

    // 7. Mid Clouds (softly drifting in front of hills)
    this.drawClouds(ctx, w, data.cameraX, data.clouds, sky, 2);

    // 8. Sunbeams (trời nắng rực rỡ)
    if (data.visuals.sunlightIntensity > 0.35 && data.visuals.cloudCover < 0.55) {
      this.drawSunbeams(ctx, w, data.cameraX, data.elapsedTime, data.visuals);
    }

    // Compute active cloud shadow spans in world X
    const cloudShadowSpans = this.computeCloudShadowSpans(
      data.cameraX,
      w,
      data.clouds,
      data.visuals
    );

    const getCloudShadowAt = (worldX: number): number => {
      if (data.visuals.sunlightIntensity <= 0.15) return 0;
      let maxShade = 0;
      for (let i = 0; i < cloudShadowSpans.length; i++) {
        const span = cloudShadowSpans[i];
        if (worldX >= span.startX && worldX <= span.endX) {
          const distEdge = Math.min(worldX - span.startX, span.endX - worldX);
          const feather = Math.min(1, distEdge / 12);
          maxShade = Math.max(maxShade, span.strength * feather);
        }
      }
      return maxShade;
    };

    // 9. Terrain & Brooks
    this.drawTerrain(
      ctx,
      w,
      h,
      data.cameraX,
      data.chunks,
      seasonPal,
      sky,
      data.visuals,
      getCloudShadowAt,
      data.elapsedTime
    );

    if (data.waterRipples.length > 0) {
      this.drawWaterRipples(ctx, w, data.cameraX, data.waterRipples);
    }

    // 10. Trees (back-to-front by X slightly deterministic)
    for (const chunk of data.chunks) {
      for (const tree of chunk.trees) {
        const sx = Math.round(tree.x - data.cameraX);
        if (sx < -60 || sx > w + 60) continue;
        const shade = getCloudShadowAt(tree.x);
        this.drawTree(
          ctx,
          sx,
          getTerrainY(tree.x),
          tree,
          data.season,
          seasonPal,
          data.visuals,
          shade,
          data.elapsedTime
        );
      }
    }

    // 10b. Interactive Structures (behind NPCs & player)
    for (const chunk of data.chunks) {
      for (const structure of chunk.structures) {
        const sx = Math.round(structure.x - data.cameraX);
        if (sx < -40 || sx > w + 40) continue;
        const shade = getCloudShadowAt(structure.x);
        const st = data.structureStates.get(structure.id);
        this.drawStructure(
          ctx,
          sx,
          getTerrainY(structure.x),
          structure,
          st,
          data.season,
          data.visuals,
          shade,
          data.elapsedTime,
          data.activeInteractableId === structure.id
        );
      }
    }

    // 11. Flowers
    for (const chunk of data.chunks) {
      for (const flower of chunk.flowers) {
        const sx = Math.round(flower.x - data.cameraX);
        if (sx < -12 || sx > w + 12) continue;
        const shade = getCloudShadowAt(flower.x);
        this.drawFlower(
          ctx,
          sx,
          getTerrainY(flower.x),
          flower,
          data.spirit.x,
          data.visuals,
          shade,
          data.elapsedTime
        );
      }
    }

    // 11b. Floating Lotus Lanterns on water
    for (const lantern of data.floatingLanterns) {
      const sx = Math.round(lantern.x - data.cameraX);
      const sy = Math.round(lantern.y);
      if (sx < -8 || sx > w + 8) continue;
      const fade = Math.min(1, (lantern.maxAge - lantern.age) / 3);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx - 1, sy - 1, 3, 1);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 1, sy - 2, 3, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy - 2, 1, 1);
      ctx.globalAlpha = 1;
    }

    // 11c. Rising Sky Wish Lanterns
    for (const sl of data.skyLanterns) {
      const sx = Math.round(sl.x - data.cameraX);
      const sy = Math.round(sl.y);
      if (sx < -12 || sx > w + 12 || sy < -10 || sy > h + 6) continue;
      const fade = Math.min(1, Math.min(sl.age / 0.8, (sl.maxAge - sl.age) / 3));
      ctx.globalAlpha = Math.max(0, fade * 0.35);
      ctx.fillStyle = '#fde68a';
      this.fillPixelDisc(ctx, sx, sy - 1, 4);
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(sx - 1, sy - 3, 3, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 1, sy - 2, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy - 1, 1, 1);
      ctx.globalAlpha = 1;
    }

    // 12. Small Creatures (behind grass tips slightly)
    for (const chunk of data.chunks) {
      for (const creature of chunk.creatures) {
        if (data.companion && data.companion.creatureId === creature.id) continue;
        const sx = Math.round(creature.x - data.cameraX);
        if (sx < -24 || sx > w + 24) continue;
        const groundY = getTerrainY(creature.x);
        this.drawCreature(ctx, sx, groundY, creature, data.visuals, data.elapsedTime);
      }
    }

    // 12a. Temporary Friendly Companion
    if (data.companion) {
      const comp = data.companion;
      const sx = Math.round(comp.x - data.cameraX);
      if (sx >= -24 && sx <= w + 24) {
        const groundY = getTerrainY(comp.x);
        const fakeCreature: CreatureEntity = {
          id: comp.creatureId,
          kind: comp.kind,
          rarity: 'rare',
          homeX: comp.x,
          x: comp.x,
          yOffset: comp.yOffset,
          vx: comp.vx,
          vy: comp.vy,
          facing: comp.facing,
          state: comp.state === 'follow' ? 'move' : comp.state,
          stateTimer: 1,
          animPhase: comp.animPhase,
        };
        this.drawCreature(ctx, sx, groundY, fakeCreature, data.visuals, data.elapsedTime);
      }
    }

    // 12b. Friendly NPCs
    for (const chunk of data.chunks) {
      for (const npc of chunk.npcs) {
        const sx = Math.round(npc.x - data.cameraX);
        if (sx < -24 || sx > w + 24) continue;
        const groundY = getTerrainY(npc.x);
        this.drawNpc(
          ctx,
          sx,
          groundY,
          npc,
          data.visuals,
          data.elapsedTime,
          data.activeInteractableId === npc.id
        );
      }
    }

    // 13. Forest Spirit (Player)
    this.drawSpirit(ctx, data.spirit, data.cameraX, data.elapsedTime, data.visuals);

    // 14. Foreground Grass Tufts (reacting to wind & spirit footsteps)
    for (const chunk of data.chunks) {
      for (const tuft of chunk.grass) {
        const sx = Math.round(tuft.x - data.cameraX);
        if (sx < -8 || sx > w + 8) continue;
        const shade = getCloudShadowAt(tuft.x);
        this.drawGrassTuft(
          ctx,
          sx,
          getTerrainY(tuft.x),
          tuft,
          chunk.biome,
          seasonPal,
          data.spirit.x,
          data.visuals.windStrength,
          shade,
          data.elapsedTime
        );
      }
    }

    // 15. Falling Fruits (quả rơi)
    for (const fruit of data.fruits) {
      const sx = Math.round(fruit.x - data.cameraX);
      const sy = Math.round(fruit.y);
      if (sx < -8 || sx > w + 8) continue;
      const alpha = fruit.settled ? Math.max(0, 1 - Math.max(0, fruit.age - 4) / 3) : 1;
      if (alpha <= 0.05) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fruit.color;
      ctx.fillRect(sx - 1, sy - 2, 3, 3);
      ctx.fillStyle = fruit.highlight;
      ctx.fillRect(sx - 1, sy - 2, 1, 1);
      ctx.globalAlpha = 1;
    }

    // 16. Falling & Ground-Settled Leaves, Petals & Snow (lá rơi)
    for (const leaf of data.leaves) {
      const sx = Math.round(leaf.x - data.cameraX);
      const maxSy = getTerrainY(leaf.x) - (leaf.size === 2 ? 2 : 1);
      const sy = Math.min(Math.round(leaf.y), maxSy);
      if (sx < -8 || sx > w + 8 || sy < -8 || sy > h) continue;
      if (leaf.settled) {
        const fade = Math.max(0, 1 - Math.max(0, (leaf.settleAge ?? 0) - 1.2) / 1.0);
        if (fade <= 0.04) continue;
        ctx.globalAlpha = fade;
      }
      ctx.fillStyle = leaf.color;
      if (leaf.isSnow) {
        ctx.fillRect(sx, sy, leaf.size, leaf.size);
      } else if (leaf.size === 2) {
        ctx.fillRect(sx, sy, 2, 1);
        ctx.fillRect(sx + (Math.sin(leaf.phase) > 0 ? 1 : 0), sy + 1, 1, 1);
      } else {
        ctx.fillRect(sx, sy, 2, 1);
      }
      if (leaf.settled) {
        ctx.globalAlpha = 1;
      }
    }

    // 17. Rarity Sparkle Motes
    for (const sp of data.sparkles) {
      const sx = Math.round(sp.x - data.cameraX);
      const sy = Math.round(sp.y);
      if (sx < -4 || sx > w + 4) continue;
      const alpha = Math.sin((sp.age / sp.maxAge) * Math.PI);
      ctx.globalAlpha = Math.max(0, alpha * 0.9);
      ctx.fillStyle = sp.color;
      ctx.fillRect(sx, sy, 1, 1);
      ctx.globalAlpha = 1;
    }

    // 18. Raindrops & Splashes
    if (data.visuals.rainIntensity > 0.03) {
      this.drawRain(ctx, w, data.cameraX, data.raindrops, data.splashes, data.visuals.rainIntensity);
    }

    // 18b. Low drifting mist / fog (sương mù)
    if (data.visuals.mistIntensity > 0.03) {
      this.drawMist(ctx, w, data.cameraX, data.elapsedTime, data.visuals.mistIntensity, data.visuals.nightFactor);
    }

    // 19. Ambient Night/Overcast Lighting & Spirit Warm Lantern Glow
    this.drawAtmosphericLighting(
      ctx,
      w,
      h,
      sky,
      data.spirit,
      data.cameraX,
      data.chunks,
      data.structureStates,
      data.floatingLanterns,
      data.skyLanterns,
      data.visuals,
      data.elapsedTime
    );

    // 20. Fireflies (đom đóm) drawn AFTER ambient tint so they truly glow!
    if (data.visuals.fireflyFactor > 0.03) {
      this.drawFireflies(ctx, w, data.cameraX, data.fireflies, data.visuals.fireflyFactor, data.elapsedTime);
    }

    // Blit crisp pixel buffer to full-screen display canvas
    const outCtx = targetCanvas.getContext('2d');
    if (outCtx) {
      outCtx.imageSmoothingEnabled = false;
      outCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      outCtx.drawImage(this.offscreen, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  private drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, sky: SkyPalette): void {
    const horizonY = 112;
    const midY = 58;

    for (let y = 0; y < h; y += 2) {
      let color: string;
      if (y < midY) {
        const t = y / midY;
        const band = Math.floor(t * 5) / 5;
        color = lerpColor(sky.skyTop, sky.skyMid, band);
      } else if (y < horizonY) {
        const t = (y - midY) / (horizonY - midY);
        const band = Math.floor(t * 5) / 5;
        color = lerpColor(sky.skyMid, sky.skyHorizon, band);
      } else {
        color = sky.skyHorizon;
      }
      ctx.fillStyle = color;
      ctx.fillRect(0, y, w, 2);
    }
  }

  private drawStars(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    elapsed: number,
    starAlpha: number
  ): void {
    const starCount = 32;
    for (let i = 0; i < starCount; i++) {
      const h1 = hashInt(i * 4999 + 17);
      const h2 = hashInt(i * 3571 + 91);
      const sx = (((h1 % 1000) / 1000) * (w + 60) - cameraX * 0.02) % (w + 60);
      const wrappedX = Math.round(((sx % (w + 60)) + (w + 60)) % (w + 60)) - 30;
      if (wrappedX < 0 || wrappedX >= w) continue;
      const sy = 4 + (h2 % 72);
      const twinkle = 0.5 + 0.5 * Math.sin(elapsed * (1.1 + (h1 % 4) * 0.4) + i);
      ctx.globalAlpha = Math.max(0, Math.min(1, starAlpha * twinkle));
      ctx.fillStyle = i % 7 === 0 ? '#fde68a' : i % 11 === 0 ? '#bae6fd' : '#ffffff';
      ctx.fillRect(wrappedX, sy, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawShootingStars(
    ctx: CanvasRenderingContext2D,
    stars: ShootingStar[],
    starAlpha: number
  ): void {
    for (const s of stars) {
      const progress = s.life / s.maxLife;
      const fade = Math.sin(progress * Math.PI) * starAlpha;
      if (fade <= 0.02) continue;

      const tailLen = 8;
      const dx = -s.vx;
      const dy = -s.vy;
      const mag = Math.hypot(dx, dy) || 1;
      const ux = dx / mag;
      const uy = dy / mag;

      for (let i = 0; i < tailLen; i++) {
        const px = Math.round(s.x + ux * i);
        const py = Math.round(s.y + uy * i);
        ctx.globalAlpha = fade * (1 - i / tailLen);
        ctx.fillStyle = i < 2 ? '#ffffff' : '#fef08a';
        ctx.fillRect(px, py, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawCelestials(
    ctx: CanvasRenderingContext2D,
    w: number,
    _h: number,
    visuals: AtmosphereVisuals,
    sky: SkyPalette
  ): void {
    // Sun arc from 0.22 (dawn) to 0.78 (dusk)
    const t = visuals.timeOfDay;
    if (t >= 0.2 && t <= 0.8) {
      const dayProg = (t - 0.2) / 0.6;
      const sunX = Math.round(w * (0.14 + dayProg * 0.72));
      const sunY = Math.round(98 - Math.sin(dayProg * Math.PI) * 74);
      const visibility = Math.max(0.15, 1 - visuals.cloudCover * 0.65 - visuals.rainIntensity * 0.6);

      ctx.globalAlpha = visibility * 0.24;
      ctx.fillStyle = sky.sunColor;
      this.fillPixelDisc(ctx, sunX, sunY, 8);

      ctx.globalAlpha = visibility * 0.45;
      this.fillPixelDisc(ctx, sunX, sunY, 6);

      ctx.globalAlpha = visibility;
      this.fillPixelDisc(ctx, sunX, sunY, 4);
      ctx.globalAlpha = 1;
    }

    // Moon arc from 0.75 -> 1.0 -> 0.25
    if (t >= 0.72 || t <= 0.28) {
      const nightProg = t >= 0.72 ? (t - 0.72) / 0.56 : (t + 0.28) / 0.56;
      const moonX = Math.round(w * (0.18 + nightProg * 0.64));
      const moonY = Math.round(94 - Math.sin(nightProg * Math.PI) * 68);
      const moonVis = Math.max(0.1, (1 - visuals.cloudCover * 0.6) * Math.min(1, visuals.starAlpha * 1.4));

      ctx.globalAlpha = moonVis * 0.22;
      ctx.fillStyle = sky.moonColor;
      this.fillPixelDisc(ctx, moonX, moonY, 6);

      ctx.globalAlpha = moonVis;
      this.fillPixelDisc(ctx, moonX, moonY, 3);
      ctx.fillStyle = sky.skyTop;
      this.fillPixelDisc(ctx, moonX - 1, moonY - 1, 2);
      ctx.globalAlpha = 1;
    }
  }

  private drawRainbow(
    ctx: CanvasRenderingContext2D,
    w: number,
    rainbowAlpha: number,
    elapsed: number
  ): void {
    const cx = Math.round(w * 0.54);
    const cy = 108;
    const outerR = Math.min(86, Math.round(w * 0.35));
    const bands = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8'];
    const shimmer = 0.92 + Math.sin(elapsed * 0.9) * 0.08;

    for (let b = 0; b < bands.length; b++) {
      const r = outerR - b;
      ctx.fillStyle = bands[b];
      ctx.globalAlpha = rainbowAlpha * 0.16 * shimmer;
      for (let angle = Math.PI * 1.04; angle <= Math.PI * 1.96; angle += 0.022) {
        const px = Math.round(cx + Math.cos(angle) * r);
        const py = Math.round(cy + Math.sin(angle) * r * 0.72);
        if (py < 98) {
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    clouds: CloudEntity[],
    sky: SkyPalette,
    layer: number
  ): void {
    const wrapW = w + 140;
    const haze = layer === 0 ? 0.54 : layer === 1 ? 0.3 : 0.1;

    for (const c of clouds) {
      if (c.layer !== layer) continue;
      const sx = Math.round((((c.x - cameraX * c.parallax) % wrapW) + wrapW) % wrapW - 70);
      const sy = Math.round(c.y);

      const lightCol = lerpColor(sky.cloudLight, sky.skyHorizon, haze);
      const shadeCol = lerpColor(sky.cloudShade, sky.skyHorizon, haze * 0.9);
      ctx.globalAlpha = c.opacity;

      if (c.style === 'horizon_streak') {
        const half = Math.round(c.width * 0.5);
        ctx.fillStyle = shadeCol;
        ctx.fillRect(sx, sy + 1, c.width, 1);
        ctx.fillRect(sx + 6, sy + 2, Math.max(8, c.width - 14), 1);
        ctx.fillStyle = lightCol;
        ctx.fillRect(sx + 3, sy, Math.max(8, c.width - 8), 1);
        ctx.fillRect(sx + half - 4, sy - 1, Math.max(6, Math.round(c.width * 0.35)), 1);
      } else if (c.style === 'flat_veil') {
        ctx.fillStyle = shadeCol;
        ctx.fillRect(sx, sy + 2, c.width, 2);
        ctx.fillStyle = lightCol;
        ctx.fillRect(sx + 4, sy + 1, c.width - 8, 1);
        const humpW = Math.max(6, Math.round(c.width * 0.38));
        ctx.fillRect(sx + Math.round(c.width * 0.22), sy, humpW, 1);
        ctx.fillRect(sx + Math.round(c.width * 0.54), sy - 1, Math.max(4, Math.round(c.width * 0.22)), 2);
      } else if (c.style === 'wispy') {
        const wisps = 4;
        for (let i = 0; i < wisps; i++) {
          const wx = sx + Math.round((i / wisps) * c.width);
          const ww = Math.max(4, Math.round(c.width * 0.28) - (i % 2) * 2);
          const wy = sy + ((c.seed + i) % 3) - 1;
          ctx.fillStyle = shadeCol;
          ctx.fillRect(wx + 1, wy + 1, ww, 1);
          ctx.fillStyle = lightCol;
          ctx.fillRect(wx, wy, ww, 1);
        }
      } else if (c.style === 'layered_bank') {
        const tiers = 3;
        for (let t = 0; t < tiers; t++) {
          const inset = t * Math.max(3, Math.round(c.width * 0.14));
          const tw = Math.max(6, c.width - inset * 2);
          const tx = sx + inset + (t === 2 ? ((c.seed % 5) - 2) : 0);
          const ty = sy + 2 - t * 2;
          ctx.fillStyle = t === 0 ? shadeCol : lightCol;
          ctx.fillRect(tx, ty, tw, 2);
        }
      } else {
        // Varied multi-puff cumulus silhouette seeded per cloud
        const puffs = 4;
        for (let p = 0; p < puffs; p++) {
          const px = sx + Math.round((p / (puffs - 1)) * (c.width - 10));
          const mod = ((c.seed + p * 13) % 3) * 0.12;
          const pr = Math.max(2, Math.round(c.height * (p === 1 || p === 2 ? 0.58 + mod : 0.42)));
          const py = sy - (p === 1 ? 2 : p === 2 ? 1 : 0);
          ctx.fillStyle = shadeCol;
          this.fillPixelEllipse(ctx, px + 5, py + 1, pr + 1, Math.max(2, pr - 1));
          ctx.fillStyle = lightCol;
          this.fillPixelEllipse(ctx, px + 5, py, pr, Math.max(2, pr - 1));
        }
        ctx.fillStyle = shadeCol;
        ctx.fillRect(sx + 1, sy + 1, c.width - 2, 2);
        ctx.fillStyle = lightCol;
        ctx.fillRect(sx + 3, sy, c.width - 6, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private computeCloudShadowSpans(
    cameraX: number,
    w: number,
    clouds: CloudEntity[],
    visuals: AtmosphereVisuals
  ): Array<{ startX: number; endX: number; strength: number }> {
    const spans: Array<{ startX: number; endX: number; strength: number }> = [];
    if (visuals.sunlightIntensity < 0.15) return spans;
    const wrapW = w + 140;

    for (const c of clouds) {
      if (c.layer !== 2) continue;
      const sx = (((c.x - cameraX * c.parallax) % wrapW) + wrapW) % wrapW - 70;
      const worldStart = cameraX + sx + 2;
      const worldEnd = worldStart + c.width - 4;
      spans.push({
        startX: worldStart,
        endX: worldEnd,
        strength: 0.24 * c.density * visuals.sunlightIntensity,
      });
    }
    return spans;
  }

  private drawSunbeams(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    elapsed: number,
    visuals: AtmosphereVisuals
  ): void {
    const beamStrength = visuals.sunlightIntensity * (1 - visuals.cloudCover * 1.1) * 0.08;
    if (beamStrength <= 0.005) return;

    ctx.fillStyle = '#fff9d6';
    for (let i = 0; i < 3; i++) {
      const baseScreenX = ((i * 92 - cameraX * 0.12 + elapsed * 1.0) % (w + 80) + (w + 80)) % (w + 80) - 40;
      ctx.globalAlpha = beamStrength * (0.7 + 0.3 * Math.sin(elapsed * 0.6 + i));
      for (let y = 0; y < 112; y += 2) {
        const xOff = Math.round(baseScreenX + y * 0.28);
        const bw = 8 + Math.round(y * 0.06);
        ctx.fillRect(xOff, y, bw, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawParallaxHills(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    sky: SkyPalette
  ): void {
    ctx.fillStyle = sky.farHill;
    for (let x = 0; x < w; x++) {
      const wx = x + cameraX * 0.14;
      const hy = Math.round(84 + Math.sin(wx * 0.016) * 9 + Math.cos(wx * 0.034) * 4);
      ctx.fillRect(x, hy, 1, 116 - hy);
    }

    ctx.fillStyle = sky.midHill;
    for (let x = 0; x < w; x++) {
      const wx = x + cameraX * 0.32;
      const hy = Math.round(95 + Math.sin(wx * 0.024 + 2.1) * 6 + Math.cos(wx * 0.05) * 3);
      const pineBump = Math.floor(wx) % 11 < 2 ? -2 : 0;
      ctx.fillRect(x, hy + pineBump, 1, 118 - (hy + pineBump));
    }
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cameraX: number,
    chunks: WorldChunk[],
    pal: (typeof SEASON_PALETTES)[Season],
    sky: SkyPalette,
    visuals: AtmosphereVisuals,
    getCloudShadowAt: (worldX: number) => number,
    elapsed: number
  ): void {
    const brooks = chunks.map((c) => c.brook).filter((b): b is NonNullable<typeof b> => b !== null);
    const seedRef = 4219;

    // Moon screen X for night water shimmer reflection
    const t = visuals.timeOfDay;
    const moonActive = visuals.nightFactor > 0.25 && (t >= 0.72 || t <= 0.28);
    const nightProg = t >= 0.72 ? (t - 0.72) / 0.56 : (t + 0.28) / 0.56;
    const moonScreenX = Math.round(w * (0.18 + nightProg * 0.64));
    const moonVis = Math.max(0.15, 1 - visuals.cloudCover * 0.55) * visuals.nightFactor;

    for (let sx = 0; sx < w; sx++) {
      const wx = Math.floor(cameraX + sx);
      const gy = getTerrainY(wx);
      const shade = getCloudShadowAt(wx);

      // Subtle biome-tinted ground palette
      const chunkIdx = Math.floor(wx / CHUNK_WIDTH);
      const chunkObj = chunks.find((c) => c.index === chunkIdx);
      const biome = chunkObj ? chunkObj.biome : getBiomeAtWorldX(wx, seedRef);

      let biomeGrassTip = pal.grassTip[0];
      let biomeGrassBase = pal.grassBase[0];
      let isSandCoast = false;

      if (biome === 'tall_grassland') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#556145', 0.36);
        biomeGrassBase = lerpColor(biomeGrassBase, '#22291a', 0.4);
      } else if (biome === 'bamboo_grove') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#2f5954', 0.28);
        biomeGrassBase = lerpColor(biomeGrassBase, '#162b26', 0.32);
      } else if (biome === 'pine_highland') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#475569', 0.34);
        biomeGrassBase = lerpColor(biomeGrassBase, '#1e293b', 0.36);
      } else if (biome === 'wetland_marsh') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#4d5c32', 0.28);
        biomeGrassBase = lerpColor(biomeGrassBase, '#242e18', 0.34);
      } else if (biome === 'ancient_sanctuary') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#33524d', 0.34);
        biomeGrassBase = lerpColor(biomeGrassBase, '#152928', 0.36);
      } else if (biome === 'spider_lily_valley') {
        biomeGrassTip = lerpColor(biomeGrassTip, '#4f2c34', 0.48);
        biomeGrassBase = lerpColor(biomeGrassBase, '#24141c', 0.52);
      } else if (biome === 'misty_coast') {
        biomeGrassTip = '#8a7f6c';
        biomeGrassBase = '#615749';
        isSandCoast = true;
      }

      const inBrook = brooks.find((b) => wx >= b.startX && wx <= b.endX);
      if (inBrook) {
        const edgeDist = Math.min(wx - inBrook.startX, inBrook.endX - wx);
        const depth = inBrook.isCoast
          ? Math.min(7, Math.max(2, Math.floor(edgeDist * 0.42) + 1))
          : Math.min(4, Math.max(2, Math.floor(edgeDist * 0.35) + 1));
        const waterY = gy + 1;
        const baseSurf = inBrook.isCoast ? '#3c5e75' : pal.waterSurface;
        const baseDeep = inBrook.isCoast ? '#182b3b' : pal.waterDeep;
        const surfColor = lerpColor(baseSurf, sky.skyHorizon, 0.35);
        ctx.fillStyle = shade > 0.05 ? darkenColor(surfColor, shade) : surfColor;
        ctx.fillRect(sx, waterY, 1, 1);

        const deepColor = shade > 0.05 ? darkenColor(baseDeep, shade) : baseDeep;
        ctx.fillStyle = deepColor;
        ctx.fillRect(sx, waterY + 1, 1, depth);

        // Coastal surf lapping foam near shoreline edges
        if (inBrook.isCoast) {
          const waveReach = 3 + Math.sin(elapsed * 2.1 + wx * 0.05) * 2.2;
          if (edgeDist <= waveReach) {
            ctx.fillStyle = '#cbd5e1';
            ctx.globalAlpha = 0.55;
            ctx.fillRect(sx, waterY, 1, 1);
            ctx.globalAlpha = 1;
          }
        }

        // Moon & starlight reflection shimmer on water at night
        if (moonActive) {
          const distMoon = Math.abs(sx - moonScreenX);
          if (distMoon < 13) {
            const shimmerWave = Math.sin(elapsed * 3.2 + wx * 0.7) > 0.05;
            if (shimmerWave && distMoon < 10 - (wx % 4)) {
              ctx.globalAlpha = moonVis * (1 - distMoon / 14) * 0.85;
              ctx.fillStyle = distMoon < 4 ? '#fef9c3' : sky.moonColor;
              ctx.fillRect(sx, waterY, 1, 1);
              if (depth >= 3 && (wx + Math.floor(elapsed * 3)) % 3 === 0) {
                ctx.fillRect(sx, waterY + 2, 1, 1);
              }
              ctx.globalAlpha = 1;
            }
          } else if ((wx * 13 + Math.floor(elapsed * 2.5)) % 29 === 0) {
            ctx.globalAlpha = moonVis * 0.55;
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(sx, waterY, 1, 1);
            ctx.globalAlpha = 1;
          }
        } else if ((wx + Math.floor(elapsed * 4)) % 15 === 0 && visuals.nightFactor < 0.8) {
          ctx.fillStyle = lightenColor(surfColor, 0.35);
          ctx.fillRect(sx, waterY, 1, 1);
        }

        ctx.fillStyle = isSandCoast ? '#5c5244' : pal.soilTop;
        ctx.fillRect(sx, waterY + depth + 1, 1, 3);
        ctx.fillStyle = pal.soilDeep;
        ctx.fillRect(sx, waterY + depth + 4, 1, h - (waterY + depth + 4));
      } else {
        const topGrass = shade > 0.04 ? darkenColor(biomeGrassTip, shade * 0.9) : biomeGrassTip;
        const midGrass = shade > 0.04 ? darkenColor(biomeGrassBase, shade * 0.9) : biomeGrassBase;
        ctx.fillStyle = topGrass;
        ctx.fillRect(sx, gy, 1, 2);
        ctx.fillStyle = midGrass;
        ctx.fillRect(sx, gy + 2, 1, 2);
        ctx.fillStyle = shade > 0.04 ? darkenColor(pal.soilTop, shade * 0.6) : pal.soilTop;
        ctx.fillRect(sx, gy + 4, 1, 4);
        ctx.fillStyle = pal.soilDeep;
        ctx.fillRect(sx, gy + 8, 1, h - (gy + 8));
      }
    }
  }

  private drawTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    tree: TreeEntity,
    season: Season,
    pal: (typeof SEASON_PALETTES)[Season],
    visuals: AtmosphereVisuals,
    cloudShade: number,
    elapsed: number
  ): void {
    const trunkDark =
      tree.kind === 'birch'
        ? '#b8b2a6'
        : tree.kind === 'spirit_ancient'
        ? '#7d7382'
        : pal.trunkDark;
    const trunkLight =
      tree.kind === 'birch'
        ? '#e8e3d8'
        : tree.kind === 'spirit_ancient'
        ? '#b5abbf'
        : pal.trunkLight;

    const shadeAmount = cloudShade * 0.85;
    const tDark = shadeAmount > 0.04 ? darkenColor(trunkDark, shadeAmount) : trunkDark;
    const tLight = shadeAmount > 0.04 ? darkenColor(trunkLight, shadeAmount) : trunkLight;
    const trunkW =
      tree.kind === 'spirit_ancient' || tree.kind === 'mushroom_oak'
        ? 4
        : tree.kind === 'sapling'
        ? 1
        : 2;

    if (tree.fallState !== 'standing') {
      // Grounded stump left behind
      if (tree.kind !== 'bamboo') {
        ctx.fillStyle = tDark;
        ctx.fillRect(sx - Math.floor(trunkW / 2), gy - 2, trunkW, 3);
        ctx.fillStyle = tLight;
        ctx.fillRect(sx - Math.floor(trunkW / 2), gy - 2, trunkW, 1);
      }

      const angle = tree.fallDir * tree.fallAngle;
      ctx.save();
      ctx.translate(sx, gy - 2);
      ctx.rotate(angle);
      this.drawTreeBody(ctx, 0, 2, tree, season, pal, visuals, cloudShade, elapsed, tDark, tLight, trunkW, true);
      ctx.restore();
      return;
    }

    const shakeX =
      tree.shakeTimer > 0
        ? Math.round(Math.sin(tree.shakeTimer * 52) * (tree.shakeTimer / 0.42) * 2 * tree.shakeDir)
        : 0;

    this.drawTreeBody(
      ctx,
      sx + shakeX,
      gy,
      tree,
      season,
      pal,
      visuals,
      cloudShade,
      elapsed,
      tDark,
      tLight,
      trunkW,
      false
    );
  }

  private drawTreeBody(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    tree: TreeEntity,
    season: Season,
    pal: (typeof SEASON_PALETTES)[Season],
    visuals: AtmosphereVisuals,
    cloudShade: number,
    elapsed: number,
    tDark: string,
    tLight: string,
    trunkW: number,
    isFallen: boolean
  ): void {
    const shadeAmount = cloudShade * 0.85;
    const sway = isFallen
      ? 0
      : Math.round(
          Math.sin(elapsed * (1.1 + visuals.windStrength * 1.4) + tree.swayOffset) *
            (0.4 + visuals.windStrength * 1.6)
        );

    // Bamboo grove simplified chunky render
    if (tree.kind === 'bamboo') {
      const stalkOffsets = [-2, 2];
      for (let s = 0; s < stalkOffsets.length; s++) {
        const bx = sx + stalkOffsets[s];
        const bh = Math.round(tree.height * (0.8 + s * 0.15));
        const bSway = isFallen
          ? 0
          : Math.round(
              Math.sin(elapsed * (1.4 + visuals.windStrength * 1.5) + tree.swayOffset + s * 0.7) *
                (0.4 + visuals.windStrength * 1.2)
            );
        const colMain = shadeAmount > 0.04 ? darkenColor('#4ca65b', shadeAmount) : '#4ca65b';
        const colNode = shadeAmount > 0.04 ? darkenColor('#2a6337', shadeAmount) : '#2a6337';
        const colLeaf = shadeAmount > 0.04 ? darkenColor('#86db7d', shadeAmount) : '#86db7d';
        for (let py = 0; py < bh; py++) {
          const prog = py / bh;
          const px = bx + Math.round(bSway * prog);
          ctx.fillStyle = py % 5 === 0 ? colNode : colMain;
          ctx.fillRect(px, gy - py, 1, 1);
          if (py > bh * 0.5 && py % 6 === 0) {
            ctx.fillStyle = colLeaf;
            const side = (py + s) % 2 === 0 ? 1 : -1;
            ctx.fillRect(px + side, gy - py - 1, 2, 1);
          }
        }
      }
      return;
    }

    const trunkTopY = gy - Math.round(tree.height * 0.62);

    ctx.fillStyle = tDark;
    ctx.fillRect(sx - Math.floor(trunkW / 2), trunkTopY, trunkW, gy - trunkTopY + (isFallen ? -2 : 1));
    if (trunkW >= 2) {
      ctx.fillStyle = tLight;
      ctx.fillRect(sx - Math.floor(trunkW / 2), trunkTopY, 1, gy - trunkTopY + (isFallen ? -2 : 0));
    }

    // Visual notch when tapped multiple times
    if (!isFallen && tree.hitCount > 0) {
      ctx.fillStyle = '#18100a';
      ctx.fillRect(sx - Math.floor(trunkW / 2), gy - 4, Math.min(trunkW, tree.hitCount >= 2 ? 2 : 1), 1);
    }

    if (tree.kind === 'birch') {
      ctx.fillStyle = '#4f4a45';
      for (let by = trunkTopY + 3; by < gy - 2; by += 5) {
        ctx.fillRect(sx - 1 + (by % 2), by, 1, 1);
      }
    }

    if (tree.kind === 'mushroom_oak') {
      const glow = 0.7 + 0.3 * Math.sin(elapsed * 2.1 + tree.swayOffset);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(sx - 3, gy - 5, 2, 1);
      ctx.fillRect(sx + 2, gy - 8, 2, 1);
      ctx.globalAlpha = 1;
    }

    if (tree.kind === 'spirit_ancient') {
      const pulse = 0.7 + 0.3 * Math.sin(elapsed * 2.2);
      ctx.fillStyle = '#fde68a';
      ctx.globalAlpha = pulse;
      ctx.fillRect(sx, gy - 7, 1, 2);
      ctx.globalAlpha = 1;
    }

    const cx = sx + sway;
    const cy = gy - tree.height + Math.round(tree.canopyRadius * 0.45);
    const r = tree.canopyRadius;

    let baseCol = pal.foliageCommon[0];
    let hiCol = pal.foliageCommon[1];
    let deepCol = pal.foliageCommon[2];

    if (tree.kind === 'sakura') {
      baseCol = season === 'winter' ? '#b8cde0' : '#f29cb8';
      hiCol = season === 'winter' ? '#e6f2fa' : '#ffd1e1';
      deepCol = season === 'winter' ? '#7b97b3' : '#cc6e8f';
    } else if (tree.kind === 'maple') {
      baseCol = season === 'autumn' ? '#d9482b' : season === 'spring' ? '#5bb35b' : '#3a8c45';
      hiCol = season === 'autumn' ? '#ff8b42' : season === 'spring' ? '#85d477' : '#5fb361';
      deepCol = season === 'autumn' ? '#9c281b' : '#286332';
    } else if (tree.kind === 'ginkgo') {
      baseCol = season === 'autumn' ? '#eab308' : season === 'winter' ? '#cbd5e1' : '#84cc16';
      hiCol = season === 'autumn' ? '#fef08a' : season === 'winter' ? '#f1f5f9' : '#bef264';
      deepCol = season === 'autumn' ? '#a16207' : season === 'winter' ? '#94a3b8' : '#4d7c0f';
    } else if (tree.kind === 'mushroom_oak') {
      baseCol = '#3b8c6e';
      hiCol = '#6ee7b7';
      deepCol = '#1f5244';
    } else if (tree.kind === 'crystal_tree') {
      baseCol = '#3ec4c9';
      hiCol = '#9ef7f2';
      deepCol = '#207a85';
    } else if (tree.kind === 'lantern_tree') {
      baseCol = season === 'winter' ? '#587b8c' : '#3f8a6e';
      hiCol = season === 'winter' ? '#9bc2d4' : '#73c79e';
      deepCol = '#245245';
    } else if (tree.kind === 'spirit_ancient') {
      baseCol = '#4cb888';
      hiCol = '#b5f5be';
      deepCol = '#29735b';
    } else if (tree.kind === 'willow') {
      baseCol = season === 'autumn' ? '#c99f3c' : '#539e5a';
      hiCol = season === 'autumn' ? '#f0ca5b' : '#85cc78';
      deepCol = season === 'autumn' ? '#8f6c22' : '#356b3e';
    } else if (tree.kind === 'red_camellia') {
      baseCol = '#3b242c';
      hiCol = '#6e3b46';
      deepCol = '#24141a';
    } else if (tree.kind === 'driftwood_pine') {
      baseCol = season === 'winter' ? '#6e8799' : '#3d5e58';
      hiCol = season === 'winter' ? '#a5bfcf' : '#658f87';
      deepCol = '#243836';
    }

    if (shadeAmount > 0.04) {
      baseCol = darkenColor(baseCol, shadeAmount);
      hiCol = darkenColor(hiCol, shadeAmount);
      deepCol = darkenColor(deepCol, shadeAmount);
    }

    if (tree.kind === 'pine' || tree.kind === 'driftwood_pine') {
      const tiers = 3;
      const windLean = tree.kind === 'driftwood_pine' ? 2 : 0;
      for (let t = 0; t < tiers; t++) {
        const tierY = gy - tree.height + t * Math.round((tree.height * 0.56) / tiers);
        const tierW = Math.round(r * (0.5 + t * 0.24));
        const tierH = Math.round(tree.height * 0.25);
        for (let row = 0; row < tierH; row++) {
          const rw = Math.max(1, Math.round((row / tierH) * tierW));
          ctx.fillStyle = row === 0 && season === 'winter' ? '#e8f4fc' : t === 0 ? hiCol : baseCol;
          ctx.fillRect(cx + windLean - rw, tierY + row, rw * 2, 1);
        }
      }
      return;
    }

    if (tree.kind === 'willow') {
      this.fillPixelEllipse(ctx, cx, cy, r, Math.round(r * 0.72), deepCol);
      this.fillPixelEllipse(ctx, cx - 1, cy - 1, Math.round(r * 0.8), Math.round(r * 0.55), baseCol);
      for (let vx = -r + 2; vx <= r - 2; vx += 3) {
        const vLen = isFallen ? Math.round(r * 0.45) : Math.round(tree.height * 0.38);
        const vineSway = isFallen
          ? 0
          : Math.round(Math.sin(elapsed * 1.8 + vx) * (0.4 + visuals.windStrength * 1.3));
        ctx.fillStyle = vx % 2 === 0 ? baseCol : hiCol;
        ctx.fillRect(cx + vx + vineSway, cy + 1, 1, vLen);
      }
      return;
    }

    // Simplified 3-cluster chunky canopy
    const clusters =
      tree.kind === 'sapling'
        ? [{ dx: 0, dy: 0, rad: r }]
        : [
            { dx: -Math.round(r * 0.4), dy: 1, rad: Math.round(r * 0.72) },
            { dx: Math.round(r * 0.4), dy: 2, rad: Math.round(r * 0.68) },
            { dx: 0, dy: -Math.round(r * 0.2), rad: Math.round(r * 0.86) },
          ];

    for (const cl of clusters) {
      this.fillPixelEllipse(ctx, cx + cl.dx, cy + cl.dy + 1, cl.rad, Math.round(cl.rad * 0.78), deepCol);
    }
    for (const cl of clusters) {
      this.fillPixelEllipse(ctx, cx + cl.dx, cy + cl.dy, Math.max(1, cl.rad - 1), Math.max(1, Math.round((cl.rad - 1) * 0.74)), baseCol);
    }
    for (const cl of clusters) {
      this.fillPixelEllipse(
        ctx,
        cx + cl.dx - 1,
        cy + cl.dy - 1,
        Math.max(1, Math.round(cl.rad * 0.45)),
        Math.max(1, Math.round(cl.rad * 0.35)),
        hiCol
      );
    }

    if (season === 'winter' && tree.kind !== 'crystal_tree') {
      ctx.fillStyle = shadeAmount > 0.04 ? darkenColor('#e8f4fc', shadeAmount) : '#e8f4fc';
      this.fillPixelEllipse(ctx, cx, cy - Math.round(r * 0.55), Math.round(r * 0.6), 2);
    }

    if (tree.hasFruit && season !== 'winter') {
      const fPal = pal.fruitColors[tree.seed % pal.fruitColors.length];
      for (let f = 0; f < tree.fruitCount; f++) {
        const fx = cx + ((hashInt(tree.seed + f * 31) % Math.max(4, r * 1.2)) - r * 0.6);
        const fy = cy + ((hashInt(tree.seed + f * 57) % Math.max(3, r * 0.8)) - r * 0.3);
        ctx.fillStyle = fPal.body;
        ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }

    if (tree.kind === 'lantern_tree') {
      for (let l = 0; l < 3; l++) {
        const lx = Math.round(cx + (l - 1) * (r * 0.55));
        const ly = Math.round(cy + r * 0.45 + (l % 2) * 2);
        ctx.fillStyle = '#5c4b3b';
        ctx.fillRect(lx, ly - 2, 1, 2);
        const glow = 0.75 + 0.25 * Math.sin(elapsed * 2.5 + l * 1.3);
        ctx.globalAlpha = glow;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(lx, ly, 2, 2);
        ctx.globalAlpha = 1;
      }
    }

    if (tree.kind === 'red_camellia') {
      for (let f = 0; f < 5; f++) {
        const fx = cx + ((hashInt(tree.seed + f * 41) % Math.max(4, r * 1.3)) - r * 0.65);
        const fy = cy + ((hashInt(tree.seed + f * 67) % Math.max(3, r * 0.9)) - r * 0.35);
        ctx.fillStyle = f % 2 === 0 ? '#ef4444' : '#fb7185';
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 1);
      }
    }
  }

  private drawFlower(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    flower: FlowerEntity,
    spiritX: number,
    visuals: AtmosphereVisuals,
    cloudShade: number,
    elapsed: number
  ): void {
    const distToSpirit = flower.x - spiritX;
    const spiritPush = Math.abs(distToSpirit) < 10 ? (distToSpirit >= 0 ? 1.5 : -1.5) : 0;
    const sway = Math.round(
      Math.sin(elapsed * 2.0 + flower.swayPhase) * (0.4 + visuals.windStrength) + spiritPush
    );
    const stemCol = cloudShade > 0.04 ? darkenColor('#427d43', cloudShade) : '#427d43';

    ctx.fillStyle = stemCol;
    ctx.fillRect(sx, gy - flower.height, 1, flower.height);
    const headX = sx + sway;
    const headY = gy - flower.height;

    if (flower.kind === 'daisy') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(headX - 1, headY, 3, 1);
      ctx.fillRect(headX, headY - 1, 1, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(headX, headY, 1, 1);
    } else if (flower.kind === 'poppy') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(headX - 1, headY - 1, 3, 2);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(headX, headY, 1, 1);
    } else if (flower.kind === 'bluebell') {
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(headX, headY - 1, 2, 2);
      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(headX + 1, headY, 1, 1);
    } else if (flower.kind === 'lavender') {
      ctx.fillStyle = '#a78bfa';
      ctx.fillRect(headX, headY - 3, 1, 4);
      ctx.fillStyle = '#ddd6fe';
      ctx.fillRect(headX, headY - 2, 1, 1);
    } else if (flower.kind === 'snowdrop') {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(headX, headY, 2, 2);
    } else if (flower.kind === 'chrysanthemum') {
      const cols = ['#f59e0b', '#fb7185', '#facc15'];
      ctx.fillStyle = cols[flower.colorVariant % cols.length];
      ctx.fillRect(headX - 1, headY - 1, 3, 2);
    } else if (flower.kind === 'sunflower') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(headX - 2, headY - 2, 5, 5);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(headX - 1, headY - 1, 3, 3);
    } else if (flower.kind === 'lantern_bell') {
      ctx.fillStyle = stemCol;
      ctx.fillRect(headX, headY - 2, 2, 1);
      const glow = 0.7 + 0.3 * Math.sin(elapsed * 2.4 + flower.swayPhase);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(headX + 1, headY - 1, 2, 3);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(headX + 1, headY, 1, 1);
      ctx.globalAlpha = 1;
    } else if (flower.kind === 'moon_lotus') {
      const glow = 0.6 + 0.4 * Math.sin(elapsed * 2.2 + flower.swayPhase);
      ctx.globalAlpha = visuals.nightFactor > 0.3 ? glow : 0.85;
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(headX - 1, headY - 1, 3, 2);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(headX, headY - 1, 1, 1);
      ctx.globalAlpha = 1;
    } else if (flower.kind === 'star_orchid') {
      const pulse = 0.7 + 0.3 * Math.sin(elapsed * 2.8 + flower.swayPhase);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#f0abfc';
      ctx.fillRect(headX - 1, headY - 1, 3, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(headX, headY, 1, 1);
      ctx.globalAlpha = 1;
    } else if (flower.kind === 'spider_lily') {
      const glow = 0.8 + 0.2 * Math.sin(elapsed * 2.2 + flower.swayPhase);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(headX - 2, headY - 1, 5, 1);
      ctx.fillRect(headX - 1, headY - 2, 3, 1);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(headX - 2, headY - 2, 1, 1);
      ctx.fillRect(headX + 2, headY - 2, 1, 1);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(headX, headY - 3, 1, 1);
      ctx.globalAlpha = 1;
    } else if (flower.kind === 'sea_thrift') {
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(headX - 1, headY - 1, 3, 2);
      ctx.fillStyle = '#fbcfe8';
      ctx.fillRect(headX, headY - 1, 1, 1);
    }
  }

  private drawGrassTuft(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    tuft: GrassTuft,
    biome: BiomeType,
    pal: (typeof SEASON_PALETTES)[Season],
    spiritX: number,
    windStrength: number,
    cloudShade: number,
    elapsed: number
  ): void {
    const distToSpirit = tuft.x - spiritX;
    const isTall = tuft.height >= 6;
    let spiritBend = 0;
    if (Math.abs(distToSpirit) < 5) {
      spiritBend = distToSpirit >= 0 ? (isTall ? 3 : 2) : isTall ? -3 : -2;
    } else if (Math.abs(distToSpirit) < 11) {
      spiritBend = distToSpirit >= 0 ? 2 : -2;
    }

    const waveAmp = isTall ? 0.8 + windStrength * 2.2 : 0.5 + windStrength * 1.8;
    const windBend = Math.sin(elapsed * (2.0 + windStrength * 2.4) + tuft.phase) * waveAmp;
    const totalBend = Math.round(windBend + spiritBend);

    let rawBase = pal.grassBase[tuft.tone % 3];
    let rawTip = pal.grassTip[tuft.tone % 3];
    if (biome === 'tall_grassland') {
      rawBase = lerpColor(rawBase, '#22291a', 0.32);
      rawTip = lerpColor(rawTip, '#647052', 0.32);
    } else if (biome === 'spider_lily_valley') {
      rawBase = lerpColor(rawBase, '#2b1820', 0.55);
      rawTip = lerpColor(rawTip, '#5c313b', 0.55);
    } else if (biome === 'misty_coast') {
      rawBase = '#4b594d';
      rawTip = '#808f7c';
    }

    const baseCol = cloudShade > 0.04 ? darkenColor(rawBase, cloudShade) : rawBase;
    const tipCol = cloudShade > 0.04 ? darkenColor(rawTip, cloudShade) : rawTip;

    for (let b = 0; b < tuft.blades; b++) {
      const bx = sx + (b - 1) * (isTall ? 1 : 2);
      const bh = Math.max(2, tuft.height - (b % 2));
      for (let py = 0; py < bh; py++) {
        const bendProgress = py / bh;
        const curve = isTall ? Math.pow(bendProgress, 1.35) : bendProgress;
        const px = bx + Math.round(totalBend * curve);
        const isTipPixel = isTall ? py >= bh - 2 : py === bh - 1;
        ctx.fillStyle = isTipPixel ? tipCol : baseCol;
        ctx.fillRect(px, gy - py, 1, 1);
      }
    }
  }

  private drawCreature(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    c: CreatureEntity,
    visuals: AtmosphereVisuals,
    elapsed: number
  ): void {
    const dir = c.facing;
    const flap = Math.sin(elapsed * ((c.startleTimer ?? 0) > 0 ? 26 : 12) + c.animPhase) > 0;
    const y = Math.round(gy - c.yOffset);

    if ((c.startleTimer ?? 0) > 0.95) {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sx, y - 11, 1, 2);
      ctx.fillRect(sx, y - 8, 1, 1);
    }

    if (c.kind === 'butterfly' || c.kind === 'glow_moth') {
      const isRare = c.kind === 'glow_moth';
      const col = isRare ? '#5eead4' : c.animPhase > 3 ? '#fbbf24' : '#f472b6';
      ctx.fillStyle = col;
      if (flap) {
        ctx.fillRect(sx - 1, y - 2, 1, 2);
        ctx.fillRect(sx + 1, y - 2, 1, 2);
      } else {
        ctx.fillRect(sx - 1, y - 1, 3, 1);
      }
      ctx.fillStyle = isRare ? '#ecfeff' : '#3f2e21';
      ctx.fillRect(sx, y - 1, 1, 2);
      return;
    }

    if (c.kind === 'dragonfly') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 1, y, 3, 1);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(sx, y - (flap ? 1 : 0), 2, 1);
      return;
    }

    if (c.kind === 'stardust_sprite') {
      const bob = Math.round(Math.sin(elapsed * 3.5 + c.animPhase) * 2);
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(sx - 2, y + bob - 2, 5, 5);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, y + bob - 1, 3, 3);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(sx, y + bob - 2, 1, 1);
      return;
    }

    if (c.kind === 'sparrow') {
      ctx.fillStyle = '#8c6244';
      ctx.fillRect(sx - 1, y - 3, 3, 2);
      ctx.fillStyle = '#d6c3b0';
      ctx.fillRect(sx, y - 2, 2, 1);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx + (dir > 0 ? 2 : -2), y - 3, 1, 1);
      ctx.fillStyle = '#291d14';
      ctx.fillRect(sx, y - 1, 1, 1);
      return;
    }

    if (c.kind === 'owl') {
      const awake = visuals.nightFactor > 0.35;
      ctx.fillStyle = c.rarity === 'mythic' ? '#f1f5f9' : '#785a46';
      ctx.fillRect(sx - 2, y - 5, 4, 5);
      ctx.fillStyle = c.rarity === 'mythic' ? '#cbd5e1' : '#b89b84';
      ctx.fillRect(sx - 1, y - 3, 2, 2);
      ctx.fillStyle = awake ? '#facc15' : '#292524';
      ctx.fillRect(sx - 1, y - 4, 1, 1);
      ctx.fillRect(sx + 1, y - 4, 1, 1);
      return;
    }

    if (c.kind === 'frog') {
      const hopY = c.state === 'hop' ? -2 : 0;
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(sx - 1, y - 2 + hopY, 3, 2);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(sx + (dir > 0 ? 1 : -1), y - 3 + hopY, 1, 1);
      return;
    }

    if (c.kind === 'hedgehog') {
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(sx - 2, y - 3, 4, 3);
      ctx.fillStyle = '#d6c3a5';
      ctx.fillRect(sx + (dir > 0 ? 1 : -2), y - 2, 2, 2);
      return;
    }

    if (c.kind === 'squirrel') {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(sx - 1, y - 3, 3, 3);
      // Bushy tail
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx + (dir > 0 ? -3 : 2), y - 5, 2, 3);
      return;
    }

    if (c.kind === 'rabbit') {
      const hopY = c.state === 'hop' ? -2 : 0;
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(sx - 2, y - 3 + hopY, 4, 3);
      // Ears
      ctx.fillRect(sx + (dir > 0 ? 0 : -1), y - 6 + hopY, 1, 3);
      ctx.fillRect(sx + (dir > 0 ? 1 : -2), y - 5 + hopY, 1, 2);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(sx + (dir > 0 ? 2 : -2), y - 2 + hopY, 1, 1);
      return;
    }

    if (c.kind === 'red_fox' || c.kind === 'spirit_fox') {
      const isSpirit = c.kind === 'spirit_fox';
      const body = isSpirit ? '#f1f5f9' : '#ea580c';
      const tip = isSpirit ? '#7dd3fc' : '#ffffff';
      // Compact chunky body
      ctx.fillStyle = body;
      ctx.fillRect(sx - 2, y - 3, 4, 2);
      ctx.fillStyle = isSpirit ? '#bae6fd' : '#431407';
      ctx.fillRect(sx - 2, y - 1, 1, 1);
      ctx.fillRect(sx + 1, y - 1, 1, 1);
      const hx = sx + (dir > 0 ? 1 : -3);
      ctx.fillStyle = body;
      ctx.fillRect(hx, y - 5, 2, 2);
      ctx.fillRect(hx, y - 6, 1, 1);
      ctx.fillRect(hx + 1, y - 6, 1, 1);
      const tx = sx + (dir > 0 ? -4 : 2);
      ctx.fillRect(tx, y - 4, 2, 1);
      ctx.fillStyle = tip;
      ctx.fillRect(tx + (dir > 0 ? -1 : 2), y - 4, 1, 1);
      return;
    }

    if (c.kind === 'white_fawn') {
      // Compact white deer/fawn
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx - 3, y - 5, 6, 3);
      ctx.fillRect(sx - 2, y - 2, 1, 2);
      ctx.fillRect(sx + 1, y - 2, 1, 2);
      const hx = sx + (dir > 0 ? 2 : -3);
      ctx.fillRect(hx, y - 8, 2, 3);
      ctx.fillRect(hx + (dir > 0 ? 0 : -1), y - 9, 2, 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(hx, y - 10, 1, 1);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 1, y - 4, 1, 1);
      return;
    }

    if (c.kind === 'koi') {
      const wag = Math.sin(elapsed * 6 + c.animPhase) > 0 ? 1 : 0;
      const bodyCol = c.animPhase > 3 ? '#fb923c' : '#facc15';
      ctx.fillStyle = bodyCol;
      ctx.fillRect(sx - 1, y, 3, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, y, 1, 1);
      ctx.fillStyle = bodyCol;
      ctx.fillRect(sx + (dir > 0 ? -2 : 2), y + wag, 1, 1);
      return;
    }

    if (c.kind === 'snail') {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx - 1, y - 1, 3, 1);
      ctx.fillStyle = '#a16207';
      ctx.fillRect(sx - 1, y - 2, 2, 1);
      return;
    }

    if (c.kind === 'white_heron') {
      const wingUp = c.state === 'flutter' && Math.sin(elapsed * 14) > 0;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx - 1, y - 3, 1, 3);
      ctx.fillRect(sx + 1, y - 3, 1, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx - 2, y - 5, 4, 2);
      if (c.state === 'flutter') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sx - 3, wingUp ? y - 7 : y - 4, 6, 1);
      }
      const nx = sx + (dir > 0 ? 1 : -2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx, y - 8, 1, 3);
      ctx.fillRect(nx + (dir > 0 ? 0 : -1), y - 9, 2, 1);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(nx + (dir > 0 ? 2 : -2), y - 9, 1, 1);
      return;
    }

    if (c.kind === 'moss_cat') {
      const tailWag = Math.round(Math.sin(elapsed * 2.2 + c.animPhase));
      // Curled mossy body
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(sx - 3, y - 3, 6, 3);
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(sx - 2, y - 4, 4, 2);
      // Tiny leaf-ears
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 2, y - 5, 1, 1);
      ctx.fillRect(sx + 1, y - 5, 1, 1);
      // Gentle swaying tail
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(sx + 3, y - 2 + tailWag, 2, 1);
      // Eyes blink occasionally
      const blink = Math.sin(elapsed * 1.1 + c.animPhase) > -0.82;
      if (blink) {
        ctx.fillStyle = visuals.nightFactor > 0.35 ? '#fef08a' : '#1e293b';
        ctx.fillRect(sx - 1, y - 3, 1, 1);
        ctx.fillRect(sx + 1, y - 3, 1, 1);
      }
      return;
    }

    if (c.kind === 'sea_crab') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx - 2, y - 2, 4, 2);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(sx - 3, y - 3, 1, 1);
      ctx.fillRect(sx + 2, y - 3, 1, 1);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(sx - 2, y, 1, 1);
      ctx.fillRect(sx + 1, y, 1, 1);
      return;
    }

    if (c.kind === 'sea_gull') {
      ctx.fillStyle = '#f8fafc';
      if (flap) {
        ctx.fillRect(sx - 2, y - 3, 2, 1);
        ctx.fillRect(sx + 1, y - 3, 2, 1);
      } else {
        ctx.fillRect(sx - 2, y - 1, 5, 1);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx - 1, y - 2, 3, 1);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx + (dir > 0 ? 2 : -2), y - 2, 1, 1);
    }
  }

  private drawSpirit(
    ctx: CanvasRenderingContext2D,
    spirit: SpiritState,
    cameraX: number,
    elapsed: number,
    visuals: AtmosphereVisuals
  ): void {
    // Soft trailing light motes
    for (const t of spirit.trail) {
      const tx = Math.round(t.x - cameraX);
      const ty = Math.round(t.y);
      const alpha = Math.max(0, 1 - t.age / t.maxAge) * 0.65;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(tx, ty, 1, 1);
    }
    ctx.globalAlpha = 1;

    const sx = Math.round(spirit.x - cameraX);
    const resting = spirit.isResting;
    const bob = resting
      ? Math.sin(elapsed * 1.4) * 0.3
      : Math.sin(spirit.walkCycle) * 0.8 + Math.sin(elapsed * 2.4) * 0.5;
    const sy = Math.round(spirit.y - spirit.hopHeight + bob + (resting ? 2 : 0));

    // Outer gentle bioluminescent halo
    const haloBoost = visuals.nightFactor * 0.16 + (spirit.lanternLit ? 0.14 : 0);
    ctx.globalAlpha = 0.12 + haloBoost;
    ctx.fillStyle = '#fde68a';
    this.fillPixelDisc(ctx, sx, sy - 4, spirit.lanternLit ? 9 : 7);

    ctx.globalAlpha = 0.26 + haloBoost;
    ctx.fillStyle = '#fef9c3';
    this.fillPixelDisc(ctx, sx, sy - 4, 4);
    ctx.globalAlpha = 1;

    // Tiny soft shadow on grass below
    if (spirit.hopHeight < 7) {
      ctx.globalAlpha = 0.22 * (1 - spirit.hopHeight / 7);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx - 2, Math.round(spirit.y), resting ? 5 : 4, 1);
      ctx.globalAlpha = 1;
    }

    if (resting) {
      // Cozy sitting/folded pose
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(sx - 2, sy - 4, 5, 3);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(sx - 3, sy - 2, 6, 1);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(sx - 2, sy - 6, 4, 3);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(sx, sy - 7, 1, 1);
      // Calm peaceful eyes
      const eyeOff = spirit.facing > 0 ? 1 : 0;
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx - 1 + eyeOff, sy - 5, 1, 1);
      ctx.fillRect(sx + 1 + eyeOff, sy - 5, 1, 1);
    } else {
      // Compact low-detail glowing spirit (4x6)
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(sx - 2, sy - 4, 4, 3);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(sx - 2, sy - 7, 4, 3);

      // Wisp hem
      const stepShift = Math.round(Math.sin(spirit.walkCycle));
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(sx - 1 + stepShift, sy - 1, 1, 1);
      ctx.fillRect(sx + 1 - stepShift, sy - 1, 1, 1);

      // Little leaf sprout on crown
      ctx.fillStyle = '#86efac';
      ctx.fillRect(sx, sy - 8, 1, 1);

      // Gentle dark expressive eyes
      const eyeOff = spirit.facing > 0 ? 1 : 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 1 + eyeOff, sy - 6, 1, 1);
      ctx.fillRect(sx + 1 + eyeOff, sy - 6, 1, 1);
    }

    // Handheld warm lantern when lit
    if (spirit.lanternLit) {
      const lx = sx + spirit.facing * 4;
      const ly = sy - 5;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx + spirit.facing * 2, ly - 1, spirit.facing > 0 ? 3 : 3, 1);
      if (spirit.facing < 0) {
        ctx.fillRect(lx, ly - 1, 3, 1);
      }
      ctx.fillStyle = '#f97316';
      ctx.fillRect(lx, ly, 2, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lx, ly + 1, 2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx + (spirit.facing > 0 ? 0 : 1), ly + 1, 1, 1);
    }
  }

  private drawRain(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    raindrops: Raindrop[],
    splashes: RainSplash[],
    rainIntensity: number
  ): void {
    ctx.fillStyle = '#dbeafe';
    ctx.globalAlpha = Math.min(0.65, 0.25 + rainIntensity * 0.4);

    for (const r of raindrops) {
      const sx = Math.round((((r.x - cameraX) % (w + 40)) + (w + 40)) % (w + 40)) - 20;
      const sy = Math.round(r.y);
      const len = Math.max(2, Math.round(r.length * 0.65));
      for (let i = 0; i < len; i++) {
        ctx.fillRect(sx - Math.floor(i * 0.35), sy + i, 1, 1);
      }
    }

    for (const sp of splashes) {
      const sx = Math.round(sp.x - cameraX);
      if (sx < -4 || sx > w + 4) continue;
      const prog = sp.age / sp.maxAge;
      ctx.globalAlpha = (1 - prog) * 0.6;
      const spread = Math.round(prog * 2);
      ctx.fillRect(sx - spread, Math.round(sp.y), 1, 1);
      ctx.fillRect(sx + spread, Math.round(sp.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawAtmosphericLighting(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sky: SkyPalette,
    spirit: SpiritState,
    cameraX: number,
    chunks: WorldChunk[],
    structureStates: Map<string, StructureInteractionState>,
    floatingLanterns: FloatingLantern[],
    skyLanterns: SkyLantern[],
    visuals: AtmosphereVisuals,
    elapsed: number
  ): void {
    if (sky.ambientAlpha > 0.01) {
      ctx.fillStyle = sky.ambientTint;
      ctx.globalAlpha = sky.ambientAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // At dusk, mist & night, add soft warm light pool around our glowing spirit (wider when handheld lantern is lit!)
    const lanternActive = spirit.lanternLit;
    const poolFactor = lanternActive ? Math.max(0.45, visuals.nightFactor) : visuals.nightFactor;
    if (poolFactor > 0.12) {
      const sx = Math.round(spirit.x - cameraX + (lanternActive ? spirit.facing * 4 : 0));
      const sy = Math.round(spirit.y - spirit.hopHeight - 4);
      const pulse = 1 + 0.06 * Math.sin(elapsed * 2.5);
      const radius = Math.round((lanternActive ? 42 : 24) * pulse);
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, radius);
      const peakAlpha = (lanternActive ? 0.36 : 0.28) * poolFactor;
      grad.addColorStop(0, `rgba(254, 243, 199, ${peakAlpha})`);
      grad.addColorStop(0.55, `rgba(253, 230, 138, ${peakAlpha * 0.38})`);
      grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    }

    if (visuals.nightFactor > 0.12) {
      // Lantern trees, Mushroom Oaks & Spirit Ancient glows
      for (const chunk of chunks) {
        for (const tree of chunk.trees) {
          if (tree.fallState !== 'standing') continue;
          if (
            tree.kind !== 'lantern_tree' &&
            tree.kind !== 'spirit_ancient' &&
            tree.kind !== 'mushroom_oak'
          ) {
            continue;
          }
          const tx = Math.round(tree.x - cameraX);
          if (tx < -30 || tx > w + 30) continue;
          const ty =
            tree.kind === 'mushroom_oak'
              ? getTerrainY(tree.x) - 6
              : getTerrainY(tree.x) - Math.round(tree.height * 0.55);
          const tGrad = ctx.createRadialGradient(tx, ty, 2, tx, ty, 18);
          const col =
            tree.kind === 'lantern_tree'
              ? '254, 240, 138'
              : tree.kind === 'mushroom_oak'
              ? '94, 234, 212'
              : '167, 243, 208';
          tGrad.addColorStop(0, `rgba(${col}, ${0.22 * visuals.nightFactor})`);
          tGrad.addColorStop(1, `rgba(${col}, 0)`);
          ctx.fillStyle = tGrad;
          ctx.fillRect(tx - 18, ty - 18, 36, 36);
        }

        // Warm glow pools around interactive structures
        for (const s of chunk.structures) {
          const stX = Math.round(s.x - cameraX);
          if (stX < -32 || stX > w + 32) continue;
          const stY = getTerrainY(s.x) - (s.kind === 'wind_bell_tower' ? 14 : 7);
          const isLit = structureStates.get(s.id)?.activated ?? false;
          const radius = s.kind === 'campfire_camp' ? (isLit ? 26 : 20) : isLit ? 24 : 16;
          const strength = (isLit ? 0.34 : 0.22) * visuals.nightFactor;
          const sGrad = ctx.createRadialGradient(stX, stY, 2, stX, stY, radius);
          const rgb = s.kind === 'campfire_camp' ? '251, 146, 60' : '253, 224, 71';
          sGrad.addColorStop(0, `rgba(${rgb}, ${strength})`);
          sGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = sGrad;
          ctx.fillRect(stX - radius, stY - radius, radius * 2, radius * 2);
        }

        // Lantern girl warm lantern glow
        for (const npc of chunk.npcs) {
          if (npc.kind !== 'lantern_girl') continue;
          const nx = Math.round(npc.x - cameraX);
          if (nx < -24 || nx > w + 24) continue;
          const ny = getTerrainY(npc.x) - 6;
          const nGrad = ctx.createRadialGradient(nx, ny, 1, nx, ny, 14);
          nGrad.addColorStop(0, `rgba(254, 240, 138, ${0.28 * visuals.nightFactor})`);
          nGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = nGrad;
          ctx.fillRect(nx - 14, ny - 14, 28, 28);
        }
      }

      for (const fl of floatingLanterns) {
        const lx = Math.round(fl.x - cameraX);
        const ly = Math.round(fl.y - 2);
        if (lx < -16 || lx > w + 16) continue;
        const lGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 10);
        lGrad.addColorStop(0, `rgba(254, 240, 138, ${0.32 * visuals.nightFactor})`);
        lGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = lGrad;
        ctx.fillRect(lx - 10, ly - 10, 20, 20);
      }

      for (const sl of skyLanterns) {
        const lx = Math.round(sl.x - cameraX);
        const ly = Math.round(sl.y - 1);
        if (lx < -18 || lx > w + 18 || ly < -18 || ly > h + 18) continue;
        const lGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
        lGrad.addColorStop(0, `rgba(254, 240, 138, ${0.34 * Math.max(0.4, visuals.nightFactor)})`);
        lGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = lGrad;
        ctx.fillRect(lx - 14, ly - 14, 28, 28);
      }
    }

    // Subtle abyssal edge vignette so the world feels quiet, deep, and solitary
    const vig = ctx.createRadialGradient(
      Math.round(w * 0.5),
      Math.round(h * 0.5),
      Math.round(w * 0.24),
      Math.round(w * 0.5),
      Math.round(h * 0.5),
      Math.round(w * 0.72)
    );
    vig.addColorStop(0, 'rgba(4, 7, 13, 0)');
    vig.addColorStop(1, 'rgba(4, 7, 13, 0.54)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private drawAurora(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    elapsed: number,
    auroraAlpha: number
  ): void {
    const colors = ['#34d399', '#2dd4bf', '#a78bfa'];
    for (let x = 0; x < w; x += 2) {
      const wx = x + cameraX * 0.05;
      const wave = Math.sin(wx * 0.024 + elapsed * 0.35) + Math.cos(wx * 0.011 - elapsed * 0.22);
      const baseY = Math.round(14 + wave * 5);
      const ribbonH = Math.round(11 + Math.sin(wx * 0.03 + elapsed * 0.5) * 3);
      for (let dy = 0; dy < ribbonH; dy += 2) {
        const vFade = 1 - Math.abs(dy / ribbonH - 0.5) * 2;
        const colIdx = dy < ribbonH * 0.45 ? 0 : dy < ribbonH * 0.78 ? 1 : 2;
        ctx.globalAlpha = Math.max(0, auroraAlpha * 0.18 * vFade);
        ctx.fillStyle = colors[colIdx];
        ctx.fillRect(x, baseY + dy, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawWaterRipples(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    ripples: WaterRipple[]
  ): void {
    for (const r of ripples) {
      const sx = Math.round(r.x - cameraX);
      if (sx < -10 || sx > w + 10) continue;
      const prog = r.age / r.maxAge;
      const rx = Math.max(1, Math.round(1 + prog * 4));
      ctx.globalAlpha = Math.max(0, (1 - prog) * 0.75);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(sx - rx, Math.round(r.y), 1, 1);
      ctx.fillRect(sx + rx, Math.round(r.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawMist(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    elapsed: number,
    mistIntensity: number,
    nightFactor: number
  ): void {
    const mistColor = nightFactor > 0.5 ? '#94a3b8' : '#e2e8f0';
    ctx.fillStyle = mistColor;
    for (let layer = 0; layer < 3; layer++) {
      const baseY = 94 + layer * 6;
      const speed = (layer + 1) * 3;
      for (let x = 0; x < w; x += 4) {
        const wx = x + cameraX * (0.55 + layer * 0.15) - elapsed * speed;
        const density = 0.5 + 0.5 * Math.sin(wx * 0.025 + layer * 1.9);
        if (density < 0.35) continue;
        const yOff = Math.round(Math.sin(wx * 0.04 + layer));
        const h = 1 + Math.round(density * 2);
        ctx.globalAlpha = mistIntensity * (0.09 + layer * 0.04) * density;
        ctx.fillRect(x, baseY + yOff, 4, h);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawFireflies(
    ctx: CanvasRenderingContext2D,
    w: number,
    cameraX: number,
    fireflies: Firefly[],
    factor: number,
    elapsed: number
  ): void {
    for (const f of fireflies) {
      const sx = Math.round((((f.x - cameraX) % (w + 40)) + (w + 40)) % (w + 40)) - 20;
      const sy = Math.round(f.y);
      const blink = 0.25 + 0.75 * Math.max(0, Math.sin(elapsed * f.speed + f.phase));
      const alpha = blink * factor;
      if (alpha < 0.08) continue;

      const glowCol =
        f.hue === 'warm' ? '#fef08a' : f.hue === 'mint' ? '#a7f3d0' : '#bae6fd';
      ctx.globalAlpha = alpha * 0.4;
      ctx.fillStyle = glowCol;
      ctx.fillRect(sx - 1, sy, 2, 2);
      ctx.globalAlpha = Math.min(1, alpha * 1.15);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawInteractionMarker(
    ctx: CanvasRenderingContext2D,
    sx: number,
    topY: number,
    elapsed: number,
    isNpc: boolean
  ): void {
    const bob = Math.round(Math.sin(elapsed * 4.5));
    const y = topY - 4 + bob;
    // Tiny pixel speech/action bubble
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx - 3, y - 4, 6, 4);
    ctx.fillStyle = isNpc ? '#fef3c7' : '#d1fae5';
    ctx.fillRect(sx - 2, y - 3, 4, 2);
    ctx.fillStyle = isNpc ? '#d97706' : '#059669';
    ctx.fillRect(sx - 1, y - 3, 1, 1);
    ctx.fillRect(sx + 1, y - 3, 1, 1);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx, y, 1, 1);
  }

  private drawStructure(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    structure: StructureEntity,
    state: StructureInteractionState | undefined,
    season: Season,
    visuals: AtmosphereVisuals,
    cloudShade: number,
    elapsed: number,
    isActive: boolean
  ): void {
    const shade = cloudShade * 0.75;
    const tone = (hex: string) => (shade > 0.04 ? darkenColor(hex, shade) : hex);
    const activated = state?.activated ?? false;
    let markerTopY = gy - 16;

    if (structure.kind === 'tea_hut') {
      markerTopY = gy - 21;
      // Stone foundation
      ctx.fillStyle = tone('#64748b');
      ctx.fillRect(sx - 11, gy - 1, 22, 2);
      // Wooden posts
      ctx.fillStyle = tone('#78350f');
      ctx.fillRect(sx - 9, gy - 12, 2, 11);
      ctx.fillRect(sx + 7, gy - 12, 2, 11);
      // Wooden tea counter & bench
      ctx.fillStyle = tone('#92400e');
      ctx.fillRect(sx - 6, gy - 5, 12, 2);
      ctx.fillRect(sx - 5, gy - 3, 2, 2);
      ctx.fillRect(sx + 3, gy - 3, 2, 2);
      // Warm ceramic teapot & cup
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx + 2, gy - 7, 2, 2);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 3, gy - 6, 2, 1);

      // Sloped tiled roof
      const roofMain = tone('#7c2d12');
      const roofHi = tone('#b45309');
      ctx.fillStyle = roofMain;
      ctx.fillRect(sx - 13, gy - 13, 26, 2);
      ctx.fillRect(sx - 11, gy - 15, 22, 2);
      ctx.fillRect(sx - 8, gy - 17, 16, 2);
      ctx.fillStyle = roofHi;
      ctx.fillRect(sx - 10, gy - 15, 10, 1);
      ctx.fillRect(sx - 7, gy - 17, 7, 1);
      ctx.fillStyle = tone('#fef3c7');
      ctx.fillRect(sx - 4, gy - 18, 8, 1);

      if (season === 'winter') {
        ctx.fillStyle = tone('#e8f4fc');
        ctx.fillRect(sx - 11, gy - 15, 22, 1);
        ctx.fillRect(sx - 8, gy - 17, 16, 1);
      }

      // Hanging paper lantern under eaves
      const sway = Math.round(Math.sin(elapsed * 2 + visuals.windStrength * 2) * 0.6);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(sx - 7 + sway, gy - 11, 1, 1);
      const glow = 0.78 + 0.22 * Math.sin(elapsed * 3);
      ctx.globalAlpha = activated || visuals.nightFactor > 0.2 ? glow : 0.9;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 8 + sway, gy - 10, 3, 3);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(sx - 7 + sway, gy - 9, 1, 1);
      ctx.globalAlpha = 1;
    } else if (structure.kind === 'lantern_shrine') {
      markerTopY = gy - 20;
      const stoneDark = tone('#475569');
      const stoneMid = tone('#64748b');
      const stoneLight = tone('#94a3b8');
      // Base platform
      ctx.fillStyle = stoneDark;
      ctx.fillRect(sx - 8, gy - 2, 16, 3);
      ctx.fillStyle = stoneLight;
      ctx.fillRect(sx - 7, gy - 2, 14, 1);
      // Torii / Shrine pillars
      ctx.fillStyle = stoneMid;
      ctx.fillRect(sx - 6, gy - 15, 2, 13);
      ctx.fillRect(sx + 4, gy - 15, 2, 13);
      // Crossbeam & curved top lintel
      ctx.fillStyle = stoneDark;
      ctx.fillRect(sx - 8, gy - 15, 16, 2);
      ctx.fillRect(sx - 9, gy - 17, 18, 2);
      ctx.fillStyle = stoneLight;
      ctx.fillRect(sx - 8, gy - 17, 16, 1);
      // Moss accents
      ctx.fillStyle = tone('#4ade80');
      ctx.fillRect(sx - 6, gy - 17, 2, 1);
      ctx.fillRect(sx + 5, gy - 15, 2, 1);

      // Central stone lantern pedestal
      ctx.fillStyle = stoneMid;
      ctx.fillRect(sx - 2, gy - 6, 4, 4);
      ctx.fillStyle = stoneDark;
      ctx.fillRect(sx - 3, gy - 10, 6, 1);
      // Lantern core (glows brighter when activated or at night)
      const lit = activated || visuals.nightFactor > 0.25;
      ctx.fillStyle = lit ? '#fef08a' : '#cbd5e1';
      ctx.fillRect(sx - 1, gy - 9, 2, 3);
      if (lit) {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(sx, gy - 8, 1, 1);
      }
    } else if (structure.kind === 'campfire_camp') {
      markerTopY = gy - 13;
      // Cozy wooden log bench beside fire
      ctx.fillStyle = tone('#78350f');
      ctx.fillRect(sx - 9, gy - 3, 5, 2);
      ctx.fillRect(sx - 8, gy - 1, 1, 1);
      ctx.fillRect(sx - 6, gy - 1, 1, 1);

      // Stone ring & crossed logs
      ctx.fillStyle = tone('#475569');
      ctx.fillRect(sx - 3, gy - 1, 7, 1);
      ctx.fillStyle = tone('#573b26');
      ctx.fillRect(sx - 2, gy - 2, 5, 1);

      // Tripod sticks & hanging kettle
      ctx.fillStyle = tone('#78350f');
      ctx.fillRect(sx + 4, gy - 7, 1, 7);
      ctx.fillRect(sx + 7, gy - 7, 1, 7);
      ctx.fillRect(sx + 4, gy - 7, 4, 1);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx + 5, gy - 5, 2, 2);

      // Animated pixel flame
      const flicker = Math.sin(elapsed * 11 + sx) > 0 ? 1 : 0;
      const flameH = activated ? 5 + flicker : 3 + flicker;
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(sx - 1, gy - 2 - flameH, 3, flameH);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx, gy - 1 - Math.max(2, flameH - 1), 1, Math.max(2, flameH - 1));
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(sx, gy - 3, 1, 1);
    } else if (structure.kind === 'wooden_dock') {
      markerTopY = gy - 13;
      const woodMain = tone('#92400e');
      const woodDark = tone('#451a03');
      const woodHi = tone('#b45309');
      // Pilings
      ctx.fillStyle = woodDark;
      ctx.fillRect(sx - 8, gy - 2, 2, 5);
      ctx.fillRect(sx + 1, gy - 2, 2, 5);
      ctx.fillRect(sx + 10, gy - 2, 2, 5);
      // Deck planks
      ctx.fillStyle = woodMain;
      ctx.fillRect(sx - 10, gy - 3, 22, 2);
      ctx.fillStyle = woodHi;
      ctx.fillRect(sx - 9, gy - 3, 20, 1);
      // Mooring post & hanging lantern at tip
      ctx.fillStyle = woodDark;
      ctx.fillRect(sx + 10, gy - 10, 2, 7);
      ctx.fillRect(sx + 11, gy - 10, 2, 1);
      ctx.fillStyle = activated || visuals.nightFactor > 0.25 ? '#fef08a' : '#fde68a';
      ctx.fillRect(sx + 12, gy - 9, 2, 2);
    } else if (structure.kind === 'wind_bell_tower') {
      markerTopY = gy - 26;
      const stone = tone('#64748b');
      const wood = tone('#78350f');
      const roof = tone('#334155');
      // Stone base
      ctx.fillStyle = stone;
      ctx.fillRect(sx - 5, gy - 5, 10, 5);
      ctx.fillStyle = tone('#94a3b8');
      ctx.fillRect(sx - 4, gy - 5, 8, 1);
      // Timber posts
      ctx.fillStyle = wood;
      ctx.fillRect(sx - 4, gy - 17, 2, 12);
      ctx.fillRect(sx + 2, gy - 17, 2, 12);
      // Peaked roof
      ctx.fillStyle = roof;
      ctx.fillRect(sx - 6, gy - 19, 12, 2);
      ctx.fillRect(sx - 4, gy - 21, 8, 2);
      ctx.fillRect(sx - 2, gy - 22, 4, 1);
      if (season === 'winter') {
        ctx.fillStyle = tone('#e8f4fc');
        ctx.fillRect(sx - 4, gy - 21, 8, 1);
      }
      // Spinning weather vane / pinwheel at top
      const spinPhase = Math.floor(elapsed * (3 + visuals.windStrength * 8)) % 2;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx, gy - 25, 1, 3);
      ctx.fillStyle = '#fbbf24';
      if (spinPhase === 0) {
        ctx.fillRect(sx - 2, gy - 25, 5, 1);
      } else {
        ctx.fillRect(sx, gy - 26, 1, 3);
      }
      // Swaying wind bell inside frame
      const bellSway = Math.round(
        Math.sin(elapsed * (2.5 + visuals.windStrength * 4)) * (0.4 + visuals.windStrength * 1.1)
      );
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx - 1 + bellSway, gy - 15, 3, 3);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx + bellSway, gy - 14, 1, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx + bellSway, gy - 12, 1, 2);
    }

    if (isActive) {
      this.drawInteractionMarker(ctx, sx, markerTopY, elapsed, false);
    }
  }

  private drawNpc(
    ctx: CanvasRenderingContext2D,
    sx: number,
    gy: number,
    npc: NpcEntity,
    visuals: AtmosphereVisuals,
    elapsed: number,
    isActive: boolean
  ): void {
    const dir = npc.facing;
    const bob = Math.round(Math.sin(elapsed * 2.1 + npc.animPhase) * 0.45);
    const y = gy + bob;

    // Ground shadow
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx - 2, gy, 5, 1);
    ctx.globalAlpha = 1;

    if (npc.kind === 'tea_master') {
      // Cozy robe
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx - 2, y - 5, 4, 5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(sx - 1, y - 4, 2, 3);
      // Head & white beard
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx - 1, y - 7, 3, 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx + (dir > 0 ? 0 : -1), y - 5, 2, 2);
      // Conical bamboo hat (nón lá)
      ctx.fillStyle = '#eab308';
      ctx.fillRect(sx - 3, y - 8, 7, 1);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 2, y - 9, 5, 1);
      ctx.fillRect(sx, y - 10, 1, 1);
      // Walking staff
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(sx + dir * 3, y - 7, 1, 7);
    } else if (npc.kind === 'lantern_girl') {
      // Amber cloak
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(sx - 2, y - 5, 4, 4);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(sx - 1, y - 4, 2, 2);
      // Head & hair
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sx - 1, y - 7, 2, 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx - 2, y - 8, 4, 1);
      ctx.fillRect(sx - dir * 2, y - 7, 1, 2);
      // Glowing paper lantern held out
      const lx = sx + dir * 3;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(lx, y - 6, 1, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lx, y - 4, 2, 2);
    } else if (npc.kind === 'marsh_fisher') {
      // Wooden stool
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx - 2, gy - 2, 4, 2);
      // Seated angler
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx - 1, y - 5, 3, 3);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx - 1, y - 7, 2, 2);
      // Reed hat
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(sx - 3, y - 8, 6, 1);
      ctx.fillRect(sx - 1, y - 9, 3, 1);
      // Bamboo fishing rod extending out
      ctx.fillStyle = '#d97706';
      for (let i = 1; i <= 5; i++) {
        ctx.fillRect(sx + dir * (1 + i), y - 4 - Math.floor(i * 0.7), 1, 1);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx + dir * 6, y - 7, 1, 5);
    } else if (npc.kind === 'wandering_painter') {
      // Small wooden easel behind/beside painter
      const ex = sx - dir * 4;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(ex, gy - 6, 1, 6);
      ctx.fillRect(ex + 2, gy - 6, 1, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ex, gy - 7, 3, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ex + 1, gy - 7, 2, 1);
      // Painter coat & fluttering scarf
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx - 1, y - 5, 3, 5);
      const scarfSway = Math.round(visuals.windStrength * 2 * Math.sin(elapsed * 4));
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(sx - dir * 2, y - 5 + (scarfSway > 0 ? -1 : 0), 2, 1);
      // Head & beret
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx - 1, y - 7, 2, 2);
      ctx.fillStyle = '#be123c';
      ctx.fillRect(sx - 2, y - 8, 4, 1);
    } else if (npc.kind === 'wandering_bard') {
      // Emerald cloak
      ctx.fillStyle = '#059669';
      ctx.fillRect(sx - 2, y - 5, 4, 5);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 1, y - 4, 2, 3);
      // Head & traveler hood
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sx - 1, y - 7, 2, 2);
      ctx.fillStyle = '#065f46';
      ctx.fillRect(sx - 2, y - 8, 4, 1);
      // Bamboo flute
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx + dir, y - 6, 3, 1);
      // Occasional tiny floating music pixel
      if (Math.sin(elapsed * 2.5 + npc.animPhase) > 0.65) {
        const noteY = y - 10 - Math.round((elapsed * 3) % 4);
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(sx + dir * 2, noteY, 1, 2);
        ctx.fillRect(sx + dir * 2 + 1, noteY, 1, 1);
      }
    }

    if (isActive) {
      this.drawInteractionMarker(ctx, sx, y - 11, elapsed, true);
    }
  }

  private fillPixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r) {
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
  }

  private fillPixelEllipse(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color?: string
  ): void {
    if (color) ctx.fillStyle = color;
    const rx2 = Math.max(1, rx * rx);
    const ry2 = Math.max(1, ry * ry);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / rx2 + (dy * dy) / ry2 <= 1) {
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }
  }
}
