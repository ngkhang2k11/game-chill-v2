import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, MessageCircle, SlidersHorizontal, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { AtmospherePanel, formatTimeOfDay } from './components/AtmospherePanel';
import { DialogueOverlay } from './components/DialogueOverlay';
import { StructureOverlay } from './components/StructureOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import {
  DialogueChoice,
  DialogueNode,
  getNpcDialogueTree,
} from './data/worldContent';
import { NatureAudioEngine } from './engine/audio';
import { LOGICAL_HEIGHT, PixelWorldRenderer } from './engine/renderer';
import { InputState, WorldSimulation } from './engine/simulation';
import {
  AtmosphereTarget,
  BiomeType,
  GameState,
  NpcEntity,
  Season,
  StructureEntity,
  WeatherType,
} from './types/game';

const BIOME_NAMES: Record<BiomeType, string> = {
  meadow: 'Thảo nguyên hoa',
  tall_grassland: 'Đồng cỏ cao',
  bamboo_grove: 'Rừng trúc',
  pine_highland: 'Đồi thông',
  wetland_marsh: 'Đầm sen',
  ancient_sanctuary: 'Rừng thiêng',
};

const SEASON_NAMES: Record<Season, string> = {
  spring: 'Mùa Xuân',
  summer: 'Mùa Hạ',
  autumn: 'Mùa Thu',
  winter: 'Mùa Đông',
};

const WEATHER_NAMES: Record<WeatherType, string> = {
  sunny: 'Trời nắng',
  shaded: 'Râm bóng mây',
  misty: 'Sương mù',
  rainy: 'Mưa nhẹ',
  rainbow: 'Cầu vồng',
  breezy: 'Gió nhẹ',
};

const LATE_NIGHT_WHISPERS: string[] = [
  'bạn chưa ngủ à...',
  'đêm đã khuya lắm rồi đấy...',
  'ngoài kia mọi người đều say giấc cả rồi...',
  'thế gian đã ngủ yên, sao bạn vẫn còn thức...',
  'trời về khuya lạnh lắm, nghỉ ngơi một chút nhé...',
  'màn sương khuya đang xuống, mắt bạn mỏi chưa...',
  'hãy để khu rừng giữ hộ nỗi buồn này, rồi đi ngủ nhé...',
  'giờ này chắc phố xá ngoài kia cũng tắt đèn hết rồi...',
  'chỉ còn tiếng gió và tiếng bước chân bạn thôi đấy...',
  'có điều gì làm bạn trằn trọc đến tận giờ này sao...',
  'đêm sâu quá rồi, đừng thức khuya một mình mãi thế...',
  'ánh trăng khuya lạnh lắm, đắp chăn cho ấm nhé...',
  'ngay cả những chú chim trong rừng cũng đã khép cánh rồi...',
  'nếu lòng còn nặng, cứ gửi lại giữa màn sương này đi...',
  'ngày mai vẫn sẽ đến, bạn xứng đáng được nghỉ ngơi...',
  'khuya lắm rồi, đôi vai bạn chắc đã mỏi lắm...',
  'đồng hồ đã qua mười giờ đêm, đừng quên chăm sóc mình nhé...',
  'không gian lặng như tờ, chỉ còn bạn thức cùng bóng tối...',
  'hãy nhắm mắt lại một lát, khu rừng vẫn ở đây chờ bạn...',
  'cơn gió khuya mang theo hơi lạnh, ngủ sớm một hôm đi nhé...',
  'những suy nghĩ lúc nửa đêm thường buồn hơn ban ngày đấy...',
  'đừng mang hết nỗi cô đơn của hôm nay sang ngày mai...',
  'trời khuya tĩnh mịch quá, thả lỏng một chút rồi ngủ nhé...',
  'bạn đã cố gắng cả ngày rồi, giờ là lúc ngủ yên thôi...',
];

function getTimeLabel(t: number): string {
  const w = ((t % 1) + 1) % 1;
  if (w >= 0.2 && w < 0.34) return 'Bình minh';
  if (w >= 0.34 && w < 0.65) return 'Ban ngày';
  if (w >= 0.65 && w < 0.82) return 'Hoàng hôn';
  return 'Ban đêm';
}

const STORAGE_KEY = 'lac_buoc_rung_mo_prefs';

interface SavedPrefs {
  audioEnabled: boolean;
  audioVolume: number;
  nightWhisperEnabled: boolean;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
      return {
        audioEnabled: typeof parsed.audioEnabled === 'boolean' ? parsed.audioEnabled : true,
        audioVolume: typeof parsed.audioVolume === 'number' ? parsed.audioVolume : 0.55,
        nightWhisperEnabled:
          typeof parsed.nightWhisperEnabled === 'boolean' ? parsed.nightWhisperEnabled : true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { audioEnabled: true, audioVolume: 0.55, nightWhisperEnabled: true };
}

export default function App() {
  const initialPrefs = loadPrefs();

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hudHidden, setHudHidden] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(initialPrefs.audioEnabled);
  const [audioVolume, setAudioVolume] = useState(initialPrefs.audioVolume);
  const [nightWhisperEnabled, setNightWhisperEnabled] = useState(initialPrefs.nightWhisperEnabled);
  const [showControlsHint, setShowControlsHint] = useState(true);
  const [nightWhisper, setNightWhisper] = useState<{ text: string; visible: boolean } | null>(null);
  const nightDeckRef = useRef<{ remaining: string[]; lastText: string | null }>({
    remaining: [...LATE_NIGHT_WHISPERS],
    lastText: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<WorldSimulation | null>(null);
  const rendererRef = useRef<PixelWorldRenderer | null>(null);
  const audioRef = useRef<NatureAudioEngine | null>(null);

  if (!simRef.current) simRef.current = new WorldSimulation();
  if (!rendererRef.current) rendererRef.current = new PixelWorldRenderer();
  if (!audioRef.current) {
    const engine = new NatureAudioEngine();
    engine.setEnabled(initialPrefs.audioEnabled);
    engine.setVolume(initialPrefs.audioVolume);
    audioRef.current = engine;
  }

  const [hudAtmosphere, setHudAtmosphere] = useState<AtmosphereTarget>(() => ({
    ...simRef.current!.target,
  }));
  const [hudBiome, setHudBiome] = useState<BiomeType>(() => simRef.current!.getCurrentBiome());

  type NearbyTarget =
    | { kind: 'npc'; npc: NpcEntity }
    | { kind: 'structure'; structure: StructureEntity };

  const [nearbyTarget, setNearbyTarget] = useState<NearbyTarget | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<{
    npc: NpcEntity;
    tree: Record<string, DialogueNode>;
    nodeId: string;
  } | null>(null);
  const [activeStructure, setActiveStructure] = useState<{
    structure: StructureEntity;
    feedbackNote: string | null;
    version: number;
  } | null>(null);

  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    fast: false,
    jumpRequested: false,
  });

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;

  const nearbyTargetRef = useRef<NearbyTarget | null>(nearbyTarget);
  nearbyTargetRef.current = nearbyTarget;

  const overlayOpen = Boolean(activeDialogue || activeStructure);
  const overlayOpenRef = useRef<boolean>(overlayOpen);
  overlayOpenRef.current = overlayOpen;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ audioEnabled, audioVolume, nightWhisperEnabled })
      );
    } catch {
      // ignore storage errors
    }
  }, [audioEnabled, audioVolume, nightWhisperEnabled]);

  // Resize canvas to crisp integer-aligned viewport dimensions
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;

      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;

      const aspect = w / Math.max(1, h);
      sim.logicalWidth = Math.max(160, Math.min(340, Math.round(LOGICAL_HEIGHT * aspect)));
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Real-time late-night gentle whisper check (after 22:00 until 04:59)
  useEffect(() => {
    if (gameState !== 'PLAYING' || !nightWhisperEnabled) {
      setNightWhisper(null);
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    const pickNextWhisper = (): string => {
      const deck = nightDeckRef.current;
      if (deck.remaining.length === 0) {
        deck.remaining = LATE_NIGHT_WHISPERS.filter((line) => line !== deck.lastText);
      }
      // Show "bạn chưa ngủ à..." first on initial night greeting
      let idx = 0;
      if (deck.lastText !== null) {
        idx = Math.floor(Math.random() * deck.remaining.length);
      }
      const [chosen] = deck.remaining.splice(idx, 1);
      deck.lastText = chosen;
      return chosen;
    };

    const scheduleCheck = (delayMs: number) => {
      const t = window.setTimeout(() => {
        if (cancelled) return;
        const hour = new Date().getHours();
        const isLateNight = hour >= 22 || hour < 5;

        if (isLateNight && !overlayOpenRef.current) {
          const text = pickNextWhisper();
          setNightWhisper({ text, visible: false });

          const fadeInId = window.setTimeout(() => {
            if (!cancelled) setNightWhisper({ text, visible: true });
          }, 60);

          const fadeOutId = window.setTimeout(() => {
            if (!cancelled) setNightWhisper((prev) => (prev ? { ...prev, visible: false } : null));
          }, 5400);

          const clearId = window.setTimeout(() => {
            if (!cancelled) setNightWhisper(null);
          }, 7800);

          timers.push(fadeInId, fadeOutId, clearId);
          scheduleCheck(48000);
        } else {
          scheduleCheck(20000);
        }
      }, delayMs);
      timers.push(t);
    };

    scheduleCheck(2400);

    return () => {
      cancelled = true;
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [gameState, nightWhisperEnabled]);

  const openInteractable = useCallback(
    (target: NearbyTarget) => {
      const sim = simRef.current!;
      const audio = audioRef.current!;
      audio.initAndResume();
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.fast = false;
      setHudHidden(false);
      setPanelOpen(false);
      setShowControlsHint(false);

      if (target.kind === 'npc') {
        const tree = getNpcDialogueTree(target.npc.kind, {
          season: sim.target.season,
          weather: sim.target.weather,
          biome: sim.getCurrentBiome(),
          visuals: sim.visuals,
        });
        audio.playDialogueBlip(0);
        setActiveStructure(null);
        setActiveDialogue({
          npc: target.npc,
          tree,
          nodeId: 'start',
        });
      } else {
        audio.playDialogueBlip(2);
        setActiveDialogue(null);
        setActiveStructure({
          structure: target.structure,
          feedbackNote: sim.getStructureState(target.structure.id).lastActionNote ?? null,
          version: 0,
        });
      }
    },
    []
  );

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (!overlayOpenRef.current) {
          inputRef.current.left = true;
          if (gameStateRef.current === 'PLAYING') setShowControlsHint(false);
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (!overlayOpenRef.current) {
          inputRef.current.right = true;
          if (gameStateRef.current === 'PLAYING') setShowControlsHint(false);
        }
      } else if (e.key === 'Shift') {
        inputRef.current.fast = true;
      } else if (e.key === ' ' || e.code === 'Space') {
        if (gameStateRef.current === 'PLAYING' && !overlayOpenRef.current) {
          e.preventDefault();
          inputRef.current.jumpRequested = true;
        }
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        if (
          gameStateRef.current === 'PLAYING' &&
          !overlayOpenRef.current &&
          nearbyTargetRef.current
        ) {
          e.preventDefault();
          openInteractable(nearbyTargetRef.current);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        if (gameStateRef.current === 'PLAYING' && !overlayOpenRef.current) {
          setHudHidden((prev) => !prev);
          setPanelOpen(false);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        inputRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        inputRef.current.right = false;
      } else if (e.key === 'Shift') {
        inputRef.current.fast = false;
      }
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.fast = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [openInteractable]);

  // Main requestAnimationFrame loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let lastNearbyId: string | null = null;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const sim = simRef.current!;
      const renderer = rendererRef.current!;
      const audio = audioRef.current!;
      const canvas = canvasRef.current;

      const canControl = gameStateRef.current === 'PLAYING' && !overlayOpenRef.current;
      sim.step(dt, inputRef.current, audio, canControl);
      inputRef.current.jumpRequested = false;

      const nearest = gameStateRef.current === 'PLAYING' ? sim.getNearestInteractable() : null;
      const nearestId = nearest
        ? nearest.kind === 'npc'
          ? nearest.npc.id
          : nearest.structure.id
        : null;

      if (nearestId !== lastNearbyId) {
        lastNearbyId = nearestId;
        if (!nearest) {
          setNearbyTarget(null);
        } else if (nearest.kind === 'npc') {
          setNearbyTarget({ kind: 'npc', npc: nearest.npc });
        } else {
          setNearbyTarget({ kind: 'structure', structure: nearest.structure });
        }
      }

      if (canvas) {
        renderer.render(canvas, {
          cameraX: sim.cameraX,
          logicalWidth: sim.logicalWidth,
          elapsedTime: sim.elapsedTime,
          season: sim.target.season,
          visuals: sim.visuals,
          chunks: sim.getActiveChunks(),
          clouds: sim.clouds,
          leaves: sim.leaves,
          fruits: sim.fruits,
          raindrops: sim.raindrops,
          splashes: sim.splashes,
          waterRipples: sim.waterRipples,
          fireflies: sim.fireflies,
          shootingStars: sim.shootingStars,
          sparkles: sim.sparkles,
          floatingLanterns: sim.floatingLanterns,
          structureStates: sim.structureStates,
          activeInteractableId: overlayOpenRef.current ? null : nearestId,
          spirit: sim.spirit,
        });
      }

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.25) {
        hudSyncAccum = 0;
        setHudAtmosphere({ ...sim.target });
        setHudBiome(sim.getCurrentBiome());
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  const handleStart = useCallback(() => {
    audioRef.current?.initAndResume();
    setGameState('PLAYING');
  }, []);

  const handleBiomeChange = useCallback((biome: BiomeType) => {
    const sim = simRef.current!;
    sim.jumpToBiome(biome);
    setHudBiome(sim.getCurrentBiome());
  }, []);

  const handleSeasonChange = useCallback((season: Season) => {
    const sim = simRef.current!;
    sim.setSeason(season);
    setHudAtmosphere({ ...sim.target });
  }, []);

  const handleWeatherChange = useCallback((weather: WeatherType) => {
    const sim = simRef.current!;
    sim.target.weather = weather;
    setHudAtmosphere({ ...sim.target });
  }, []);

  const handleTimeChange = useCallback((timeOfDay: number) => {
    const sim = simRef.current!;
    sim.target.timeOfDay = timeOfDay;
    setHudAtmosphere({ ...sim.target });
  }, []);

  const handleAutoCycleChange = useCallback((auto: boolean) => {
    const sim = simRef.current!;
    sim.target.autoCycle = auto;
    setHudAtmosphere({ ...sim.target });
  }, []);

  const handleCycleSpeedChange = useCallback((speed: number) => {
    const sim = simRef.current!;
    sim.target.cycleSpeed = speed;
    setHudAtmosphere({ ...sim.target });
  }, []);

  const handleAudioToggle = useCallback(() => {
    audioRef.current?.initAndResume();
    setAudioEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    audioRef.current?.initAndResume();
    setAudioVolume(vol);
    audioRef.current?.setVolume(vol);
    if (vol > 0 && !audioEnabled) {
      setAudioEnabled(true);
      audioRef.current?.setEnabled(true);
    }
  }, [audioEnabled]);

  const handleDialogueChoice = useCallback((choice: DialogueChoice) => {
    setActiveDialogue((prev) => {
      if (!prev) return null;
      const sim = simRef.current!;
      const audio = audioRef.current!;
      audio.playDialogueBlip(1);
      if (choice.effect) {
        sim.triggerNpcEffect(prev.npc, choice.effect, audio);
      }
      if (!choice.nextNodeId || !prev.tree[choice.nextNodeId]) {
        return null;
      }
      return {
        ...prev,
        nodeId: choice.nextNodeId,
      };
    });
  }, []);

  const handleStructureAction = useCallback(
    (actionId: string) => {
      setActiveStructure((prev) => {
        if (!prev) return null;
        const sim = simRef.current!;
        const audio = audioRef.current!;
        const note = sim.performStructureAction(prev.structure, actionId, audio);
        setHudAtmosphere({ ...sim.target });
        return {
          structure: prev.structure,
          feedbackNote: note,
          version: prev.version + 1,
        };
      });
    },
    []
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING' || overlayOpenRef.current) return;
    audioRef.current?.initAndResume();

    const target = nearbyTargetRef.current;
    if (target) {
      const sim = simRef.current!;
      const worldX = target.kind === 'npc' ? target.npc.x : target.structure.x;
      const screenX = ((worldX - sim.cameraX) / sim.logicalWidth) * window.innerWidth;
      if (Math.abs(e.clientX - screenX) < 58) {
        openInteractable(target);
        return;
      }
    }

    const sim = simRef.current!;
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * sim.logicalWidth;
    const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_HEIGHT;
    const hit = sim.handleCanvasClick(sim.cameraX + lx, ly, audioRef.current!);
    if (hit !== null) {
      setShowControlsHint(false);
      return;
    }

    const xRatio = e.clientX / Math.max(1, window.innerWidth);
    if (xRatio < 0.38) {
      inputRef.current.left = true;
      inputRef.current.right = false;
      setShowControlsHint(false);
    } else if (xRatio > 0.62) {
      inputRef.current.right = true;
      inputRef.current.left = false;
      setShowControlsHint(false);
    } else {
      inputRef.current.jumpRequested = true;
    }
  };

  const handleCanvasPointerUp = () => {
    inputRef.current.left = false;
    inputRef.current.right = false;
  };

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-[#060910]">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        className="pixel-canvas block w-full h-full cursor-pointer"
      />

      {gameState === 'TITLE_MENU' && <TitleOverlay onStart={handleStart} />}

      {gameState === 'PLAYING' && !hudHidden && (
        <>
          <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-5 py-3.5 pointer-events-none">
            {/* Quiet unboxed atmospheric status text (Zero-pill discipline) */}
            <div className="pointer-events-auto flex items-center gap-2 text-xs sm:text-sm text-stone-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <span className="font-display font-medium text-stone-100 whitespace-nowrap shrink-0">
                Lạc Bước Rừng Mơ
              </span>
              <span aria-hidden="true" className="text-stone-500">·</span>
              <span className="whitespace-nowrap shrink-0 text-slate-300">{BIOME_NAMES[hudBiome]}</span>
              <span aria-hidden="true" className="text-stone-500 hidden sm:inline">·</span>
              <span className="whitespace-nowrap shrink-0 hidden sm:inline text-slate-300">{SEASON_NAMES[hudAtmosphere.season]}</span>
              <span aria-hidden="true" className="text-stone-500">·</span>
              <span className="whitespace-nowrap shrink-0 text-slate-300">
                {getTimeLabel(hudAtmosphere.timeOfDay)} ({formatTimeOfDay(hudAtmosphere.timeOfDay)})
              </span>
              <span aria-hidden="true" className="text-stone-500 hidden md:inline">·</span>
              <span className="whitespace-nowrap shrink-0 hidden md:inline text-slate-300">
                {WEATHER_NAMES[hudAtmosphere.weather]}
              </span>
            </div>

            {/* Compact action controls */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAudioToggle}
                aria-label={audioEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className="flex h-9 items-center gap-1.5 px-3 rounded-lg border border-white/12 bg-[#080c14]/75 backdrop-blur-sm text-xs font-medium text-stone-100 hover:bg-[#080c14]/95 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {audioEnabled ? <Volume2 className="h-3.5 w-3.5 text-stone-200" /> : <VolumeX className="h-3.5 w-3.5 text-stone-400" />}
                <span className="hidden sm:inline">{audioEnabled ? 'Âm thanh' : 'Tắt tiếng'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPanelOpen((prev) => !prev)}
                aria-expanded={panelOpen}
                className={`flex h-9 items-center gap-1.5 px-3.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  panelOpen
                    ? 'border-stone-200/40 bg-stone-200 text-stone-950'
                    : 'border-white/12 bg-[#080c14]/75 backdrop-blur-sm text-stone-100 hover:bg-[#080c14]/95'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Thời tiết &amp; mùa</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHudHidden(true);
                  setPanelOpen(false);
                }}
                aria-label="Ẩn giao diện"
                title="Ẩn giao diện (H)"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#080c14]/75 backdrop-blur-sm text-stone-200 hover:bg-[#080c14]/95 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          <AtmospherePanel
            open={panelOpen}
            onClose={() => setPanelOpen(false)}
            target={hudAtmosphere}
            currentBiome={hudBiome}
            onBiomeChange={handleBiomeChange}
            onSeasonChange={handleSeasonChange}
            onWeatherChange={handleWeatherChange}
            onTimeChange={handleTimeChange}
            onAutoCycleChange={handleAutoCycleChange}
            onCycleSpeedChange={handleCycleSpeedChange}
            audioEnabled={audioEnabled}
            audioVolume={audioVolume}
            onAudioToggle={handleAudioToggle}
            onVolumeChange={handleVolumeChange}
            nightWhisperEnabled={nightWhisperEnabled}
            onNightWhisperToggle={() => setNightWhisperEnabled((prev) => !prev)}
          />

          {nearbyTarget && !overlayOpen && (
            <div className="fixed bottom-11 left-1/2 -translate-x-1/2 z-20">
              <button
                type="button"
                onClick={() => openInteractable(nearbyTarget)}
                className="flex items-center gap-2 h-10 px-4 rounded-xl border border-amber-200/35 bg-[#0d131d]/85 backdrop-blur-md text-xs sm:text-sm font-medium text-amber-100 hover:bg-[#0d131d]/95 hover:border-amber-200/60 transition-colors shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {nearbyTarget.kind === 'npc' ? (
                  <>
                    <MessageCircle className="h-3.5 w-3.5 text-amber-200" />
                    <span>Trò chuyện với {nearbyTarget.npc.name} (E)</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-emerald-200" />
                    <span>Ghé {nearbyTarget.structure.name} (E)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {activeDialogue && (
            <DialogueOverlay
              npc={activeDialogue.npc}
              node={activeDialogue.tree[activeDialogue.nodeId]}
              onSelectChoice={handleDialogueChoice}
              onClose={() => setActiveDialogue(null)}
            />
          )}

          {activeStructure && (
            <StructureOverlay
              structure={activeStructure.structure}
              state={simRef.current!.getStructureState(activeStructure.structure.id)}
              feedbackNote={activeStructure.feedbackNote}
              onAction={handleStructureAction}
              onClose={() => setActiveStructure(null)}
            />
          )}

          {showControlsHint && !overlayOpen && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center px-4">
              <p className="text-xs text-stone-100/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
                Giữ A / D để đi · Space nhún nhẹ · Bấm vào cây hoặc con vật để tương tác
              </p>
            </div>
          )}
        </>
      )}

      {gameState === 'PLAYING' && nightWhisper && !overlayOpen && (
        <div
          aria-live="polite"
          className={`fixed inset-0 z-10 flex items-center justify-center pointer-events-none px-6 transition-opacity duration-[2200ms] ease-in-out ${
            nightWhisper.visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <p className="font-display -translate-y-10 text-lg sm:text-2xl font-normal tracking-wide text-stone-200/90 text-center drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] max-w-md text-balance">
            {nightWhisper.text}
          </p>
        </div>
      )}

      {gameState === 'PLAYING' && hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Hiện giao diện"
          className="fixed top-3.5 right-4 z-20 flex h-9 items-center gap-1.5 px-3 rounded-lg bg-[#0d131d]/40 text-xs font-medium text-stone-200/75 opacity-40 hover:opacity-100 hover:bg-[#0d131d]/80 transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Hiện</span>
        </button>
      )}
    </main>
  );
}
