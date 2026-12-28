import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createProgress } from './progress';

let stored: string | null;

beforeEach(() => {
  stored = null;
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key: string, value: string) => { stored = value; },
  });
});

afterEach(() => vi.unstubAllGlobals());

it('сохраняет находки сразу и открывает следующий уровень только один раз', () => {
  const first = createProgress();
  const second = createProgress();
  first.collect(3);
  first.update({ muted: true, tutorialCompleted: true });
  expect(createProgress().current.cards).toEqual([3]);

  first.win(1, 'bridge');
  second.collect(1);
  second.collect(3);
  second.win(1);
  expect(createProgress().current).toMatchObject({
    level: 2, cards: [1, 3], muted: true, tutorialCompleted: true, lastLayout: 'bridge',
  });
});

it('изолирует отладочный забег от сохранения игрока', () => {
  const game = createProgress();
  game.collect(2);
  const preview = createProgress(8);
  preview.collect(1);
  preview.win(8);
  expect(preview.current.level).toBe(9);
  expect(createProgress().current).toEqual(game.current);
});

it('позволяет играть без доступа к хранилищу', () => {
  vi.stubGlobal('localStorage', {
    getItem() { throw new Error('Storage disabled'); },
    setItem() { throw new Error('Storage disabled'); },
  });
  const game = createProgress();
  game.collect(2);
  game.win(1);
  expect(game.saved).toBe(false);
  expect(game.current).toMatchObject({ level: 2, cards: [2] });
});

it('отбрасывает неверные значения в сохранении и повторяющиеся карточки', () => {
  stored = JSON.stringify({ level: -1, cards: [0, 3, 3, 1000, '5'], muted: 'false' });
  expect(createProgress().current).toMatchObject({ level: 1, cards: [3], muted: false });
  stored = '{';
  expect(createProgress().current.level).toBe(1);
});
