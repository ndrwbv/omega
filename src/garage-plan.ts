export const GARAGE_DESKS = [-2.9, .1, 3.1] as const;
export const GARAGE_HEIGHT = 3.6;
export const GARAGE_SCALE = .87;
export const GARAGE_CREDITS = ['Alexander Panev', 'Andrey Boev', 'Alexandra Alekhina', 'Nadia Putintseva', 'Anush Izyan'] as const;

export const GARAGE_FIXTURES = {
  rack: { x: -4.45, y: 3.625, width: .80, depth: .65, height: 2.15 },
  shelf: { x: -2.65, y: 3.725, width: 1.90, depth: .45, height: 1.90 },
  tools: { x: .85, y: 3.675, width: 1.30, depth: .55, height: 1.05 },
} as const;

export const GARAGE_BAGS = [{ x: 4.5, y: .9, color: 0xff6fd0 }, { x: 4.55, y: -.2, color: 0xb9d92e }] as const;

export type Garage = { x: number; y: number; z: number; direction: 1 | -1; guests?: true };

type Cue = readonly ['hold', number] | readonly ['say', string, number] | readonly ['walk', number, number];
type Beat = { from: number; to: number; x: number; y: number; dx: number; dy: number; text?: string };
const SCRIPTS: readonly (readonly Cue[])[] = [
  [['hold', 3.4], ['say', 'Ещё один промпт… мяу', 2.6], ['hold', 17], ['say', 'Работает — не трогай', 2.5]],
  [['hold', 13.2], ['say', 'Оно само так написалось', 2.6], ['hold', 31.5], ['say', 'Сейчас, только перегенерю', 2.5]],
  [['hold', 9.4], ['say', 'Это не баг, это вайб', 2.6], ['hold', 27.6], ['say', 'Почти готово', 2.3]],
  [['hold', .6], ['say', 'А к пятнице успеем?', 2.6], ['hold', 6.3], ['walk', .7, 1.1],
    ['hold', 10.2], ['say', 'Это же быстро?', 2.6], ['hold', 16], ['walk', -.2, 1.1], ['walk', -.2, -1.6],
    ['hold', 20.6], ['say', 'Что по срокам?', 2.4], ['hold', 26.2], ['say', 'Мур. То есть — ок', 2.4], ['walk', -2.3, -1.6], ['walk', -2.3, 1.1]],
  [['hold', 1], ['walk', 3.5, -2.2], ['walk', 3.5, 1.1], ['hold', 6.6], ['say', 'Давайте ещё одну фичу!', 2.6], ['hold', 12.4],
    ['say', 'Пользователям зайдёт!', 2.2], ['walk', 3.5, -.9], ['walk', .8, -.9], ['hold', 23.2], ['say', 'Я на синк и обратно', 2.6],
    ['hold', 26.4], ['walk', .8, -2.2], ['walk', 2.6, -2.2], ['hold', 34], ['say', 'А можно как в аркаде?', 2.6]],
];

function timeline(start: readonly [number, number], script: readonly Cue[]) {
  let [x, y] = start, now = 0;
  const beats: Beat[] = [];
  function push(to: number, dx = 0, dy = 0, text?: string) {
    if (to <= now) return;
    beats.push({ from: now, to, x, y, dx, dy, text });
    now = to;
    x += dx;
    y += dy;
  }
  for (const [kind, a, b] of script) {
    if (kind === 'hold') push(a);
    if (kind === 'say') push(now + b, 0, 0, a);
    if (kind === 'walk') {
      push(now + Math.abs(a - x) / .95, a - x);
      push(now + Math.abs(b - y) / .95, 0, b - y);
    }
  }
  push(40);
  return beats;
}

export const GARAGE_CAST = SCRIPTS.map((script, i) => {
  const sitting = i < GARAGE_DESKS.length;
  const start = sitting ? [GARAGE_DESKS[i]! + .78, 2.3] as const : i === 3 ? [-2.3, 1.1] as const : [2.6, -2.2] as const;
  return { sitting, x: start[0], y: start[1], beats: timeline(start, script) };
});

export function nearGarage(room: Garage, player: { x: number; y: number }) {
  return Math.abs(player.x - room.x) < 6.6 && Math.abs(player.y - room.y) < 4.6;
}

export const garageCycle = (now: number, enteredAt?: number) => Math.max(0, now - (enteredAt ?? now)) % 40;

export function garagePose(index: number, cycle: number) {
  const { beats, sitting } = GARAGE_CAST[index]!;
  const beat = beats.find(({ to }) => cycle < to) ?? beats.at(-1)!;
  const fraction = Math.min(1, (cycle - beat.from) / (beat.to - beat.from));
  const moving = Boolean(beat.dx || beat.dy), wave = cycle * (moving ? 9 : 5) + index * .9;
  return {
    x: beat.x + fraction * beat.dx, y: beat.y + fraction * beat.dy,
    height: (sitting ? 1.29 : .79) + Math.sin(wave) * (moving ? .11 : .04),
    facing: sitting ? -1.31 + Math.sin(wave * .45) * .17 : moving ? Math.atan2(beat.dx, -beat.dy) : .22 + index * .23,
    moving, wave, text: beat.text,
  };
}
