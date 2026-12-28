import { describe, expect, it, vi } from 'vitest';
import { decodeOmegaReplay, OMEGA_MAX_REPLAY_LENGTH, OMEGA_MAX_TICKS, OmegaRecorder, OmegaReplayError, replayOmega, type OmegaReplayInput } from './replay';
import * as simulation from './simulation';
import { type Run } from './simulation';

const config = { seed: 16, level: 1, ownedCards: [] };
const idle = { forward: 0, strafe: 0, turn: 0, fire: false, jump: false, sprint: false };
const newTestRun = () => simulation.newRun(config.seed, config.level, config.ownedCards);

function ticks(recorder: OmegaRecorder, run: Run, count: number, input: Partial<OmegaReplayInput> = {}) {
  for (let i = 0; i < count; i++) {
    if (!recorder.step(run, { ...idle, yaw: run.player.a, pitch: run.player.pitch, ...input })) break;
  }
}

describe('воспроизведение забега «Омеги»', () => {
  it('считает очки повторно по управлению, включая движение, прицеливание и выстрел', async () => {
    const run = newTestRun();
    const recorder = new OmegaRecorder();
    const target = run.enemies.find(({ first }) => first)!;
    const advance = Math.floor((run.player.y - target.y) / 14 * 60);
    ticks(recorder, run, advance, { forward: 1 });
    expect(run.armed).toBe(true);
    expect(run.ammo).toBe(7);
    ticks(recorder, run, 250);
    const yaw = Math.atan2(target.y - run.player.y, target.x - run.player.x);
    ticks(recorder, run, 120, { yaw: yaw + 8 * Math.PI, pitch: -.02, fire: true });
    expect(run.events).toContain('fire');
    expect(run.score).toBeGreaterThan(0);
    await expect(replayOmega(config, recorder.encode())).resolves.toEqual({
      ticks: recorder.length,
      points: run.score, melted: run.melted,
      status: run.status,
      cards: run.cards.filter(({ taken }) => taken).map(({ id }) => id),
    });
  });

  it('воспроизводит переключение на ракетницу и выстрел только с новой версией правил', async () => {
    const rules = { ...config, rocketJump: true } as const;
    const run = simulation.newRun(rules.seed, rules.level, rules.ownedCards,
      undefined, undefined, undefined, undefined, undefined, rules);
    const target = run.enemies.find(({ first }) => first)!;
    const recorder = new OmegaRecorder();
    ticks(recorder, run, Math.floor((run.player.y - target.y) / 14 * 60), { forward: 1 });
    const yaw = Math.atan2(target.y - run.player.y, target.x - run.player.x);
    ticks(recorder, run, 1, { yaw, pitch: -.19, switchWeapon: true, fire: true });
    expect(run.shots.filter(({ rocket }) => rocket)).toHaveLength(1);
    ticks(recorder, run, 36);
    expect(run.events).toContain('rocket-impact');
    expect(run.score).toBeGreaterThan(0);
    await expect(replayOmega(rules, recorder.encode())).resolves.toMatchObject({
      ticks: recorder.length, points: run.score, melted: run.melted,
    });
    await expect(replayOmega(config, recorder.encode())).rejects.toThrow(OmegaReplayError);
  });

  it('сохраняет четвертый слот в повторах старых и новых забегов', async () => {
    const rules = { ...config, weaponSlots: true, secretMachineGun: true } as const;
    const run = simulation.newRun(rules.seed, rules.level, rules.ownedCards,
      undefined, undefined, undefined, undefined, undefined, rules);
    const recorder = new OmegaRecorder();
    ticks(recorder, run, 1, { weaponAction: 4 });
    expect(run.machineGun).toBeUndefined();
    await expect(replayOmega(rules, recorder.encode())).resolves.toMatchObject({ ticks: 1 });
    await expect(replayOmega({ ...rules, secretMachineGun: undefined }, recorder.encode())).resolves.toMatchObject({ ticks: 1 });
  });

  it('записывает пинок в забеге с новой выдачей оружия', async () => {
    const rules = { ...config, rocketJump: true, weaponLoadout: 'rocket' } as const;
    const run = simulation.newRun(rules.seed, rules.level, rules.ownedCards,
      undefined, undefined, undefined, undefined, undefined, rules);
    const recorder = new OmegaRecorder();
    ticks(recorder, run, 1, { melee: true });
    expect(run.events).toContain('kick');
    await expect(replayOmega(rules, recorder.encode())).resolves.toMatchObject({ ticks: 1 });
    await expect(replayOmega({ ...config, rocketJump: true }, recorder.encode())).rejects.toThrow(OmegaReplayError);
  });

  it('отклоняет некорректный формат и значения за пределами управления', async () => {
    expect(() => decodeOmegaReplay('A'.repeat(OMEGA_MAX_REPLAY_LENGTH + 8))).toThrow(OmegaReplayError);
    expect(() => decodeOmegaReplay('AAAAAA==')).toThrow(OmegaReplayError);
    expect(() => decodeOmegaReplay('invalid!')).toThrow(OmegaReplayError);
    const run = newTestRun();
    const recorder = new OmegaRecorder();
    ticks(recorder, run, 1);
    const bytes = decodeOmegaReplay(recorder.encode());
    const view = new DataView(bytes.buffer);
    view.setInt16(4, -32768, true);
    await expect(replayOmega(config, btoa(String.fromCharCode(...bytes)))).rejects.toThrow(OmegaReplayError);
    expect(() => ticks(recorder, run, 1, { forward: 3 })).toThrow(OmegaReplayError);
  });

  it('разрешает пропустить обучение и отклоняет возврат к нему после начала игры', async () => {
    const run = newTestRun();
    const recorder = new OmegaRecorder();
    ticks(recorder, run, 8, { intro: 'controls' });
    ticks(recorder, run, 8);
    const tutorial = new OmegaRecorder();
    ticks(tutorial, newTestRun(), 1, { intro: 'gun' });
    await expect(replayOmega(config, recorder.encode())).resolves.toMatchObject({ ticks: 16, status: 'playing' });
    await expect(replayOmega(config, recorder.encode() + tutorial.encode())).rejects.toThrow(OmegaReplayError);
  });

  it('сохраняет итог на лимите в 30 минут и оставляет короткую запись незавершенной', async () => {
    const run = newTestRun();
    const recorder = new OmegaRecorder();
    ticks(recorder, run, OMEGA_MAX_TICKS, { intro: 'controls' });
    expect(recorder.length).toBe(OMEGA_MAX_TICKS);
    expect(run.status).toBe('playing');
    await expect(replayOmega(config, recorder.encode())).resolves.toMatchObject({
      ticks: OMEGA_MAX_TICKS, status: 'lost', points: run.score, melted: run.melted,
    });
  });

  it('записывает последний тик и отклоняет продолжение после завершения забега', async () => {
    const run = newTestRun();
    run.player.hp = 0;
    const recorder = new OmegaRecorder();
    ticks(recorder, run, 2);
    expect(run.status).toBe('lost');
    expect(recorder.length).toBe(1);

    const terminalFixture = newTestRun();
    terminalFixture.player.hp = 0;
    const createRun = vi.spyOn(simulation, 'newRun').mockReturnValueOnce(terminalFixture);
    try {
      await expect(replayOmega(config, recorder.encode().repeat(2))).rejects.toThrow('Replay continued after the game ended');
    } finally {
      createRun.mockRestore();
    }
  });
});
