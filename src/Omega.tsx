import { useCallback, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { MAX_OMEGA_LEVEL, type Progress } from './progress';
import { trackClick, trackPress } from './analytics';
import soundtrack from './assets/steel-and-brass.mp3';
import soundLicense from './assets/FREEDOOM-LICENSE.txt?url&no-inline';
import { drawFace, type Face } from './hud-face';
import { makeIceScreen } from './ice-screen';
import { makeFireScreen } from './fire-screen';
import { OmegaCard, OmegaCollection } from './OmegaCards';
import { navigateMenu, OmegaBriefing, OmegaLaunch, OmegaWeaponControls, type Lesson } from './OmegaBriefing';
import { OMEGA_TITLE, SECRET_COLLECTION_TITLE } from './copy';
import { DEBUG_LEVEL, DEBUG_SEED, debugRooms, ICE_ROOM_NAMES, type DebugRoom } from './debug-rooms';
import { cellAt, floorAt, type IceLayout } from './level';
import { nextOmegaSeed, OMEGA_COMBAT_RULES, OMEGA_LOCAL_RULES, OMEGA_RULES } from './combat-rules';
import { PixelText } from './pixel-ui';
import { DEATH_CAMERA_SECONDS, makeDeathCamera } from './death-camera';
import { drawMap, makeRenderer } from './render';
import { OMEGA_TICK_SECONDS, OmegaRecorder } from './replay';
import { makeRouteGuide, makeWrongWayWarning } from './route-guidance';
import { canSwitchWeapon, FIRE_TIME, FLASH_TIME, firstSnowmanInSight, guardAtNearbyGate, MISSION, newRun, type Controls, type Run, type WeaponAction } from './simulation';
import { createSound } from './sound';
import { PASSAGE_COLORS } from './wall-passages';
import './mandarin-doom.css';

type Phase = 'briefing' | 'waking' | 'playing' | 'paused' | 'falling' | 'won' | 'lost' | 'timed-out';
type ActiveReplay = { recorder: OmegaRecorder; frameAt: number; remaining: number };
type OmegaProps = {
  onExit: () => void;
  progress: Progress;
  previewArena?: IceLayout;
  previewWalls?: boolean;
  previewSplitter?: boolean;
  debug?: boolean;
  initialDebugRoom?: string;
  initialDebugLevel?: string;
};
const EMPTY = { rink: false, iceBridge: false, rinkSpikes: false, weaponLoadout: false, weaponSlots: false, weaponHelp: false, grenadeAmmo: 0, grenadeSelected: false, bombLauncherFound: false, machineGunFound: false, machineGunSelected: false, machineGunReloading: false, machineGunAmmo: 0, machineGunReserve: 0, rocketAmmo: 0, canSwitch: false, spareWeaponWaiting: false, rocketJump: false, rocketSelected: false, level: 1, progress: 0, remaining: 0, nearRiver: false, nearSlime: false, nearPlatforms: false, armed: false, hp: 100, ammo: 0, empty: false, melted: 0, seconds: 0, face: 'rest' as Face, look: 0 };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyF']);
const WEAPON_KEYS: Partial<Record<string, WeaponAction>> = {
  Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4, KeyQ: 'quick',
};
const MUSIC_VOLUME = .14;
const WAKE_DURATION = 2450;
const WAKE_REDUCED_DURATION = 1300;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const secondsText = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const freshControls = () => ({ forward: 0, strafe: 0, fire: false, jump: false });
// Embedded views can refuse pointer lock. A half-width sweep still turns the player around.
const mouseSweepSensitivity = (view: HTMLCanvasElement, minimum: number) =>
  Math.max(minimum, 2.4 * Math.PI / Math.max(view.clientWidth, 1));
const debugLayout = (number: number) => ({
  number,
  rooms: debugRooms(newRun(DEBUG_SEED, number, [], true, true, true, true, true,
    { ...OMEGA_LOCAL_RULES, ...OMEGA_COMBAT_RULES, standardPreview: true }).level),
});
function validDebugLevel(value?: string) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= MAX_OMEGA_LEVEL ? number : undefined;
}
const acceptsFire = (run: Run | null) => run && !run.garageRevenge && (run.machineGun?.selected || run.grenadeSelected || run.rocketSelected || run.interruptInspect || (run.armed && !run.inspect));
const canQueueFire = (run: Run | null) => run && (run.machineGun?.selected || run.grenadeSelected || run.rocketSelected || run.armed);

export default function Omega({ onExit, progress, previewArena, previewWalls = false, previewSplitter = false,
  debug = false, initialDebugRoom, initialDebugLevel }: OmegaProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mapCanvas = useRef<HTMLCanvasElement>(null);
  const faceCanvas = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const effects = useRef<HTMLDivElement>(null);
  const iceScreen = useRef<HTMLCanvasElement>(null);
  const fireScreen = useRef<HTMLCanvasElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>('briefing');
  const [infernal, setInfernal] = useState(false);
  const [debugMap, setDebugMap] = useState(() => debug
    ? debugLayout(validDebugLevel(initialDebugLevel) ?? (previewArena ? 5 : DEBUG_LEVEL)) : undefined);
  const [levelInput, setLevelInput] = useState(() => String(debugMap?.number ?? DEBUG_LEVEL));
  const rooms = debugMap?.rooms ?? [];
  const [roomId, setRoomId] = useState(() => rooms.find(({ id }) => id === initialDebugRoom)?.id ?? previewArena ?? 'start');
  const debugRoom = rooms.find(({ id }) => id === roomId);
  const selectedArena = debug ? debugRoom?.arena : previewArena;
  const previewTitle = previewSplitter ? 'Трехсекционный снеговик' : selectedArena ? debugRoom?.label ?? ICE_ROOM_NAMES[selectedArena] : debugRoom?.focus ? debugRoom.label : undefined;
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const currentLesson = useRef(lesson);
  const [cocoaNotice, setCocoaNotice] = useState(false);
  const stage = useRef<Phase>(phase);
  const starting = useRef(false);
  const [startStatus, setStartStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const run = useRef<Run | null>(null);
  const routeGuide = useRef<ReturnType<typeof makeRouteGuide> | null>(null);
  const replay = useRef<ActiveReplay | null>(null);
  const keys = useRef(new Set<string>());
  const touch = useRef(freshControls());
  const aim = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  const mouseFire = useRef(false);
  const fireQueued = useRef(false);
  const jumpQueued = useRef(false);
  const weaponActions = useRef<WeaponAction[]>([]);
  const sound = useRef<ReturnType<typeof createSound> | null>(null);
  const soundOn = useRef(!progress.current.muted);
  const music = useRef<HTMLAudioElement>(null);
  const [stats, setStats] = useState(EMPTY);
  const wallPreviewLevel = previewWalls ? validDebugLevel(initialDebugLevel) ?? 2 : undefined;
  const launchLevel = debugMap?.number ?? wallPreviewLevel ?? (selectedArena ? 5 : progress.current.level);
  const [muted, setMuted] = useState(progress.current.muted);
  const [map, setMap] = useState(false);
  const [collection, setCollection] = useState(false);
  const [owned, setOwned] = useState(progress.current.cards);
  const [inspecting, setInspecting] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [fine, setFine] = useState(() => matchMedia('(pointer: fine)').matches);
  const mapOpen = useRef(false);
  const guideUntil = useRef(0);
  const wakeUntil = useRef(0);
  const guideHint = useRef<HTMLSpanElement>(null);
  const advanceLesson = useCallback((next: Lesson | null) => {
    currentLesson.current = next;
    setLesson(next);
  }, []);
  const finishLesson = useCallback(() => {
    progress.update({ tutorialCompleted: true });
    advanceLesson(null);
  }, [advanceLesson, progress]);

  const reportCard = useEffectEvent((id: number) => {
    progress.collect(id);
    setOwned(progress.current.cards);
  });
  const reportFinish = useEffectEvent((state: Run) => {
    if (state.status === 'won') progress.win(state.level.number, state.level.iceRink?.layout);
    setStats((current) => ({ ...current, melted: state.melted, seconds: Math.floor(state.elapsed) }));
  });

  const clearInput = useCallback(() => {
    keys.current.clear();
    touch.current = freshControls();
    mouseFire.current = false;
    fireQueued.current = false;
    jumpQueued.current = false;
    weaponActions.current.length = 0;
    aim.current = null;
  }, []);

  const toggleMap = useCallback(() => {
    mapOpen.current = !mapOpen.current;
    setMap(mapOpen.current);
  }, []);

  const unlock = useCallback(() => {
    if (document.pointerLockElement === canvas.current) document.exitPointerLock();
  }, []);

  const setStage = useCallback((next: Phase) => {
    stage.current = next;
    setPhase(next);
    clearInput();
    if (replay.current) {
      replay.current.frameAt = performance.now();
      replay.current.remaining = 0;
    }
    if (next !== 'playing') {
      if (next !== 'waking') unlock();
      sound.current?.stopKamikazeVoices();
      music.current?.pause();
    } else if (soundOn.current) {
      if (music.current) {
        music.current.volume = MUSIC_VOLUME;
        void music.current.play().catch(() => {});
      }
    }
  }, [clearInput, unlock]);

  function wakeSound() {
    if (!soundOn.current || !window.AudioContext) return;
    try {
      sound.current ??= createSound();
      void sound.current.resume().catch(() => {});
    } catch { /* sound is optional */ }
  }

  function lock() {
    const view = canvas.current;
    if (!view?.requestPointerLock || document.pointerLockElement === view) return;
    try {
      const result = view.requestPointerLock();
      if (result) void result.catch(() => {});
    } catch { /* drag and arrow keys also turn the camera */ }
  }

  function begin(restart: boolean, selection?: DebugRoom, debugLevel?: number) {
    if (starting.current) return;
    wakeSound();
    const freshAttempt = stage.current !== 'paused' || restart;
    if (freshAttempt) {
      starting.current = true;
      setStartStatus('loading');
      try {
        progress.refresh();
        const previous = run.current;
        const advancing = restart && previous?.status === 'won' && debugLevel === undefined;
        const room = selection ?? (advancing ? rooms.find(({ random }) => random) : debugRoom);
        const arena = room?.arena ?? (!debug && !advancing && (previous?.level.number ?? 5) === 5 ? previewArena : undefined);
        const nextLevel = advancing ? Math.min(MAX_OMEGA_LEVEL, previous.level.number + 1) : undefined;
        const number = debugLevel ?? (debug || previewArena || previewWalls
          ? nextLevel ?? previous?.level.number ?? launchLevel
          : progress.current.level);
        const classicRinkPreview = arena === 'rink' && (room?.classicRink || !debug) ? true : undefined;
        const fixedPreview = previewSplitter || (debug && !advancing && !room?.random && arena !== 'rink');
        const rules = {
          ...OMEGA_RULES,
          rinkPreview: arena === 'rink' && !classicRinkPreview ? true : undefined,
          classicRinkPreview, bridgePreview: arena === 'bridge' ? true : undefined,
          previewSplitter: previewSplitter ? true : undefined,
          breachSeed: previewWalls ? seed() : undefined,
          standardPreview: !arena && fixedPreview ? true : undefined,
        } as const;
        const mapSeed = room?.seed ?? (fixedPreview ? DEBUG_SEED : nextOmegaSeed(seed(), number,
          number >= 5 && (progress.current.level > 1 || advancing)
            ? { layout: advancing ? previous.level.iceRink?.layout : progress.current.lastLayout }
            : undefined));
        const cards = progress.current.cards;
        setOwned(cards);
        run.current = newRun(mapSeed, number, cards, true, true, true, true, true, rules);
        routeGuide.current = makeRouteGuide(run.current.level);
        if (advancing && debug) {
          setDebugMap(debugLayout(number));
          setLevelInput(String(number));
          setRoomId('rotation');
        }
        const iceArena = arena ? run.current.level.iceRink?.embedded?.arena : undefined;
        const spawn = room?.spawn ?? iceArena?.entry;
        if (spawn) {
          const { x, y } = spawn;
          const z = floorAt(run.current.level, x, y);
          const heading = room?.heading ?? (iceArena ? Math.atan2(iceArena.y - y, iceArena.x - x) : run.current.level.heading);
          Object.assign(run.current.player, { x, y, z, eyeZ: z, a: heading });
          run.current.missionRead = true;
          if (iceArena) {
            run.current.packs[0]!.taken = true;
            run.current.encountersAt = 0;
          }
          if (room?.focus) {
            const enemy = run.current.enemies.find(({ kind }) => kind === room.focus);
            if (enemy) enemy.facing = Math.atan2(y - enemy.y, x - enemy.x);
          }
        }
        const tutorial = !previewSplitter && number === 1 && !progress.current.tutorialCompleted;
        advanceLesson(tutorial ? 'walk' : null);
        replay.current = { recorder: new OmegaRecorder(), frameAt: performance.now(), remaining: 0 };
        setInspecting(null);
        setCocoaNotice(false);
        const { armed, ammo, player, rocketJump, rocketSelected, spareWeapon, weaponSlots, rocketAmmo } = run.current;
        const iceRoom = run.current.level.iceRink;
        setStats({ ...EMPTY, rink: Boolean(iceRoom && !iceRoom.embedded), iceBridge: iceRoom?.layout === 'bridge' && !iceRoom.embedded,
          rinkSpikes: iceRoom?.layout === 'rink' && !iceRoom.embedded && Boolean(run.current.rinkSpikes), level: number, armed, ammo, hp: player.hp, rocketJump: Boolean(rocketJump), rocketSelected,
          weaponLoadout: Boolean(spareWeapon), weaponSlots: Boolean(weaponSlots), rocketAmmo, canSwitch: canSwitchWeapon(run.current), spareWeaponWaiting: Boolean(spareWeapon),
          remaining: routeGuide.current.stepsRemaining(run.current.player) });
        if (music.current) music.current.currentTime = 0;
        mapOpen.current = false;
        setMap(false);
        setStartStatus('idle');
      } catch {
        setStartStatus('error');
        return;
      } finally {
        starting.current = false;
      }
    }
    if (freshAttempt) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      wakeUntil.current = performance.now() + (reduce ? WAKE_REDUCED_DURATION : WAKE_DURATION);
      guideUntil.current = 0;
      setStage('waking');
    } else {
      guideUntil.current = performance.now() + 4200;
      setStage('playing');
    }
    canvas.current?.focus();
    if (fine) lock();
  }

  function handleEscape(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement)) return;
    event.stopPropagation();
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (event.repeat) return;
    if (collection) setCollection(false);
    else if (stage.current === 'playing' || stage.current === 'waking') setStage('paused');
    else if (stage.current === 'paused') begin(false);
  }

  useEffect(() => {
    if (collection) return;
    if (phase === 'playing' || phase === 'waking') canvas.current?.focus({ preventScroll: true });
    else playButton.current?.focus({ preventScroll: true });
  }, [phase, sceneReady, collection]);

  const enableSound = useEffectEvent(() => {
    wakeSound();
    if (soundOn.current && music.current?.paused) {
      music.current.volume = MUSIC_VOLUME;
      void music.current.play().catch(() => {});
    }
  });

  useEffect(() => {
    if (faceCanvas.current) drawFace(faceCanvas.current, stats.face, stats.look, stats.hp, infernal);
  }, [phase, stats.armed, stats.face, stats.look, stats.hp, infernal]);

  useEffect(() => {
    const view = canvas.current!;
    const media = window.matchMedia('(pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleFine = () => setFine(media.matches);
    let renderer: ReturnType<typeof makeRenderer>;
    try {
      renderer = makeRenderer(view, () => progress.current);
    }
    catch { setError(true); return; }
    setSceneReady(true);
    const drawIce = makeIceScreen(iceScreen.current!);
    let drawFire: ReturnType<typeof makeFireScreen> | undefined;
    let edgeEffect = 0, wasInfernal = false;
    let frame = 0, last = performance.now(), nextHud = 0, locked = false;
    let lastGuide = -Infinity, bearing = 0;
    const wrongWayWarning = makeWrongWayWarning();
    let looked = 0, cocoaUntil = 0, weaponHelpUntil = 0, drawn = false;
    let pointer: { x: number; y: number } | null = null;
    let previousYaw = 0, previousPitch = 0;
    const steer = (dx: number, dy: number, yawSensitivity: number, pitchSensitivity = yawSensitivity) => {
      const p = run.current?.player;
      if (stage.current !== 'playing' || !p || run.current?.cardInspection) return;
      p.a = (p.a + dx * yawSensitivity) % (2 * Math.PI);
      p.pitch = Math.max(-1.23, Math.min(1.23, p.pitch - dy * pitchSensitivity * .71));
    };
    const onDown = (e: KeyboardEvent) => {
      if (stage.current !== 'playing' || e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement || e.altKey || e.metaKey || e.ctrlKey) return;
      if (run.current?.cardInspection) return;
      if (!e.repeat) enableSound();
      if (e.code === 'KeyP') {
        e.preventDefault(); setStage('paused'); return;
      }
      if (e.code === 'KeyT' && currentLesson.current) {
        e.preventDefault(); finishLesson(); view.focus({ preventScroll: true }); return;
      }
      if (e.code === 'KeyM' && !e.repeat && run.current?.armed) { toggleMap(); return; }
      const state = run.current;
      const action = WEAPON_KEYS[e.code];
      if (action === 4 && !state?.machineGun) return;
      if (action === 4 && !e.repeat) performance.mark('omega:machine-gun-selected');
      if (action === 3 && state?.bombLauncherOwned && !e.repeat) performance.mark('omega:bomb-launcher-selected');
      if (action && state && (state.weaponSlots || (action === 'quick' && canSwitchWeapon(state) && (state.weaponLoadout || !currentLesson.current)))) {
        e.preventDefault();
        if (!e.repeat) weaponActions.current.push(action);
        return;
      }
      if (e.code === 'KeyE') { guideUntil.current = performance.now() + 3000; return; }
      if (MOVE_KEYS.has(e.code) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (e.code === 'KeyF' && !acceptsFire(run.current)) return;
        keys.current.add(e.code);
        if (drawn && (e.code === 'KeyW' || e.code === 'ArrowUp') && currentLesson.current === 'walk') advanceLesson('look');
        if (!e.repeat && e.code === 'KeyF' && canQueueFire(run.current)) fireQueued.current = true;
        if (!e.repeat && e.code === 'Space') jumpQueued.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement === view) {
        steer(e.movementX, e.movementY, .00255);
      } else if (media.matches && e.target === view && !aim.current) {
        if (pointer) steer(e.clientX - pointer.x, e.clientY - pointer.y, mouseSweepSensitivity(view, .00255), .00255);
        pointer = { x: e.clientX, y: e.clientY };
      } else {
        pointer = null;
      }
    };
    const onLock = () => {
      pointer = null;
      const active = document.pointerLockElement === view;
      if (active && stage.current !== 'playing' && stage.current !== 'waking') {
        document.exitPointerLock();
        return;
      }
      if (locked && !active && (stage.current === 'playing' || stage.current === 'waking')) setStage('paused');
      locked = active;
    };
    const onBlur = () => {
      if (stage.current === 'playing' || stage.current === 'waking') setStage('paused');
    };
    const onVisibility = () => { if (document.hidden) onBlur(); };
    const listeners = new AbortController(), options = { signal: listeners.signal };
    window.addEventListener('blur', onBlur, options);
    view.addEventListener('pointerleave', () => { pointer = null; }, options);
    window.addEventListener('keydown', onDown, options);
    window.addEventListener('keyup', onUp, options);
    window.addEventListener('mouseup', () => { mouseFire.current = false; }, options);
    document.addEventListener('mousemove', onMove, options);
    document.addEventListener('pointerlockchange', onLock, options);
    document.addEventListener('visibilitychange', onVisibility, options);
    media.addEventListener('change', handleFine, options);

    let lastRender = -1;
    let inspection: number | null = null;
    let recordedRun: Run | null = null;
    let deathCamera: { run: Run; started: number; update: ReturnType<typeof makeDeathCamera> } | undefined;
    function loop(now: number) {
      const state = run.current;
      const dt = Math.max(.0001, Math.min(.12, (now - last) / 1000));
      last = now;
      if (!state) {
        frame = requestAnimationFrame(loop);
        return;
      }
      if (stage.current === 'waking' && now >= wakeUntil.current) setStage('playing');
      const active = replay.current;
      if (stage.current === 'playing' && active) {
        if (recordedRun !== state) {
          recordedRun = state;
          inspection = null;
          looked = 0;
          cocoaUntil = 0;
          weaponHelpUntil = 0;
          previousYaw = state.player.a;
          previousPitch = state.player.pitch;
        }
        const sampledCocoa = state.heals[0]!.taken;
        const hadBombLauncher = state.bombLauncherOwned;
        const hadMachineGun = Boolean(state.machineGun);
        const wasWaitingForWeapon = state.spareWeapon && !state.spareWeapon.taken;
        const k = keys.current, t = touch.current;
        const input: Controls = {
          forward: Number(k.has('KeyW') || k.has('ArrowUp')) - Number(k.has('KeyS') || k.has('ArrowDown')) + t.forward,
          strafe: Number(k.has('KeyD')) - Number(k.has('KeyA')) + t.strafe,
          turn: Number(k.has('ArrowRight')) - Number(k.has('ArrowLeft')),
          fire: fireQueued.current || k.has('KeyF') || mouseFire.current || t.fire,
          jump: jumpQueued.current || k.has('Space') || t.jump,
          sprint: k.has('ShiftLeft') || k.has('ShiftRight'),
          intro: currentLesson.current === 'cocoa' || currentLesson.current === 'gun' ? currentLesson.current
            : currentLesson.current === 'walk' || currentLesson.current === 'look' ? 'controls' : undefined,
        };
        const frameSeconds = Math.max(0, Math.min(.12, (now - active.frameAt) / 1000));
        active.frameAt = now;
        active.remaining += frameSeconds;
        while (active.remaining >= OMEGA_TICK_SECONDS && state.status === 'playing') {
          const firing = state.firing, rocketCooldown = state.rocketCooldown, grenadeCooldown = state.grenadeCooldown, wasDry = state.dry > 0;
          const machineGunCooldown = state.machineGun?.cooldown ?? 0;
          const action = weaponActions.current.shift();
          const choice = state.weaponSlots ? { weaponAction: action } : { switchWeapon: action === 'quick' };
          if (!active.recorder.step(state, { ...input, ...choice, yaw: state.player.a, pitch: state.player.pitch })) {
            setStage('timed-out');
            reportFinish(state);
            break;
          }
          active.remaining -= OMEGA_TICK_SECONDS;
          jumpQueued.current = false;
          input.jump = k.has('Space') || t.jump;
          if (!state.rocketSelected && state.inspect > 0 && !state.interruptInspect) {
            fireQueued.current = false;
            input.fire = k.has('KeyF') || mouseFire.current || t.fire;
          }
          // A click received during automatic reload waits for the next shot.
          if (state.firing > firing || state.rocketCooldown > rocketCooldown || state.grenadeCooldown > grenadeCooldown
            || (state.machineGun?.cooldown ?? 0) > machineGunCooldown || (!wasDry && state.dry)) {
            fireQueued.current = false;
            input.fire = k.has('KeyF') || mouseFire.current || t.fire;
          }
        }
        if (!hadBombLauncher && state.bombLauncherOwned) performance.mark('omega:bomb-launcher-found');
        if (!hadMachineGun && state.machineGun) {
          performance.mark('omega:machine-gun-found');
          weaponHelpUntil = state.elapsed + 5;
        }
        if (state.weaponSlots && wasWaitingForWeapon && state.spareWeapon?.taken && !progress.current.weaponLessonSeen) {
          weaponHelpUntil = state.elapsed + 8;
          progress.update({ weaponLessonSeen: true });
          performance.mark('omega:weapon-onboarding-shown');
        }
        const cardId = state.cardInspection?.id ?? null;
        if (cardId !== inspection) {
          inspection = cardId;
          setInspecting(cardId);
          if (cardId !== null) {
            clearInput();
            reportCard(cardId);
          }
        }
        if (!sampledCocoa && state.heals[0]!.taken) {
          cocoaUntil = now + 4600;
          setCocoaNotice(true);
        }
        if (cocoaUntil && now > cocoaUntil) {
          cocoaUntil = 0;
          setCocoaNotice(false);
        }
        const direction = state.player.a;
        const tilt = state.player.pitch;
        if (drawn) {
          const lesson = currentLesson.current;
          if (lesson === 'look') {
            looked += Math.abs(Math.atan2(Math.sin(direction - previousYaw), Math.cos(direction - previousYaw)))
              + Math.abs(tilt - previousPitch);
            if (looked >= .085) advanceLesson('cocoa');
          } else if (lesson === 'cocoa' && state.heals[0]!.taken) {
            advanceLesson(state.weaponLoadout ? 'aim' : 'gun');
          } else if (lesson === 'gun' && state.armed) {
            guideUntil.current = now + 4200;
            advanceLesson('aim');
          } else if (lesson === 'aim' && firstSnowmanInSight(state)) {
            advanceLesson('fire');
          } else if ((lesson === 'aim' && !state.enemies.some((enemy) => enemy.first && enemy.hp > 0))
            || (lesson === 'fire' && state.events.some((event) => event === 'fire' || event === 'rocket-fire'))) {
            finishLesson();
          } else if (lesson === 'fire' && !firstSnowmanInSight(state)) {
            advanceLesson('aim');
          }
        }
        previousYaw = direction;
        previousPitch = tilt;
        if (state.level.wallBreaches) for (const event of state.events) {
          if (event === 'wall-break' || event === 'partition-break') {
            performance.mark('omega:wall-destroyed', { detail: { material: event === 'wall-break' ? 'masonry' : 'panel' } });
          }
        }
        if (state.events.includes('passage')) {
          performance.mark('omega:passage-crossed', { detail: { tone: state.passageTravel?.tone } });
        }
        if (soundOn.current) {
          sound.current?.updateKamikazeVoices(state);
          for (const event of state.events) sound.current?.play(event);
        }
        state.events.length = 0;
        if (state.status === 'lost') {
          deathCamera = { run: state, started: now, update: makeDeathCamera(state, reduced.matches) };
          setStage('falling');
          nextHud = 0;
        } else if (state.status === 'won') {
          setStage('won');
          reportFinish(state);
          nextHud = 0;
        }
        if (now >= nextHud) {
          nextHud = now + 85;
          const remaining = routeGuide.current?.stepsRemaining(state.player) ?? -1;
          const scan = [-4, -2, 0, 2, 4];
          const nearRiver = scan.some((dx) => scan.some((dy) => cellAt(state.level, state.player.x + dx, state.player.y + dy)?.river === 'water'));
          const nearSlime = state.level.slimeCrossings.some(({ from, to }) =>
            Math.abs(state.player.y - from.y) < 3 && Math.min(Math.abs(state.player.x - from.x), Math.abs(state.player.x - to.x)) < 4);
          const nearPlatforms = Boolean(state.level.platformRoom && scan.some((offset) =>
            cellAt(state.level, state.player.x + offset, state.player.y)?.finish === 'sludge'
            || cellAt(state.level, state.player.x, state.player.y + offset)?.finish === 'sludge'));
          const length = Math.max(1, state.level.chalk.length - 1);
          const iceRoom = state.level.iceRink;
          setStats({
            progress: remaining < 0 ? 0 : Math.max(0, Math.round((1 - remaining / length) * 100)),
            rink: Boolean(iceRoom && !iceRoom.embedded), iceBridge: iceRoom?.layout === 'bridge' && !iceRoom.embedded,
            rinkSpikes: iceRoom?.layout === 'rink' && !iceRoom.embedded && Boolean(state.rinkSpikes), level: state.level.number, remaining, nearRiver, nearSlime, nearPlatforms, armed: state.armed,
            rocketJump: Boolean(state.rocketJump), rocketSelected: state.rocketSelected,
            weaponLoadout: Boolean(state.weaponLoadout), canSwitch: canSwitchWeapon(state), weaponSlots: Boolean(state.weaponSlots),
            weaponHelp: state.elapsed < weaponHelpUntil, rocketAmmo: state.rocketAmmo, grenadeAmmo: state.grenadeAmmo, grenadeSelected: state.grenadeSelected,
            bombLauncherFound: Boolean(state.bombLauncherOwned), machineGunFound: Boolean(state.machineGun),
            machineGunSelected: Boolean(state.machineGun?.selected), machineGunReloading: Boolean(state.machineGun?.reload),
            machineGunAmmo: state.machineGun?.ammo ?? 0, machineGunReserve: state.machineGun?.reserve ?? 0, spareWeaponWaiting: Boolean(state.spareWeapon && !state.spareWeapon.taken),
            hp: state.player.hp, ammo: state.ammo, empty: state.packs[0]!.taken && state.ammo === 0, melted: state.melted,
            seconds: Math.floor(state.elapsed),
            face: state.player.hurt ? 'hurt' : state.firing || state.reload || ((state.rocketSelected || state.machineGun?.selected) && state.player.kick > 0) ? 'fire' : 'rest',
            look: [0, -1, 0, 1, 0][Math.floor(state.elapsed / 1.05) % 5]!,
          });
        }
      }
      if (guide.current && now - lastGuide > 55) {
        const firstFrame = now - lastGuide > 250;
        lastGuide = now;
        const p = state.player;
        const findingCocoa = currentLesson.current === 'cocoa';
        const spare = state.spareWeapon;
        const findingSpare = spare && !spare.taken && p.y >= state.level.gun.y - 2;
        const findingGun = currentLesson.current === 'gun';
        const introAmmo = state.packs[0];
        const findingAmmo = state.armed && introAmmo && !introAmmo.taken && p.y >= introAmmo.y - 2;
        const guard = guardAtNearbyGate(state);
        const target = findingCocoa ? state.heals[0]!.cup
          : findingSpare || findingGun ? state.level.gun : findingAmmo ? introAmmo : undefined;
        const direction = target ?? routeGuide.current?.targetAt(p);
        const justTeleported = state.passageTravel && state.elapsed - state.passageTravel.at < .35;
        guide.current.dataset.noDirection = String(!direction);
        if (direction) {
          const heading = Math.atan2(direction.y - p.y, direction.x - p.x) - p.a;
          if (firstFrame || justTeleported) bearing = heading;
          else bearing += Math.atan2(Math.sin(heading - bearing), Math.cos(heading - bearing)) * .45;
          guide.current.style.setProperty('--md-bearing', `${bearing}rad`);
        }
        const highlighted = now < guideUntil.current;
        guide.current.dataset.highlight = String(highlighted);
        const wrongWay = wrongWayWarning(routeGuide.current?.stepsRemaining(p) ?? -1, now / 1000,
          p.grounded && !currentLesson.current && !target && !guard && !justTeleported && !state.cardInspection && stage.current === 'playing');
        guide.current.dataset.wrongWay = String(wrongWay);
        const hint = wrongWay ? 'В другую сторону иди' : findingCocoa ? 'КАКАО DRINKIT'
          : findingSpare ? (spare.kind === 'rocket' ? 'РАКЕТНИЦА' : 'ДВУСТВОЛКА')
          : findingGun ? 'ДВУСТВОЛКА' : findingAmmo ? 'СЫРНЫЕ ШАРИКИ' : guard ? 'ОХРАННИК У ВОРОТ' : '';
        if (guideHint.current && guideHint.current.textContent !== hint) guideHint.current.textContent = hint;
      }
      if (effects.current) {
        const hurt = Math.min(1, state.player.hurt / .43);
        effects.current.style.setProperty('--md-hurt', String(hurt * .72));
        effects.current.style.setProperty('--md-hit-flash', String(hurt ** 1.15 * (reduced.matches ? .26 : .52)));
        effects.current.style.setProperty('--md-heal', String(state.player.heal * .65));
        const crossing = state.passageTravel;
        if (crossing) {
          const opacity = Math.max(0, 1 - (state.elapsed - crossing.at) * 3);
          const color = PASSAGE_COLORS[crossing.tone].toString(16).padStart(6, '0');
          effects.current.style.setProperty('--md-passage-color', `#${color}`);
          effects.current.style.setProperty('--md-passage', String(opacity * (reduced.matches ? .16 : .40)));
        } else effects.current.style.removeProperty('--md-passage');
        const flash = state.firing ? Math.max(0, 1 - (FIRE_TIME - state.firing) / FLASH_TIME) : 0;
        effects.current.style.setProperty('--md-flash', String(flash * (reduced.matches ? .16 : .38)));
      }
      const inHell = state.level.infernal === true;
      if (inHell !== wasInfernal) {
        wasInfernal = inHell;
        setInfernal(inHell);
        edgeEffect = 0;
      }
      const damage = Math.max(0, 1 - state.player.hp / 100) ** .91;
      const edgeStrength = inHell && state.status === 'won' ? .86 : damage;
      edgeEffect += (edgeStrength - edgeEffect) * Math.min(1, dt * (edgeStrength > edgeEffect ? 3.6 : 4.8));
      if (inHell) {
        drawFire ??= makeFireScreen(fireScreen.current!);
        drawFire(now / 1000, edgeEffect, reduced.matches);
      } else {
        drawIce(edgeEffect);
      }
      if (mapOpen.current && mapCanvas.current) drawMap(mapCanvas.current, state);
      if (deathCamera?.run !== state) deathCamera = undefined;
      const fallAge = deathCamera ? (now - deathCamera.started) / 1000 : 0;
      if (stage.current === 'playing' || stage.current === 'falling' || now - lastRender > 225) {
        renderer.render(state, now / 1000, reduced.matches, deathCamera?.update(fallAge),
          (stage.current === 'playing' || stage.current === 'waking') && document.visibilityState === 'visible');
        lastRender = now;
        if (!drawn && view.clientWidth > 1 && view.clientHeight > 1) {
          drawn = true;
          setSceneReady(true);
        }
      }
      if (stage.current === 'falling' && fallAge >= DEATH_CAMERA_SECONDS) {
        setStage('lost');
        reportFinish(state);
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      listeners.abort();
      renderer.dispose();
      clearInput();
      if (document.pointerLockElement === view) document.exitPointerLock();
      sound.current?.dispose();
      sound.current = null;
    };
  }, [advanceLesson, clearInput, finishLesson, setStage, toggleMap, progress]);

  function pointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (stage.current !== 'playing' || event.button !== 0) return;
    event.currentTarget.focus();
    wakeSound();
    if (soundOn.current && music.current?.paused) {
      music.current.volume = MUSIC_VOLUME;
      void music.current.play().catch(() => {});
    }
    if (event.pointerType === 'mouse' && document.pointerLockElement === event.currentTarget) {
      if (acceptsFire(run.current)) {
        mouseFire.current = true;
        if (canQueueFire(run.current)) fireQueued.current = true;
      }
      return;
    }
    aim.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = aim.current, p = run.current?.player;
    if (!p || !drag || drag.id !== event.pointerId || stage.current !== 'playing') return;
    drag.moved += Math.hypot(event.clientX - drag.x, event.clientY - drag.y);
    const yawSensitivity = event.pointerType === 'mouse' ? mouseSweepSensitivity(event.currentTarget, .007) : .007;
    p.a = (p.a + (event.clientX - drag.x) * yawSensitivity) % (2 * Math.PI);
    p.pitch = Math.max(-1.23, Math.min(1.23, p.pitch - (event.clientY - drag.y) * .0049));
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function pointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (aim.current?.id === event.pointerId) {
      if (event.type === 'pointerup' && event.pointerType === 'mouse' && aim.current.moved < 5) {
        if (canQueueFire(run.current) && acceptsFire(run.current)) fireQueued.current = true;
        lock();
      }
      aim.current = null;
    }
    if (event.pointerType === 'mouse') mouseFire.current = false;
  }

  function press(event: ReactPointerEvent<HTMLButtonElement>, direction: 'forward' | 'strafe' | 'fire' | 'jump', amount: number) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (direction === 'forward' && amount > 0 && sceneReady && currentLesson.current === 'walk') advanceLesson('look');
    if (direction === 'fire') {
      if (!acceptsFire(run.current)) return;
      if (canQueueFire(run.current)) fireQueued.current = true;
    }
    if (direction === 'jump') jumpQueued.current = true;
    update(direction, amount);
  }
  function update(direction: 'forward' | 'strafe' | 'fire' | 'jump', amount: number) {
    if (direction === 'fire' || direction === 'jump') touch.current[direction] = Boolean(amount);
    else touch.current[direction] = amount;
  }

  const resultInk = infernal ? 'scarlet' : 'blue';
  const showWeaponSwitch = (stats.rocketJump || stats.bombLauncherFound || stats.machineGunFound) && stats.canSwitch && (!lesson || stats.weaponLoadout) && inspecting === null;
  const endTitle = phase === 'won' ? `Уровень ${stats.level} пройден` : infernal ? 'ТЕБЯ МОГНУЛИ' : 'Ты замёрз';
  return (
    <main className="md-game" data-phase={phase} data-infernal={infernal || undefined} onKeyDown={handleEscape}
      onClickCapture={trackClick} onPointerDownCapture={trackPress}>
      <canvas ref={canvas} className="md-scene" data-pointer-action aria-label="Вид от первого лица" tabIndex={0}
        onPointerDown={pointerDown} onPointerMove={pointerMove}
        onPointerUp={pointerUp} onPointerCancel={pointerUp} onLostPointerCapture={pointerUp} />
      {debugMap && <div className="md-debug">
        <form className="md-debug-level" onSubmit={(event) => {
          event.preventDefault();
          const number = validDebugLevel(levelInput);
          if (!number || startStatus === 'loading') return;
          const mapAtLevel = number === debugMap.number ? debugMap : debugLayout(number);
          const room = mapAtLevel.rooms.find(({ id, label }) => id === debugRoom?.id && label === debugRoom.label)
            ?? mapAtLevel.rooms.find(({ id }) => id === 'start');
          performance.mark('omega:debug-level-selected', { detail: { level: number } });
          setDebugMap(mapAtLevel);
          setRoomId(room?.id ?? 'start');
          setLevelInput(String(number));
          setCollection(false);
          begin(true, room, number);
        }}>
          <label>
            Уровень
            <input aria-label="Уровень" type="number" min={1} max={MAX_OMEGA_LEVEL} step={1} required value={levelInput}
              onClick={() => { performance.mark('omega:debug-level-input-clicked'); }}
              onChange={(event) => setLevelInput(event.target.value)} />
          </label>
          <button type="submit" disabled={!sceneReady || startStatus === 'loading'}
            onClick={() => { performance.mark('omega:debug-level-load-clicked'); }}>Загрузить</button>
        </form>
        <label>
          Комната
          <select aria-label="Комната" value={roomId} disabled={!sceneReady || startStatus === 'loading'}
            onClick={() => { performance.mark('omega:debug-room-picker-opened'); }}
            onChange={(event) => {
              const room = rooms.find(({ id }) => id === event.target.value);
              if (!room) return;
              performance.mark('omega:debug-room-selected', { detail: { room: room.id } });
              setRoomId(room.id);
              setCollection(false);
              begin(true, room, debugMap.number);
            }}>
            {rooms.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {fine && (phase === 'playing' || phase === 'waking') && <kbd title="Освободить курсор для выбора комнаты">Esc</kbd>}
      </div>}
      <audio ref={music} src={soundtrack} preload="metadata" loop muted={muted} data-license={soundLicense} />
      <div ref={effects} className="md-fx" aria-hidden="true" />
      <canvas ref={iceScreen} className="md-ice" aria-hidden="true" />
      <canvas ref={fireScreen} className="md-fire-screen" aria-hidden="true" />
      {phase === 'waking' && !error && !stats.iceBridge && (
        <div className="md-wake" role="status">
          <div className="md-direction md-wake-mission">{stats.rinkSpikes ? 'Каток · лед и шипы можно разбить' : stats.rink ? 'Каток · выстрелом можно пробить лед' : MISSION}</div>
        </div>
      )}
      {phase === 'playing' && <>
        {inspecting !== null && <div className="md-card-inspect" role="status" aria-label="Найдена карточка">
          <div className="md-card-hands"><OmegaCard id={inspecting} /></div>
        </div>}
        {(stats.armed || stats.rocketSelected) && inspecting === null && <span className="md-crosshair" data-rocket={stats.rocketSelected} aria-hidden="true" />}
        <div className="md-direction md-guide" ref={guide}>
          <div className="md-guide-arrow" role="img" aria-label="Направление к цели">↑</div>
          <div className="md-route-progress">
            <div className="md-route-distance">
              <span>{stats.rink ? 'ДО ВЫХОДА' : 'ДО ОФИСА'}</span> {stats.remaining >= 0 && <b>{stats.remaining} м</b>}
            </div>
            <progress aria-label="Прогресс до офиса" max={100} value={stats.progress} />
          </div>
          <span className="md-guide-hint" ref={guideHint} role="status" />
        </div>
        {cocoaNotice && <div className="md-inset-note md-pickup" role="status">
          <strong><PixelText tone={resultInk}>КАКАО ВЫПИТО</PixelText></strong>
          <span>Восстанавливает до 24% здоровья</span>
        </div>}
        {sceneReady && lesson && lesson !== 'aim' && !(lesson === 'fire' && !stats.armed) && <OmegaBriefing lesson={lesson} fine={fine} skip={() => {
          finishLesson();
          canvas.current?.focus();
        }} />}
        {stats.armed && (stats.nearPlatforms || stats.nearRiver || stats.nearSlime) && (!lesson || lesson === 'aim') && <div className="md-inset-note md-river-tip" role="status">
          <strong><PixelText tone={resultInk}>{stats.nearPlatforms ? 'ПРЫГАЙ ПО ПЛАТФОРМАМ' : stats.nearSlime ? 'ПЕРЕПРЫГНИ ЖИЖУ' : infernal ? 'ПЕРЕПРЫГНИ ЛАВУ' : 'ПЕРЕПРЫГНИ РЕКУ'}</PixelText></strong>
          <span>{fine ? 'Нажми пробел, чтобы прыгнуть' : 'Нажми ⇧, чтобы прыгнуть'}</span>
        </div>}
        {stats.weaponHelp && inspecting === null && <OmegaWeaponControls fine={fine} firstPickup grenade={stats.bombLauncherFound} machineGun={stats.machineGunFound} />}
        {stats.machineGunSelected && stats.machineGunReloading &&
          <div className="md-empty" role="status"><PixelText tone="brass">ПЕРЕЗАРЯДКА</PixelText></div>}
        {(stats.machineGunSelected ? stats.machineGunAmmo === 0 && stats.machineGunReserve === 0
          : stats.grenadeSelected ? stats.grenadeAmmo === 0 : stats.rocketSelected ? stats.weaponSlots && stats.rocketAmmo === 0 : stats.empty) &&
          <div className="md-empty" role="status"><PixelText tone="cream">{stats.rocketSelected ? 'Нет ракет' : stats.grenadeSelected ? 'Нет бомбочек' : 'Нет патронов'}</PixelText></div>}
        <div className="md-hud" data-armed={stats.armed} aria-label="Состояние игрока">
          {stats.armed && <div className="md-hud-ammo">
            {stats.machineGunSelected
              ? <strong aria-label={`Заряжено ${stats.machineGunAmmo}, в запасе ${stats.machineGunReserve}`}>
                <PixelText tone="brass">{`${stats.machineGunAmmo}/${stats.machineGunReserve}`}</PixelText>
              </strong>
              : stats.grenadeSelected ? <strong><PixelText tone="brass">{String(stats.grenadeAmmo)}</PixelText></strong>
              : stats.rocketSelected && (!stats.weaponSlots || stats.rocketAmmo === Infinity)
              ? <strong className="md-rocket-ammo" aria-label="Бесконечный боезапас">∞</strong>
              : <strong><PixelText tone={stats.rocketSelected ? 'brass' : resultInk}>{String(stats.rocketSelected ? stats.rocketAmmo : stats.ammo)}</PixelText></strong>}
            <span>{stats.machineGunSelected ? 'ПУЛЕМЕТ · 4' : stats.grenadeSelected ? 'БОМБОМЕТ · 3' : stats.rocketSelected ? 'РАКЕТНИЦА' : stats.weaponLoadout ? 'ДВУСТВОЛКА' : 'ЗАРЯДЫ'}</span>
          </div>}
          <div className="md-hud-health" data-low={stats.hp < 35}><strong><PixelText tone={stats.hp < 35 ? 'red' : resultInk}>{`${stats.hp}%`}</PixelText></strong><span>ЗДОРОВЬЕ</span></div>
          {stats.armed && <>
            <div className="md-hud-face" aria-hidden="true"><canvas ref={faceCanvas} width={34} height={38} /></div>
            <div className="md-hud-snow"><strong><PixelText tone={resultInk}>{String(stats.melted).padStart(2, '0')}</PixelText></strong><span>СНЕГОВИКИ</span></div>
            <div className="md-hud-time"><strong><PixelText tone={resultInk}>{secondsText(stats.seconds)}</PixelText></strong><span>ВРЕМЯ</span></div>
          </>}
        </div>
        {stats.armed && map && <aside className="md-map" aria-label="Карта района">
          <div><span>РАЙОН</span><span>С ↑</span></div>
          <canvas ref={mapCanvas} width={260} height={260} aria-label="Твой маршрут и офис" />
          <footer><span>◆ Вход</span><span>■ Какао</span><span>■ Шарики</span>{stats.weaponSlots && <span className="md-map-rockets">■ Ракеты</span>}{stats.spareWeaponWaiting && <span>□ Оружие</span>}{stats.rinkSpikes && <span>▲ Шипы</span>}</footer>
        </aside>}
        {!fine && <div className="md-touch">
          <div className="md-mobile-tools">
            {stats.armed && <button type="button" aria-label="Указать путь к офису" onClick={() => { guideUntil.current = performance.now() + 3000; }}>↑</button>}
            {stats.armed && <button type="button" aria-label="Карта" aria-pressed={map} onClick={toggleMap}>◇</button>}
            {showWeaponSwitch && <button className="md-weapon-switch" type="button" aria-label="Сменить оружие"
              onClick={() => {
                performance.mark('omega:weapon-switch-clicked');
                weaponActions.current.push('quick');
                canvas.current?.focus();
              }}>Оружие</button>}
            <button type="button" aria-label="Пауза" onClick={() => setStage('paused')}>Ⅱ</button>
          </div>
          <div className="md-pad">
            {([['↑', 'Вперёд', 'forward', 1], ['←', 'Влево', 'strafe', -1], ['↓', 'Назад', 'forward', -1], ['→', 'Вправо', 'strafe', 1]] as const)
              .map(([icon, title, direction, amount]) => (
                <button type="button" key={title} aria-label={title} data-pointer-action onPointerDown={(e) => press(e, direction, amount)}
                  onPointerUp={() => update(direction, 0)} onLostPointerCapture={() => update(direction, 0)}>{icon}</button>
              ))}
          </div>
          <div className="md-touch-actions">
            <button type="button" aria-label="Прыгнуть" data-pointer-action onPointerDown={(e) => press(e, 'jump', 1)}
              onPointerUp={() => update('jump', 0)} onLostPointerCapture={() => update('jump', 0)}>⇧</button>
            {(stats.armed || stats.rocketSelected) && <button type="button" aria-label="Выстрелить" data-pointer-action onPointerDown={(e) => press(e, 'fire', 1)}
              onPointerUp={() => update('fire', 0)} onLostPointerCapture={() => update('fire', 0)}>ОГОНЬ</button>}
          </div>
        </div>}
      </>}
      {((phase !== 'playing' && phase !== 'waking' && phase !== 'falling') || error) && (
        <div className={`md-layer md-layer-${phase}`}>
          {collection && !error ? <OmegaCollection ids={owned} onBack={() => setCollection(false)} />
          : phase === 'briefing' && !error ? <OmegaLaunch previewTitle={previewTitle} ready={sceneReady} status={startStatus}
            level={launchLevel} playButton={playButton}
            start={() => begin(false)} openCollection={() => setCollection(true)} />
          : <section className="md-retro" aria-label={OMEGA_TITLE} onKeyDown={navigateMenu}>
            {phase !== 'won' && <div className="md-episode"><PixelText tone={resultInk}>{OMEGA_TITLE}</PixelText></div>}
            <h1 className="md-retro-title">
              <PixelText tone={resultInk}>{error ? 'Ошибка' : phase === 'paused' ? 'Пауза' : phase === 'timed-out' ? 'Время вышло' : endTitle}</PixelText>
            </h1>
            {error && <p role="alert">Не удалось открыть 3D. Попробуй в браузере с WebGL.</p>}
            {phase === 'timed-out' && <p role="status">Забег достиг лимита в 30 минут. Начни новый забег.</p>}
            {(phase === 'won' || phase === 'lost') && <p>Снеговики: {stats.melted} · Время: {secondsText(stats.seconds)}</p>}
            <div className="md-retro-actions">
              {!error && <button type="button" ref={playButton} className="md-retro-option" disabled={startStatus === 'loading'} onClick={() => {
                if (phase === 'won') performance.mark('omega:next-level-clicked');
                else if (phase === 'lost') performance.mark('omega:retry-level-clicked');
                begin(phase !== 'paused');
              }}>
                <PixelText tone={resultInk}>{phase === 'paused' ? 'Продолжить' : startStatus === 'loading' ? 'Запускаем…' : phase === 'won' ? 'Следующий уровень' : 'Новый забег'}</PixelText>
              </button>}
              {startStatus === 'error' && <p role="alert">Не удалось начать забег. Попробуй ещё раз.</p>}
              {!error && <button type="button" className="md-retro-option" onClick={() => setCollection(true)}>
                <PixelText tone={resultInk}>{SECRET_COLLECTION_TITLE}</PixelText>
              </button>}
              {phase === 'paused' && <button type="button" className="md-retro-option" onClick={() => {
                soundOn.current = muted;
                setMuted(!muted);
                progress.update({ muted: !muted });
                if (muted) wakeSound();
              }}><PixelText tone={resultInk}>{muted ? 'Включить звук' : 'Выключить звук'}</PixelText></button>}
              <button type="button" className="md-retro-option" onClick={onExit}><PixelText tone={resultInk}>В меню</PixelText></button>
            </div>
            {phase === 'paused' && !error && stats.rocketJump && <OmegaWeaponControls fine={fine} slots={stats.weaponSlots} grenade={stats.bombLauncherFound} machineGun={stats.machineGunFound} />}
          </section>}
        </div>
      )}
      {!progress.saved && phase !== 'playing' && <p role="status" className="md-save-error">
        Прогресс хранится только до закрытия страницы.
      </p>}
    </main>
  );
}
