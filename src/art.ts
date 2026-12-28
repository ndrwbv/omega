import * as T from 'three';
import { rng } from './level';

export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!; c.imageSmoothingEnabled = false; draw(c);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace; tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestMipmapNearestFilter;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function grain(c: CanvasRenderingContext2D, w: number, h: number, seed: number, count: number, alpha = 1) {
  const r = rng(seed);
  c.save(); c.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    c.fillStyle = r() < .5 ? '#10091b' : '#ffedc7';
    const x = Math.floor(r() * w), y = Math.floor(r() * h);
    c.fillRect(x, y, 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 2));
  }
  c.restore();
}

const DRINKIT_BLUE = '#1266be';
const DRINKIT_WHITE = '#fff9ed';

function drawDrinkitWhale(c: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = DRINKIT_WHITE;
  c.beginPath();
  c.moveTo(-10, 18);
  c.bezierCurveTo(1, 19, 11, 7, 23, 10);
  c.bezierCurveTo(32, 12, 34, 34, 22, 40);
  c.lineTo(14, 41);
  c.lineTo(6, 48);
  c.lineTo(8, 41);
  c.lineTo(0, 43);
  c.bezierCurveTo(-16, 41, -24, 32, -25, 21);
  c.lineTo(-30, 17);
  c.lineTo(-32, 10);
  c.lineTo(-25, 14);
  c.lineTo(-19, 10);
  c.lineTo(-20, 16);
  c.closePath();
  c.fill();
  c.fillStyle = DRINKIT_BLUE;
  c.fillRect(21, 27, 3, 2);
  c.fillRect(23, 34, 8, 1);
  c.restore();
}

function drawDrinkitWordmark(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.fillStyle = DRINKIT_WHITE;
  c.font = `bold ${size}px sans-serif`;
  c.textAlign = 'center';
  c.fillText('ДРИНКИТ', x, y);
}

export function drinkitSleeve() {
  return texture(256, 96, (c) => {
    c.fillStyle = DRINKIT_BLUE;
    c.fillRect(0, 0, 256, 96);
    c.fillStyle = '#eee7dc';
    c.fillRect(0, 82, 256, 14);
    for (const x of [0, 128, 256]) {
      drawDrinkitWhale(c, x, 14, 1);
      drawDrinkitWordmark(c, x, 76, 10);
    }
  });
}

export function drinkitMarquee() {
  return texture(256, 56, (c) => {
    c.fillStyle = DRINKIT_BLUE;
    c.fillRect(0, 0, 256, 56);
    drawDrinkitWhale(c, 48, 1, .95);
    drawDrinkitWordmark(c, 158, 39, 32);
  });
}

export function snowFloorTexture() {
  return texture(32, 32, (canvas) => {
    canvas.fillStyle = '#a0b6c9';
    canvas.fillRect(0, 0, 32, 32);
    const random = rng(184);
    for (let i = 0; i < 165; i++) {
      canvas.fillStyle = random() < .48 ? '#b6c8d6' : '#869db4';
      canvas.fillRect(random() * 32, random() * 32, 1 + random() * 2.2, 1 + random() * 2);
    }
  });
}

export function serverRackTexture(back: boolean, variant: number) {
  return texture(64, 256, (c) => {
    const r = rng(50341 + variant * 1991 + Number(back) * 30);
    c.fillStyle = '#242b32'; c.fillRect(0, 0, 64, 256);
    c.fillStyle = '#52717c'; c.fillRect(2, 0, 3, 256); c.fillRect(59, 0, 3, 256);
    c.fillStyle = '#6f8188'; c.fillRect(6, 4, 52, 6); c.fillRect(6, 245, 52, 7);
    for (let y = 12; y < 244; y += 13) {
      c.fillStyle = y % 3 ? '#394852' : '#48575e'; c.fillRect(6, y, 52, 11);
      c.fillStyle = '#17252e'; c.fillRect(8, y + 2, 47, 7);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#647680'; c.fillRect(13, y + 3 + i * 2, back ? 37 : 28, 1);
      }
      if (!back) {
        c.fillStyle = '#71858a'; c.fillRect(7, y + 3, 3, 4);
        c.fillStyle = r() > .81 ? '#f5b760' : r() > .39 ? '#83e2be' : '#6ac2ea';
        c.fillRect(46, y + 3, 2, 2); c.fillRect(52, y + 3, 2, 2);
        c.fillStyle = '#364f59'; c.fillRect(46, y + 7, 8, 1);
      }
    }
    grain(c, 64, 256, 857 + variant, 540, .11);
  });
}

export function signTexture(title: string, sub: string, orange = false) {
  return texture(192, 64, (c) => {
    c.fillStyle = orange ? '#8c361d' : '#1c272b'; c.fillRect(0, 0, 192, 64);
    c.fillStyle = orange ? '#ffb35d' : '#97aa91'; c.fillRect(2, 2, 188, 2); c.fillRect(2, 60, 188, 2);
    c.fillStyle = orange ? '#fff0c8' : '#f0e9c7'; c.textAlign = 'center';
    c.font = 'bold 22px monospace'; c.fillText(title, 96, 30, 177);
    c.fillStyle = orange ? '#ffd088' : '#b5b69c'; c.font = 'bold 10px monospace'; c.fillText(sub, 96, 47, 173);
  });
}

export function splatTexture(seed: number) {
  return texture(32, 32, (c) => {
    const r = rng(seed);
    for (let i = 0; i < 98; i++) {
      const a = r() * Math.PI * 2, d = (1 - r() ** 2) * 14;
      const x = Math.floor(16 + Math.cos(a) * d), y = Math.floor(16 + Math.sin(a) * d * .84);
      const size = d < 7 ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2.4);
      c.fillStyle = i % 3 ? '#ecf6fd' : '#afc7df'; c.fillRect(x, y, size, size);
      if (d < 11) { c.fillStyle = '#c7dcee'; c.fillRect(x, y + size, size, 1); }
    }
  });
}

export function powderTexture() {
  return texture(24, 24, (c) => {
    const r = rng(31);
    for (let i = 0; i < 87; i++) {
      const a = r() * Math.PI * 2, d = r() * 10;
      c.fillStyle = i % 3 ? '#e1f1fcb0' : '#a7bed68a';
      c.fillRect(Math.floor(12 + Math.cos(a) * d), Math.floor(12 + Math.sin(a) * d), 2, 2);
    }
  });
}
export function rocketSmokeTexture() {
  return texture(64, 64, (c) => {
    const random = rng(731);
    for (let i = 0; i < 13; i++) {
      const angle = random() * Math.PI * 2;
      const offset = random() * 14;
      const x = 32 + Math.cos(angle) * offset, y = 32 + Math.sin(angle) * offset;
      const radius = 12 + random() * 13;
      const lobe = c.createRadialGradient(x, y, 0, x, y, radius);
      lobe.addColorStop(0, i < 4 ? '#ffffff8c' : '#f0effe55');
      lobe.addColorStop(.58, '#ffffff36');
      lobe.addColorStop(1, '#ffffff00');
      c.fillStyle = lobe;
      c.fillRect(Math.floor(x - radius), Math.floor(y - radius), Math.ceil(radius * 2), Math.ceil(radius * 2));
    }
  });
}

export function flashTexture() {
  return texture(32, 32, (c) => {
    c.translate(16, 16);
    for (const [color, size] of [['#ec6729', 1], ['#ffb940', .78], ['#fff5b6', .49]] as const) {
      c.fillStyle = color; c.beginPath();
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12, d = (i % 2 ? 6 : i % 3 ? 11 : 15) * size;
        c.lineTo(Math.round(Math.cos(angle) * d), Math.round(Math.sin(angle) * d));
      }
      c.fill();
    }
  });
}
export function gunTexture(wood: boolean) {
  return texture(32, 32, (c) => {
    c.fillStyle = wood ? '#995832' : '#66737a'; c.fillRect(0, 0, 32, 32);
    const r = rng(wood ? 317 : 913);
    for (let i = 0; i < 39; i++) {
      const x = Math.floor(r() * 32), y = Math.floor(r() * 32);
      c.fillStyle = wood ? ['#8c5b3e', '#563227', '#ac7650'][i % 3]! : ['#606a6d', '#29323a', '#778083'][i % 3]!;
      c.fillRect(x, y, wood ? 2 + Math.floor(r() * 11) : 1 + Math.floor(r() * 4), 1);
    }
  });
}

export function skyTexture() {
  return texture(256, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#26273d'); g.addColorStop(.5, '#727689'); g.addColorStop(.7, '#b2a39a'); g.addColorStop(1, '#61687f');
    c.fillStyle = g; c.fillRect(0, 0, 256, 128);
    const r = rng(124);
    for (let i = 0; i < 250; i++) {
      c.fillStyle = i % 2 ? '#ebc8ac18' : '#222e4516';
      c.fillRect(Math.floor(r() * 256), 32 + Math.floor(r() * 42), 6 + r() * 26, 1 + r() * 2);
    }
  });
}

export function frostTexture() {
  return texture(32, 32, (c) => {
    const r = rng(812);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const d = ((x - 15.5) / 15) ** 2 + ((y - 15.5) / 15) ** 2;
      if (d > .66 + r() * .3) continue;
      c.fillStyle = ['#779eaf', '#9fc1d4', '#badce3', '#d1e4ee', '#e4f3f6'][Math.floor(r() * 5)]!;
      c.fillRect(x, y, 1, 1);
    }
  });
}

export function brokenGlass() {
  return texture(32, 48, (c) => {
    const r = rng(5528);
    for (let y = 0; y < 48; y++) {
      const taper = y < 12 ? (12 - y) * .48 : y > 32 ? (y - 32) * .52 : 0;
      const left = Math.floor(taper + r() * 2), right = Math.floor(taper * .65 + r() * 2);
      c.fillStyle = '#9dc8df'; c.fillRect(0, y, left, 1); c.fillRect(32 - right, y, right, 1);
      c.fillStyle = '#ebf8fc'; c.fillRect(left, y, 1, 1); c.fillRect(31 - right, y, 1, 1);
    }
  });
}

export function glassFrost() {
  return texture(32, 48, (c) => {
    c.fillStyle = '#b3d8e34d';
    c.fillRect(0, 0, 32, 48);
    const r = rng(77);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) {
      const edge = Math.min(x, 31 - x, y, 47 - y);
      if (edge < 1 + r() * (y > 30 ? 12 : 6)) {
        c.fillStyle = x % 4 ? '#a4cee3ac' : '#e0f8ffdf'; c.fillRect(x, y, 1, 1);
      } else if ((x + y) % 18 < 2 && x < 23) {
        c.fillStyle = '#b3dbed4a'; c.fillRect(x, y, 1, 1);
      }
    }
  });
}

export function snowSurface(matter: 'snow' | 'ice' | 'grit') {
  const pigments = {
    snow: ['#fffaf4', '#e7e7eb', '#c9d4de'],
    ice: ['#ecfbff', '#b9d6e6', '#8da8ba'],
    grit: ['#f8f2de', '#c4bcb0', '#aaa2a1'],
  }[matter];
  return texture(24, 24, (c) => {
    const r = rng(31 + matter.charCodeAt(0));
    c.fillStyle = pigments[0]!; c.fillRect(0, 0, 24, 24);
    for (let i = 0; i < 31; i++) {
      const x = Math.floor(r() * 24), y = Math.floor(r() * 24);
      c.fillStyle = pigments[i % 4 ? 1 : 2]!;
      c.fillRect(x, y, matter === 'ice' ? 1 : 1 + Math.floor(r() * 4), matter === 'ice' ? 2 + Math.floor(r() * 6) : 1 + Math.floor(r() * 2));
    }
  });
}

export function pickupHalo() {
  return texture(48, 32, (c) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
      const u = (x - 23.5) / 23.5, v = (y - 15.5) / 15.5;
      const radius = u * u + v * v;
      if (radius > 1) continue;
      const intensity = Math.floor((1 - radius) ** 2 * 7) / 7;
      c.fillStyle = `rgba(255,176,70,${intensity})`;
      c.fillRect(x, y, 1, 1);
    }
  });
}
