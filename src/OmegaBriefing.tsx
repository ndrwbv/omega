import type { KeyboardEvent, Ref } from 'react';
import { PixelText } from './pixel-ui';
import { OMEGA_TITLE, SECRET_COLLECTION_TITLE } from './copy';

export type Lesson = 'walk' | 'look' | 'cocoa' | 'gun' | 'aim' | 'fire';
type Prompt = Exclude<Lesson, 'aim'>;

const copy: Record<Prompt, { title: string; touchTitle?: string; desktop: string; touch?: string }> = {
  walk: { title: 'ИДИ ВПЕРЁД', desktop: 'Нажимай W, чтобы идти вперёд', touch: 'Нажми стрелку вверх' },
  look: { title: 'ОСМОТРИСЬ', desktop: 'Проведи пальцем по тачпаду', touch: 'Проведи пальцем по сцене' },
  fire: {
    title: 'СТРЕЛЯЙ', desktop: 'Наведи прицел и нажми тачпад', touch: 'Наведи прицел и нажми «Огонь»',
  },
  cocoa: { title: 'ВЫПЕЙ КАКАО', desktop: 'Подойди к синему стаканчику Drinkit' },
  gun: { title: 'ВОЗЬМИ ДРОБОВИК', desktop: 'Подойди к двустволке дальше по коридору' },
};

export function OmegaBriefing({ lesson, fine, skip }: { lesson: Prompt; fine: boolean; skip: () => void }) {
  const tip = copy[lesson];
  return (
    <aside className="md-field-note" data-lesson={lesson} aria-label="Обучение">
      <div className="md-field-tip" data-lesson={lesson} key={lesson} role="status">
        {(lesson === 'look' || lesson === 'fire') && <span className="md-demo-pad" aria-hidden="true"><i /><b /></span>}
        {lesson === 'walk' && <kbd className="md-demo-w" aria-hidden="true">{fine ? 'W' : '↑'}</kbd>}
        <div><strong><PixelText tone="blue">{fine ? tip.title : tip.touchTitle ?? tip.title}</PixelText></strong><span>{fine ? tip.desktop : tip.touch ?? tip.desktop}</span></div>
      </div>
      <button type="button" onClick={skip}>Пропустить обучение{fine && ' · T'}</button>
    </aside>
  );
}

export function OmegaWeaponControls({ fine, firstPickup = false, slots = true, grenade = false, machineGun = false }: {
  fine: boolean; firstPickup?: boolean; slots?: boolean; grenade?: boolean; machineGun?: boolean;
}) {
  return (
    <aside className="md-weapon-controls" data-first-pickup={firstPickup} aria-label="Управление оружием"
      role={firstPickup ? 'status' : undefined}>
      <strong><PixelText tone="blue">{firstPickup ? 'КАК МЕНЯТЬ ОРУЖИЕ' : 'УПРАВЛЕНИЕ ОРУЖИЕМ'}</PixelText></strong>
      {fine ? <dl>
        {slots && <><div><dt><kbd>1</kbd></dt><dd>Двустволка</dd></div>
          <div><dt><kbd>2</kbd></dt><dd>Ракетница</dd></div></>}
        {grenade && <div><dt><kbd>3</kbd></dt><dd>Бомбомет</dd></div>}
        {machineGun && <div><dt><kbd>4</kbd></dt><dd>Пулемет</dd></div>}
        <div><dt><kbd>Q</kbd></dt><dd>Быстрая смена</dd></div>
      </dl> : <span>Нажми "Оружие", чтобы сменить ствол</span>}
      {!firstPickup && <>
        {fine && <span>Удерживай пробел для распрыжки.</span>}
        <span>Выстрел из ракетницы под ноги подбрасывает вверх.</span>
      </>}
    </aside>
  );
}

export function navigateMenu(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const options = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  if (!options.length) return;
  event.preventDefault();
  const current = options.findIndex((button) => button === document.activeElement);
  const next = current === -1 ? 0 : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
  options[next]?.focus();
}

export function OmegaLaunch({ ready, status, level, previewTitle, start, openCollection, playButton }: {
  ready: boolean; status: 'idle' | 'loading' | 'error'; level: number; previewTitle?: string; start: () => void; openCollection: () => void;
  playButton: Ref<HTMLButtonElement>;
}) {
  return (
    <section className="md-retro md-launch" aria-labelledby="md-launch-title" onKeyDown={navigateMenu}>
      <h1 id="md-launch-title" className="md-retro-title"><PixelText tone="blue">{previewTitle ?? OMEGA_TITLE}</PixelText></h1>
      <p className="md-launch-level">Уровень {level}</p>
      <div className="md-retro-actions">
        <button type="button" ref={playButton} className="md-retro-option" disabled={!ready || status === 'loading'} onClick={start}>
          <PixelText tone="blue">{!ready ? 'Загрузка' : status === 'loading' ? 'Запускаем' : 'Начать забег'}</PixelText>
        </button>
        <button type="button" className="md-retro-option" onClick={openCollection}><PixelText tone="blue">{SECRET_COLLECTION_TITLE}</PixelText></button>
      </div>
      {status === 'error' && <p role="alert">Не удалось начать забег. Попробуй ещё раз.</p>}
    </section>
  );
}
