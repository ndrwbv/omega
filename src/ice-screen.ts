import { rng } from './level';

export function makeIceScreen(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')!;
  const random = rng(84053);
  const crystals = Array.from({ length: 56 }, (_, i) => ({
    side: i % 4, at: random(), lean: (random() - .5) * 1.1,
    length: .29 + random() * .71, delay: random() * .66, width: .46 + random() * .8,
  }));
  let last = -1;

  return (cold: number) => {
    const scale = 352 / Math.max(1, canvas.clientWidth, canvas.clientHeight);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
    const tier = Math.round(cold * 52);
    if (last === tier && canvas.width === w && canvas.height === h) return;
    last = tier;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    context.clearRect(0, 0, w, h);
    if (!tier) return;
    const frost = tier / 52;
    const narrow = Math.min(w, h), spread = narrow * (.018 + .19 * frost);
    const edges = [[0, 0, 0, spread, w, spread], [0, h, 0, h - spread, w, spread],
      [0, 0, spread, 0, spread, h], [w, 0, w - spread, 0, spread, h]] as const;
    for (const [x, y, toX, toY, width, height] of edges) {
      const gradient = context.createLinearGradient(x, y, toX, toY);
      gradient.addColorStop(0, `rgba(124,200,242,${Math.min(.84, frost * .94)})`);
      gradient.addColorStop(.44, `rgba(144,213,245,${frost * .36})`);
      gradient.addColorStop(1, 'rgba(177,222,247,0)');
      context.fillStyle = gradient;
      context.fillRect(x === w ? w - width : x, y === h ? h - height : y, width, height);
    }
    for (const crystal of crystals) {
      const strength = Math.max(0, (frost - crystal.delay) / (1 - crystal.delay));
      if (!strength) continue;
      const vertical = crystal.side < 2;
      const positive = crystal.side % 2 === 0;
      const x = vertical ? crystal.at * w : positive ? 0 : w;
      const y = vertical ? positive ? 0 : h : crystal.at * h;
      const angle = (vertical ? positive ? Math.PI / 2 : -Math.PI / 2 : positive ? 0 : Math.PI) + crystal.lean;
      const length = narrow * (.025 + strength * .24) * crystal.length;
      context.save();
      context.translate(x, y); context.rotate(angle);
      context.fillStyle = `rgba(168,218,241,${strength * .58})`;
      context.beginPath();
      context.moveTo(-2, -length * .09); context.lineTo(length * .62, -length * .055);
      context.lineTo(length, 0); context.lineTo(length * .46, length * .085);
      context.lineTo(-2, length * .13); context.fill();
      context.strokeStyle = `rgba(217,243,255,${strength * .86})`;
      context.lineWidth = crystal.width;
      context.beginPath();
      context.moveTo(0, 0); context.lineTo(length, 0);
      for (const along of [.27, .43, .61, .76]) for (const side of [-1, 1]) {
        const branch = (1 - along) * length;
        context.moveTo(length * along, 0);
        context.lineTo(length * along + branch * .26, side * branch * .24);
        context.lineTo(length * along + branch * .51, side * branch * .25);
      }
      context.stroke();
      context.restore();
    }
  };
}
