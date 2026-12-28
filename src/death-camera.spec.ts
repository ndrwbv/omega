import { describe, expect, it } from 'vitest';
import { makeDeathCamera, DEATH_CAMERA_SECONDS } from './death-camera';
import { EYE } from './level';
import { newRun, step } from './simulation';

const idle = { forward: 0, strafe: 0, turn: 0, jump: false, fire: false, sprint: false };

describe('Omega death camera', () => {
  it('falls, rebounds briefly, and rests on the floor', () => {
    const run = newRun(14);
    const { player } = run;
    const update = makeDeathCamera(run);
    const heights = Array.from({ length: 111 }, (_, i) => update(i / 100).z - player.z);
    const floorContact = heights.findIndex((height) => height < .16);
    expect(heights[0]).toBeCloseTo(EYE, 6);
    expect(floorContact).toBeGreaterThan(0);
    expect(Math.max(...heights.slice(floorContact, floorContact + 26))).toBeGreaterThan(.20);
    const final = update(DEATH_CAMERA_SECONDS);
    expect(final.z - player.z).toBeCloseTo(.13, 2);
    expect(Math.abs(final.roll)).toBeGreaterThan(1);
  });

  it('carries real knockback from the fatal blast into the camera fall', () => {
    const run = newRun(14, 2, [], true, true, true, true, true,
      { rocketJump: true, rocketImpact: true, rocketKnockback: true });
    run.enemies = [];
    const p = run.player;
    p.hp = 1;
    run.shots.push({ x: p.x - .62, y: p.y, z: p.z + .86, vx: 30, vy: 0, vz: 0,
      hostile: true, rocket: true, life: .2, blast: 1, color: 0xffaa44 });
    step(run, 1 / 120, idle);
    expect(run.status).toBe('lost');
    expect(run.fatalBlast).toBe(true);
    expect(p.vx).toBeGreaterThan(0);
    const camera = makeDeathCamera(run);
    expect(camera(.10).x - p.x).toBeGreaterThan(.35);
    expect(camera(DEATH_CAMERA_SECONDS).z - p.z).toBeLessThan(.27);
  });
});
