export type Face = 'rest' | 'fire' | 'hurt';

export function drawFace(canvas: HTMLCanvasElement, face: Face, look: number, hp: number, infernal = false) {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, 34, 38);
  const pixel = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const low = hp < 35;
  const skin = infernal ? low ? '#a84a34' : '#c37b55' : low ? '#bea58f' : '#c48c62';
  const lit = infernal ? low ? '#f07845' : '#f5ad73' : low ? '#dfc3a5' : '#e5ac78';
  const shade = infernal ? '#853a29' : '#915b48';
  const dark = '#382931';

  pixel(2, 32, 30, 6, '#332a2d');
  pixel(5, 31, 24, 7, '#644334');
  pixel(7, 33, 5, 5, '#946040');
  pixel(22, 33, 5, 5, '#946040');
  pixel(11, 29, 12, 7, '#552c25');
  pixel(8, 4, 19, 26, dark);
  pixel(7, 7, 21, 18, dark);
  pixel(5, 14, 25, 9, dark);
  pixel(10, 7, 15, 22, skin);
  pixel(8, 10, 18, 13, skin);
  pixel(12, 28, 12, 4, shade);
  pixel(11, 31, 12, 3, '#9c492e');
  pixel(13, 32, 9, 2, '#d47042');
  pixel(8, 14, 2, 8, shade);
  pixel(24, 10, 2, 15, shade);
  pixel(6, 16, 3, 6, skin);
  pixel(25, 16, 4, 6, shade);
  pixel(11, 10, 13, 5, lit);
  pixel(11, 22, 5, 5, lit);
  pixel(23, 23, 2, 3, shade);
  pixel(9, 5, 17, 5, '#352b2d');
  pixel(12, 3, 11, 3, '#392a2b');
  pixel(10, 7, 13, 3, '#5e4237');
  pixel(10, 10, 4, 3, '#5e4237');
  pixel(22, 8, 3, 5, '#4c3432');
  pixel(12, 8, 5, 1, '#8c6050');
  pixel(16, 18, 3, 5, lit);
  pixel(18, 20, 2, 3, shade);
  pixel(16, 23, 4, 1, '#754637');
  for (const x of [11, 20]) {
    pixel(x, 16, 4, 3, '#f2debd');
    pixel(x + 1 + look, 16, 2, 3, '#25343c');
    pixel(x - 1, face === 'fire' ? 14 : 13, 6, 2, '#392624');
    if (face === 'fire') pixel(x < 15 ? x + 2 : x - 1, 15, 4, 1, dark);
  }
  if (face === 'hurt') {
    pixel(15, 25, 6, 4, dark);
    pixel(17, 26, 3, 1, '#e5c5a1');
    pixel(10, 20, 3, 1, '#af664e');
    pixel(23, 20, 2, 1, '#af664e');
  } else if (face === 'fire') {
    pixel(13, 25, 10, 4, dark);
    pixel(14, 25, 8, 2, '#ffe5be');
    pixel(18, 25, 1, 2, '#c6997b');
  } else {
    pixel(15, 26, 7, 2, '#704336');
    pixel(16, 28, 4, 1, lit);
  }
}
