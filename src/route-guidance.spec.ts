import { describe, expect, it } from 'vitest';
import { makeWrongWayWarning } from './route-guidance';

describe('Указатель маршрута Омеги', () => {
  it('предупреждает после движения от офиса и гасит предупреждение при возвращении', () => {
    const wrongWay = makeWrongWayWarning();
    expect(wrongWay(312, 0)).toBe(false);
    expect(wrongWay(312, .1)).toBe(false);
    expect(wrongWay(313, .2)).toBe(false);
    expect(wrongWay(314, .3)).toBe(true);
    expect(wrongWay(314, .4)).toBe(true);
    expect(wrongWay(313, .5)).toBe(false);
    expect(wrongWay(312, .6)).toBe(false);
  });

  it('пропускает телепорт, пограничное покачивание и движение к предмету обучения', () => {
    const wrongWay = makeWrongWayWarning();
    expect(wrongWay(100, 0)).toBe(false);
    expect(wrongWay(100, .1)).toBe(false);
    expect(wrongWay(125, .2)).toBe(false);
    expect(wrongWay(125, .3)).toBe(false);
    expect(wrongWay(126, .4)).toBe(false);
    expect(wrongWay(125, .5)).toBe(false);
    expect(wrongWay(126, .6)).toBe(false);
    expect(wrongWay(127, .7, false)).toBe(false);
    expect(wrongWay(128, .8)).toBe(false);
  });

  it('гасит предупреждение, когда игрок остановился или вернулся из паузы', () => {
    const wrongWay = makeWrongWayWarning();
    wrongWay(100, 0);
    wrongWay(100, .1);
    expect(wrongWay(102, .2)).toBe(true);
    for (const time of [.4, .6, .8]) expect(wrongWay(102, time)).toBe(true);
    expect(wrongWay(102, 1)).toBe(false);
    expect(wrongWay(107, 3)).toBe(false);
  });
});
