import type { IceLayout } from './level';
import { giftItems } from './gift-items';

export const MAX_OMEGA_LEVEL = 10_000;
const key = 'omega:progress:v1';

type Save = {
  level: number;
  cards: number[];
  tutorialCompleted: boolean;
  weaponLessonSeen: boolean;
  muted: boolean;
  lastLayout?: IceLayout;
};

function validLevel(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_OMEGA_LEVEL;
}

function readSave(): Partial<Save> {
  const raw = localStorage.getItem(key);
  if (!raw) return {};
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object') return {};
  return {
    level: validLevel(data.level) ? data.level : 1,
    cards: Array.isArray(data.cards)
      ? data.cards.filter((id: number) => Number.isInteger(id) && id > 0 && id <= giftItems.length)
      : [],
    tutorialCompleted: data.tutorialCompleted === true,
    weaponLessonSeen: data.weaponLessonSeen === true,
    muted: data.muted === true,
    lastLayout: data.lastLayout === 'bridge' || data.lastLayout === 'rink' ? data.lastLayout : undefined,
  };
}

export function createProgress(previewLevel?: number) {
  const preview = previewLevel !== undefined;
  let save: Save = {
    level: validLevel(previewLevel) ? previewLevel : 1,
    cards: [],
    tutorialCompleted: false,
    weaponLessonSeen: false,
    muted: false,
  };
  let saved = true;

  function refresh() {
    if (preview) return;
    try {
      const current = readSave();
      const cards = [...new Set([...save.cards, ...(current.cards ?? [])])].sort((a, b) => a - b);
      if (saved && (current.level ?? 1) >= save.level) {
        save = { ...save, ...current };
      } else if (current.level && current.level > save.level) {
        save.level = current.level;
        save.lastLayout = current.lastLayout;
      }
      save.cards = cards;
    } catch {
      saved = false;
    }
  }

  function store() {
    if (preview) return;
    try {
      localStorage.setItem(key, JSON.stringify(save));
      saved = true;
    } catch {
      saved = false;
    }
  }

  refresh();
  return {
    get current() { return save; },
    get saved() { return saved; },
    refresh,
    collect(id: number) {
      refresh();
      if (!save.cards.includes(id)) save.cards = [...save.cards, id].sort((a, b) => a - b);
      store();
    },
    win(level: number, layout?: IceLayout) {
      refresh();
      if (level !== save.level) return;
      save.level = Math.min(MAX_OMEGA_LEVEL, level + 1);
      save.lastLayout = layout;
      store();
    },
    update(settings: Partial<Pick<Save, 'muted' | 'tutorialCompleted' | 'weaponLessonSeen'>>) {
      refresh();
      Object.assign(save, settings);
      store();
    },
  };
}

export type Progress = ReturnType<typeof createProgress>;
