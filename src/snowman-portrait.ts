const colors = ['#da453c', '#326fbd', '#ffbb45', '#664296', '#25755a', '#b33468'];

export function drawSnowmanHead(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, variant: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);
  const color = colors[variant % colors.length]!;
  const eyes = variant % 3 - 1;
  ctx.fillStyle = '#b7d4e6';
  ctx.fillRect(-10, -11, 20, 10);
  ctx.fillRect(-8, -13, 16, 14);
  ctx.fillStyle = '#f6ffff';
  ctx.fillRect(-10, -12, 19, 9);
  ctx.fillRect(-7, -15, 14, 14);
  ctx.fillStyle = '#243347';
  ctx.fillRect(-6 + eyes, -10, 2, 3);
  ctx.fillRect(4 + eyes, -10, 2, 3);
  ctx.fillRect(-3, -4, 6, 1);
  ctx.fillRect(-4, -5, 1, 1);
  ctx.fillRect(3, -5, 1, 1);
  ctx.fillStyle = '#f78b34';
  ctx.fillRect(eyes - 1, -7, 5, 2);
  ctx.fillRect(eyes + 4, -7, 2, 1);
  ctx.fillStyle = color;
  ctx.fillRect(-9, -18, 18, 6);
  ctx.fillRect(-6, -21, 12, 4);
  ctx.fillRect(-10, -1, 20, 3);
  ctx.fillStyle = '#fff9e4';
  ctx.fillRect(-11, -15, 22, 3);
  ctx.fillRect(-2, -24, 4, 4);
  ctx.restore();
}
