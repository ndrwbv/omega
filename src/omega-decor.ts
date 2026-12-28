import * as T from 'three';
import blueRabbit from './assets/omega-blue-rabbit.webp';
import gachet from './assets/omega-gachet.webp';
import mao from './assets/omega-mao.webp';
import pinkRabbit from './assets/omega-pink-rabbit.webp';
import { drinkitMarquee, signTexture, texture } from './art';
import { cellAt, floorAt, rng, SHOP_DOOR_HEIGHT, SHOP_WALL_THICKNESS, shopPoint, shopWallSections, type Level, type Market, type Shop } from './level';
import type { Kit, Resources } from './models';
import { SHOP_INTERIORS, shopFixtures } from './shop-fixtures';
import type { OmegaMaterialMaps } from './omega-materials';

export function passageMarket(res: Resources, k: Kit, group: T.Group, market: Market, floor: number) {
  const grocery = market.kind === 'grocery';
  const frame = grocery ? 0xb6bec1 : 0x38313a;
  const accent = grocery ? 0x409350 : 0x81664d;
  const packages = grocery ? [0xec5851, 0xf0cc54, 0x80b45b, 0x5e96cf] : [0x80636a, 0xa38b62, 0x586a73, 0x69526b];
  const board = res.own(new T.MeshBasicMaterial({
    map: res.own(signTexture(grocery ? 'SPAR' : 'ТАБАК', grocery ? 'ПРОДУКТЫ' : 'ТАБАЧНЫЙ МАГАЗИН', grocery)),
  }));
  const face = res.own(new T.PlaneGeometry(1, 1));
  const doorway = (x: number, y: number, rotation: number) => {
    const root = k.group(group, x, floor, y);
    root.rotation.y = rotation;
    const top = 4.17, lintel = top - SHOP_DOOR_HEIGHT;
    k.block(root, frame, 0, SHOP_DOOR_HEIGHT + lintel / 2, 0, 3.04, lintel, .21);
    k.block(root, accent, 0, SHOP_DOOR_HEIGHT + .035, .12, 3.02, .10, .09);
    for (const side of [-1, 1]) k.block(root, frame, side * 1.53, SHOP_DOOR_HEIGHT / 2, 0, .14, SHOP_DOOR_HEIGHT, .24);
    return root;
  };
  const entryNormal = Math.sign(market.entry.x - market.x);
  const entry = doorway(market.entry.x + entryNormal * .5, market.entry.y, entryNormal * Math.PI / 2);
  k.mesh(entry, face, board, 0, 2.73, .115, 2.73, .58, 1);
  const exitSide = Math.sign(market.exit.y - market.y);
  doorway(market.exit.x, market.exit.y + exitSide * .5, exitSide > 0 ? Math.PI : 0);
  for (const fixture of market.fixtures) {
    const height = fixture.top - floor, width = fixture.w * 2, depth = fixture.d * 2;
    const rack = k.group(group, fixture.x, floor, fixture.y);
    rack.userData.fixture = fixture.damage;
    if (fixture.y < market.y) rack.rotation.y = Math.PI;
    if (fixture.kind === 'table') {
      k.block(rack, frame, 0, height - .042, 0, width, .08, depth);
      for (const x of [-.45, .45]) {
        k.block(rack, frame, x, height / 2, 0, .04, height, .052);
        k.mesh(rack, k.cylinder, k.mat(0xeee8da), x * .75, height + .068, 0, .105, .13, .105);
      }
      k.mesh(rack, k.cylinder, k.mat(0xc5813c), 0, height + .045, -.09, .19, .045, .19);
      continue;
    }
    if (fixture.kind === 'till') {
      k.block(rack, frame, 0, height / 2, 0, width, height, depth);
      k.block(rack, accent, 0, height - .03, 0, width, .07, depth);
      k.block(rack, 0x282f35, .23, height + .12, .06, .36, .24, .28);
      k.block(rack, 0xa0d08d, .23, height + .15, -.087, .27, .11, .018);
      continue;
    }
    const cold = fixture.kind === 'fridge';
    k.block(rack, frame, 0, height / 2, depth / 2 - .035, width, height, .07);
    for (const side of [-1, 1]) k.block(rack, frame, side * (width / 2 - .04), height / 2, 0, .08, height, depth);
    for (const shelf of [.18, .61, 1.04, 1.47]) {
      k.block(rack, frame, 0, shelf, 0, width, .07, depth);
      k.block(rack, accent, 0, shelf + .016, -depth / 2, width, .034, .024);
      for (let bin = 0; bin < 7; bin++) {
        const x = (bin - 3) * .28, tall = .13 + (bin % 3) * .041;
        k.block(rack, packages[(bin + Math.round(shelf * 9)) % packages.length]!, x, shelf + tall / 2 + .042, -.10, .19, tall, .29);
        if (grocery) k.block(rack, 0xfff3db, x, shelf + tall * .67 + .031, -.251, .133, .045, .014);
      }
    }
    if (cold) {
      k.block(rack, frame, 0, height - .06, 0, width, .12, depth);
      const glass = res.own(new T.MeshBasicMaterial({ color: 0xbce7ff, transparent: true, opacity: .16, depthWrite: false }));
      k.mesh(rack, face, glass, 0, height / 2, -depth / 2, width - .16, height - .15, 1).rotation.y = Math.PI;
      for (const x of [-width / 6, width / 6]) k.block(rack, 0x738791, x, height / 2, -depth / 2 - .025, .043, height - .16, .043);
      k.block(rack, 0xb5eeff, 0, height - .19, -depth / 2, width - .16, .036, .031);
    }
  }
}

function dumplingMarquee(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#202879';
  ctx.fillRect(0, 0, 256, 56);
  const ellipse = (x: number, y: number, rx: number, ry: number, color: string, angle = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    ctx.fill();
  };
  const ink = '#101021', cream = '#fff0dc';
  ellipse(57, 11, 5, 6, ink);
  ellipse(81, 11, 5, 6, ink);
  ellipse(69, 35, 19, 15, ink);
  ellipse(69, 22, 17, 14, cream);
  ellipse(62, 22, 5, 6, ink, .4);
  ellipse(76, 22, 5, 6, ink, -.4);
  ellipse(63, 21, 1.5, 2, '#fff');
  ellipse(75, 21, 1.5, 2, '#fff');
  ellipse(69, 28, 2, 1.5, ink);
  ellipse(69, 44, 15, 3.6, '#8998bb');
  for (const x of [61, 69, 77]) {
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.arc(x, 42, 5, Math.PI, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = cream;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('ПЕЛЬМЕНИ', 105, 23, 124);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('熊猫饺子', 106, 45, 116);
}

function marquee(res: Resources, mode: Shop['kind']) {
  return res.own(texture(256, 56, (ctx) => {
    if (mode === 'dumplings') {
      dumplingMarquee(ctx);
      return;
    }
    if (mode === 'confectionery') {
      ctx.fillStyle = '#65263f';
      ctx.fillRect(0, 0, 256, 56);
      ctx.fillStyle = '#ffd8d2';
      ctx.font = '900 29px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('СЛАДКИЙ ЦЕХ', 128, 37, 238);
      return;
    }
    if (mode === 'eurospar') {
      ctx.fillStyle = '#f9f5ec';
      ctx.fillRect(0, 0, 256, 56);
      ctx.fillStyle = '#d83233'; ctx.fillRect(0, 0, 205, 32);
      ctx.fillStyle = '#fff'; ctx.font = '900 29px system-ui, sans-serif';
      ctx.fillText('EUROSPAR', 9, 26, 187);
      ctx.fillStyle = '#178a5b'; ctx.font = 'italic 800 18px system-ui, sans-serif'; ctx.fillText('express', 127, 51);
      ctx.beginPath(); ctx.arc(230, 18, 13, 0, Math.PI * 2); ctx.strokeStyle = '#178a5b'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(230, 8); ctx.lineTo(221, 23); ctx.lineTo(239, 23); ctx.fill();
    } else {
      const bake = mode === 'bakery';
      ctx.fillStyle = bake ? '#572919' : '#212e54';
      ctx.fillRect(0, 0, 256, 56);
      ctx.fillStyle = bake ? '#ffc981' : '#c1d8ff';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bake ? 'ПЕКАРНЯ' : 'КНИГИ', 128, 33, 230);
      ctx.fillRect(32, 43, 192, 2);
    }
  }));
}

function buildDumplingRoom(res: Resources, k: Kit, root: T.Group, face: T.PlaneGeometry, wood: T.Material) {
  const feature = res.own(texture(384, 144, (ctx) => {
    ctx.fillStyle = '#e8d8d2';
    ctx.fillRect(0, 0, 384, 144);
    ctx.beginPath();
    ctx.roundRect(13, 6, 358, 155, [56, 56, 0, 0]);
    ctx.clip();
    ctx.fillStyle = '#523455';
    ctx.fillRect(0, 0, 384, 144);
    ctx.fillStyle = '#654468';
    for (let x = 14; x < 372; x += 4) ctx.fillRect(x, 6, 1, 138);
    const colors = ['#f2539b', '#ffb839', '#4eaaf2', '#b7d650'];
    for (let i = 0; i < 32; i++) {
      const x = 34 + i * 10.2, y = 72 + Math.sin(i * .42) * 19 + Math.cos(i * 1.32) * 10;
      ctx.strokeStyle = colors[i % colors.length]!;
      ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 8 : 2.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    const glow = ctx.createLinearGradient(0, 113, 0, 138);
    glow.addColorStop(0, '#f887bc00');
    glow.addColorStop(.65, '#f887bc');
    glow.addColorStop(1, '#f4b8cf');
    ctx.fillStyle = glow;
    ctx.fillRect(13, 113, 358, 25);
  }));
  const panel = res.own(new T.MeshBasicMaterial({ map: feature }));
  const light = res.own(new T.MeshBasicMaterial({ color: 0xffeee4 }));
  k.block(root, 0xf3e1d3, 0, 1.63, -3.40, 8.18, 3.25, .11);
  k.mesh(root, face, panel, 0, 2.02, -3.335, 7.16, 2.08, 1);
  k.block(root, 0x727876, 0, 1.13, -3.19, 6.50, .27, .35);
  for (let i = -18; i <= 18; i++) {
    k.mesh(root, k.cone, k.mat(i % 3 ? 0x96bc4c : 0xc1d758), i * .172, 1.28, -3.12, .087, .26, .084);
  }
  k.block(root, 0x9e8c84, 0, .24, -2.62, 6.42, .48, .69);
  k.block(root, 0xf0c2b5, 0, .53, -2.62, 6.42, .15, .72);
  for (const x of [-2.28, 0, 2.28]) {
    k.block(root, 0xeebdb1, x * .94, .86, -2.93, 2.10, .54, .15);
    k.mesh(root, k.box, wood, x, .79, -1.54, 1.52, .065, .77);
    k.block(root, 0x25232a, x, .39, -1.54, .091, .76, .091);
    k.block(root, 0x25232a, x, .04, -1.54, .48, .065, .42);
  }
  for (const x of [-2.1, 2.1]) {
    k.block(root, 0x282535, x, 2.86, -1.83, .029, .55, .03);
    k.mesh(root, k.ball, light, x, 2.55, -1.83, .18, .18, .18);
  }
}

function roomWallSection(k: Kit, root: T.Group, x: number, y: number, z: number) {
  const section = k.group(root, x, y, z);
  section.userData.roomWall = true;
  return section;
}

function tradeFixtures(res: Resources, k: Kit, root: T.Group, level: Level, shop: Shop) {
  const { palette: [frame, accent] } = SHOP_INTERIORS[shop.kind];
  const fixtures = shopFixtures(shop.kind, shop.expanded);
  const lit = res.own(new T.MeshBasicMaterial({ color: shop.kind === 'drinkit' ? 0xbce9ff : 0xffe6be }));
  const wood = 0x855c41, metal = 0xb3c2c7;
  const goods = shop.kind === 'books' ? [0xa55959, 0xc49953, 0x438681, 0x6373ae, 0xb88eb7]
    : shop.kind === 'eurospar' ? [0xf8a653, 0xc8585c, 0x7db763, 0xf3da7d, 0x78a9c5] : [0xc58552, 0xe9a46e, 0xe5cf9f];
  for (const [index, [kind, x, depth, width, span, height]] of fixtures.entries()) {
    const item = k.group(root, x, 0, -depth);
    item.userData.fixture = shop.fixtureDamage?.[index];
    if (kind === 'books' || kind === 'fridge') {
      k.block(item, frame, 0, height / 2, -span * .40, width, height, span * .20);
      for (const side of [-1, 1]) k.block(item, frame, side * (width / 2 - .05), height / 2, 0, .10, height, span);
      const rows = kind === 'fridge' ? 5 : Math.ceil(height / .51);
      for (let row = 0; row <= rows; row++) {
        const y = .095 + (height - .14) * row / rows;
        k.block(item, row === rows ? frame : wood, 0, y, 0, width - .15, .071, span - .05);
        if (row === rows) break;
        const columns = Math.floor(width / .18);
        for (let j = 0; j < columns; j++) {
          const h = (.18 + ((j * 11 + row * 7) % 5) * .039) * (kind === 'fridge' ? .85 : 1);
          const paint = goods[(j + row * 2) % goods.length]!;
          const sx = (j - (columns - 1) / 2) * .159;
          if (kind === 'books') {
            k.block(item, paint, sx, y + h / 2 + .04, span * .27, .110, h, span * .30).rotation.z = j % 4 ? 0 : .10;
            k.block(item, 0xf2e5c4, sx, y + h * .72 + .04, span * .43, .065, .018, .013);
          } else {
            k.mesh(item, k.cylinder, k.mat(paint), sx, y + h / 2 + .04, span * .22, .10, h, .10);
          }
        }
      }
      if (kind === 'fridge') {
        k.mesh(item, k.box, lit, 0, height - .075, span * .44, width * .9, .041, .061);
        k.block(item, metal, 0, height * .53, span * .47, .061, height * .44, .054);
      }
    } else if (kind === 'oven') {
      k.block(item, 0x4d4241, 0, height / 2, 0, width, height, span);
      for (const y of [.60, 1.16, 1.72]) {
        k.block(item, metal, 0, y, span * .51, width * .85, .44, .08);
        k.block(item, 0x32272b, -.11, y, span * .57, width * .63, .28, .04);
        k.block(item, 0xf9ae59, -.11, y - .032, span * .601, width * .45, .09, .018);
        k.block(item, 0x242634, -.11, y + .14, span * .62, width * .35, .045, .07);
      }
    } else if (kind === 'table' || kind === 'booth') {
      k.mesh(item, k.box, k.mat(wood), 0, kind === 'booth' ? .75 : height - .038, 0, width * .92, .076, span * .58);
      for (const side of [-1, 1]) {
        k.block(item, frame, side * width * .33, .31, 0, .087, .62, .087);
        if (kind === 'booth') {
          k.block(item, frame, 0, .56, side * span * .42, width, 1.12, .17);
          k.block(item, accent, 0, .42, side * span * .35, width, .15, .24);
        }
      }
      k.mesh(item, k.cylinder, k.mat(0xf5ebd6), width * .23, .79, -.09, .26, .029, .26);
      k.mesh(item, k.cylinder, k.mat(accent), -.15, .85, .13, .10, .14, .10);
    } else if (kind === 'coffee' || kind === 'till') {
      k.block(item, frame, 0, height * .37, 0, width, height * .75, span);
      k.block(item, wood, 0, height * .75, 0, width, .105, span + .04);
      k.block(item, kind === 'coffee' ? metal : 0x253035, -.57, height * .89, -.03, .69, height * .22, .46);
      k.block(item, 0x192f3e, -.57, height * .94, .219, .54, .12, .035);
      for (let j = 0; j < 5; j++) k.mesh(item, k.cylinder, k.mat(accent), .22 + j * .16, height * .81 + .09, .10, .079, .16, .079);
    } else {
      const shelves = kind === 'produce' ? 1 : height > 1.6 ? 4 : 2;
      k.block(item, frame, 0, .18, 0, width, .36, span);
      for (const side of [-1, 1]) k.block(item, frame, side * (width / 2 - .043), height / 2, 0, .086, height, span);
      for (let row = 0; row < shelves; row++) {
        const y = .38 + (height - .42) * row / shelves;
        k.block(item, wood, 0, y, 0, width - .15, .082, span);
        const cols = Math.max(3, Math.floor(width / .31));
        for (let j = 0; j < cols; j++) {
          const sx = (j - (cols - 1) / 2) * width * .84 / cols;
          const paint = kind === 'pastry' ? [0xfaa3be, 0xe3aa74, 0xa15b53][(j + row) % 3]! : goods[(row + j) % goods.length]!;
          k.orb(item, paint, sx, y + .125, span * .16, .108, .083, kind === 'bread' ? .24 : .095).rotation.y = j % 2 ? .27 : -.20;
          if (kind === 'pastry') k.orb(item, 0xffeee0, sx, y + .21, span * .16, .075, .035, .071);
        }
      }
      k.block(item, accent, 0, height - .022, 0, width, .044, span);
    }
  }
  if (shop.rearWall) {
    const wall = shop.rearWall, z = -shop.rearDepth;
    const sections = shopWallSections(wall);
    const inside = SHOP_WALL_THICKNESS / 2;
    for (const { offset, width, bottom, top } of sections) {
      const center = (bottom + top) / 2;
      const section = roomWallSection(k, root, offset, center, z);
      k.block(section, 0xc3b7aa, 0, 0, 0, width, top - bottom, SHOP_WALL_THICKNESS);
      if (bottom === 0) k.block(section, frame, 0, .09 - center, inside, width, .18, .04);
    }
    for (const { offset, width } of wall.doors) {
      const frameZ = z + inside;
      for (const side of [-1, 1]) {
        k.block(root, frame, offset + side * (width / 2 + .055), SHOP_DOOR_HEIGHT / 2, frameZ, .11, SHOP_DOOR_HEIGHT, .14);
      }
      k.block(root, frame, offset, SHOP_DOOR_HEIGHT + .064, frameZ, width + .22, .128, .14);
    }
  }
  for (const x of [-shop.width * .24, shop.width * .24]) {
    const depth = shop.depth ? 3.4 : 2.55;
    const point = shopPoint(shop, x, depth);
    const ceiling = cellAt(level, point.x, point.y)?.ceiling;
    if (!ceiling || !Number.isFinite(ceiling) || ceiling - root.position.y <= 3.17) continue;
    const fixture = k.group(root, x, 3.17, -depth);
    const wire = ceiling - root.position.y - fixture.position.y;
    k.block(fixture, frame, 0, wire / 2, 0, .071, wire, .071);
    k.mesh(fixture, k.cylinder, k.mat(frame), 0, 0, 0, .38, .23, .38);
    k.mesh(fixture, k.cylinder, lit, 0, -.125, 0, .30, .028, .30);
  }
}

function buildStore(res: Resources, k: Kit, root: T.Group, level: Level, shop: Shop, wood: T.Material, terrazzo: T.Material) {
  const drink = shop.kind === 'drinkit', span = shop.width;
  const trim = {
    drinkit: 0x21436f, bakery: 0xa26338, confectionery: 0xa8496c, books: 0x555e92, eurospar: 0xa22a30, dumplings: 0x202879,
  }[shop.kind];
  const sign = res.own(new T.MeshBasicMaterial({ map: drink ? res.own(drinkitMarquee()) : marquee(res, shop.kind) }));
  const white = res.own(new T.MeshBasicMaterial({ color: 0xe9f3f8 }));
  const face = res.own(new T.PlaneGeometry(1, 1));
  k.block(root, trim, 0, 2.86, 0, span, .66, .26);
  if (shop.frontHeight && shop.frontHeight > 3.19) {
    k.block(root, 0x87919b, 0, (shop.frontHeight + 3.19) / 2, 0, span, shop.frontHeight - 3.19, SHOP_WALL_THICKNESS);
  }
  k.mesh(root, face, sign, 0, 2.88, .139, drink ? 2.8 : shop.kind === 'dumplings' ? 4.5 : 3.3, .58, 1);
  if (shop.fitted) {
    const opening = drink ? 1.8 : 3.8;
    const glass = (span - opening) / 2;
    for (const side of [-1, 1]) {
      k.block(root, trim, side * (span / 2 - .09), 1.43, 0, .18, 2.88, .34);
      k.block(root, trim, side * (opening + glass) / 2, .052, 0, glass, .10, .32);
    }
    tradeFixtures(res, k, root, level, shop);
    return;
  }
  k.block(root, 0x223443, 0, .052, 0, span, .1, .31);
  for (const side of [-1, 1]) {
    k.block(root, 0x354451, side * (span / 2 - .10), 1.48, 0, .19, 2.96, .30);
    k.block(root, 0x566b77, side * (span / 2 - .78), 1.32, -.18, .072, 2.46, .075);
    k.block(root, 0x324553, side * (span / 2 - .39), 1.04, -.19, .70, .074, .076);
  }
  k.mesh(root, k.box, white, 0, 2.79, -1.37, Math.max(1, span - .9), .043, .17);
  if (shop.depth) {
    const table = k.group(root, -2.65, 0, 1 - shop.depth);
    k.mesh(table, k.box, wood, 0, .73, 0, 1.38, .10, .62);
    k.block(table, 0x495059, 0, .35, 0, .09, .72, .28);
    for (const x of [-.32, .32]) {
      k.mesh(table, k.cylinder, k.mat(0xf5ead9), x, .799, -.08, .21, .031, .21);
      k.mesh(table, k.cylinder, k.mat(0x995c43), x, .835, -.08, .14, .045, .14);
      k.mesh(table, k.cylinder, k.mat(trim), x * 1.5, .85, .12, .082, .15, .082);
    }
    k.block(root, trim, .45, 1.40, .55 - shop.depth, 6.9, .25, .035);
    k.mesh(root, k.box, white, .45, 3.07, 1.30 - shop.depth, 3.76, .05, .12);
  }
  if (drink) {
    k.mesh(root, k.box, wood, 0, .50, -2.36, 3.50, .93, .61);
    for (let i = -8; i <= 8; i++) k.block(root, 0xb89e7c, i * .20, .52, -2.047, .039, .80, .025);
    k.mesh(root, k.box, terrazzo, 0, .98, -2.35, 3.65, .10, .72);
    k.block(root, 0xb9c6ce, -.77, 1.20, -2.43, .82, .37, .36);
    k.block(root, 0x132b41, -.77, 1.19, -2.234, .64, .18, .037);
    for (let i = 0; i < 8; i++) {
      k.mesh(root, k.cylinder, k.mat(i % 2 ? 0x70c5f0 : 0xe7edf0), .26 + i * .14, 1.087, -2.35, .058, .14, .058);
    }
  } else if (shop.kind === 'dumplings') {
    buildDumplingRoom(res, k, root, face, wood);
  } else {
    const produce = shop.kind === 'bakery' ? [0xbf7945, 0xe8b46c, 0xedc388, 0xbd8762, 0xc07037]
      : shop.kind === 'books' ? [0x3877a9, 0x955148, 0xd2b65f, 0x637b94, 0xcbc9b1] : [0x8ca63c, 0xdc5d4c, 0xeebc3d, 0xa2b971, 0x469eb3];
    for (const x of [-2.42, 0, 2.42]) {
      k.block(root, 0x344752, x, 1.09, -2.70, 1.94, 2.10, .46);
      for (let row = 0; row < 4; row++) {
        const y = .46 + row * .46;
        k.block(root, 0xbfc8c5, x, y, -2.43, 1.95, .048, .16);
        for (let i = 0; i < 7; i++) {
          const color = produce[(row + i + Math.round(x) + produce.length) % produce.length]!;
          k.block(root, color, x - .76 + i * .24, y + .13, -2.415, .145, .22, .105);
        }
      }
    }
    k.mesh(root, k.box, wood, -1.42, .42, -1.18, 1.62, .78, .57);
    for (let i = 0; i < 16; i++) k.mesh(root, k.ball, k.mat(produce[i % 3]!), -2.10 + (i % 8) * .18, .88,
      -1.33 + Math.floor(i / 8) * .23, .105, .085, .105);
  }
}

function hangPaintings(res: Resources, k: Kit, parent: T.Object3D, level: Level) {
  const artworks = {
    'pink-rabbit': { src: pinkRabbit, ratio: .75, frame: 0x17171e },
    mao: { src: mao, ratio: .75, frame: 0xa6a7b1 },
    'blue-rabbit': { src: blueRabbit, ratio: .75, frame: 0x241d19 },
    gachet: { src: gachet, ratio: 6 / 7, frame: 0x6a513c },
  };
  const loader = new T.TextureLoader();
  const plane = res.own(new T.PlaneGeometry(1, 1));
  for (const painting of level.paintings) {
    const art = artworks[painting.art];
    const map = res.own(loader.load(art.src));
    map.colorSpace = T.SRGBColorSpace;
    const surface = res.own(new T.MeshLambertMaterial({ map }));
    const { height } = painting;
    const width = (height - .14) * art.ratio + .14;
    const root = k.group(parent, painting.x, painting.z, painting.y);
    root.rotation.y = Math.PI;
    if (level.wallHangings) root.userData.hanging = level.wallHangings.get(painting);
    k.block(root, art.frame, 0, 0, 0, width, height, .09);
    k.mesh(root, plane, surface, 0, 0, .052, width - .14, height - .14, 1);
  }
}

const winterCoats = [
  { fabric: 0xb14735, seam: 0x843328, length: .84, puffer: true },
  { fabric: 0x496a86, seam: 0x2d4d69, length: .96, puffer: true },
  { fabric: 0x9d754a, seam: 0x725031, length: 1.18, puffer: false },
  { fabric: 0x59644b, seam: 0x364032, length: 1.06, puffer: false },
  { fabric: 0x67546e, seam: 0x473b54, length: .77, puffer: true },
] as const;

function hangCoat(k: Kit, rack: T.Object3D, x: number, index: number, depth: number) {
  const { fabric, seam, length, puffer } = winterCoats[index % winterCoats.length]!;
  const hanger = k.group(rack, x, 2.26, depth);
  for (const side of [-1, 1]) k.block(hanger, 0xb78d63, side * .11, -.125, 0, .25, .038, .046).rotation.z = -side * .42;
  k.block(hanger, 0xc3ac8f, 0, .025, 0, .045, .18, .055);
  const hem = 2.05 - length;
  if (puffer) {
    for (let band = 0; band < 5; band++) {
      k.orb(rack, fabric, x, hem + length * (.1 + band * .185), depth + .045, .232 - band * .004, length * .126, .105);
    }
    k.orb(rack, seam, x, 2.078, depth + .018, .15, .16, .094);
    k.orb(rack, 0xcbac83, x, 2.092, depth + .093, .106, .12, .028);
  } else {
    k.block(rack, fabric, x, hem + length / 2, depth + .06, .46, length, .18);
    for (const side of [-1, 1]) k.block(rack, seam, x + side * .10, 1.93, depth + .166, .11, .26, .029).rotation.z = side * -.32;
  }
  for (const side of [-1, 1]) {
    const sleeve = k.orb(rack, fabric, x + side * .247, 1.70, depth + .039, .094, .39, .091);
    sleeve.rotation.z = side * .24;
    k.block(rack, seam, x + side * .321, 1.37, depth + .045, .142, .065, .135).rotation.z = side * .23;
  }
  k.block(rack, 0x262435, x, hem + length / 2, depth + .151, .023, length * .84, .019);
  k.block(rack, 0xe9cc9e, x + .008, hem + length * .69, depth + .165, .042, .076, .023);
}

function coatroom(res: Resources, k: Kit, parent: T.Object3D, level: Level, wood: T.Material) {
  const { start, coatroomWall } = level;
  const room = k.group(parent, start.x, floorAt(level, start.x, start.y), start.y);
  const lamp = res.own(new T.MeshBasicMaterial({ color: 0xffc882 }));
  const plaque = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture('ГАРДЕРОБ', 'ВЕРХНЯЯ ОДЕЖДА', false)) }));
  const plaqueFace = res.own(new T.PlaneGeometry(1, 1));
  for (const side of [-1, 1]) {
    const rack = k.group(room, side * 2.95, 0, -.75);
    rack.rotation.y = -side * Math.PI / 2;
    k.mesh(rack, k.box, wood, -.18, 1.43, -.244, 4.26, 2.72, .115);
    for (const height of [.09, .33, .58, 2.53]) k.mesh(rack, k.box, wood, -.18, height, -.04, 4.26, .091, .57);
    for (const x of [-2.27, -1.32, -.38, .56, 1.94]) k.mesh(rack, k.box, wood, x, .34, -.057, .061, .52, .55);
    k.mesh(rack, k.cylinder, k.mat(0xa58a67), -.22, 2.34, .10, .052, 4.05, .052).rotation.z = Math.PI / 2;
    for (const [index, x] of [-1.76, -.86, .05, .96, 1.67].entries()) {
      hangCoat(k, rack, x, index + (side > 0 ? 2 : 0), .055);
      const shoe = index % 2 ? 0x2a2a3d : 0x61462f;
      for (const offset of [-.10, .11]) {
        k.orb(rack, shoe, x + offset, .18, .086, .091, .085, .139);
        k.block(rack, 0x292537, x + offset, .12, .093, .144, .037, .263);
      }
    }
    k.mesh(rack, k.box, lamp, -.18, 2.468, .169, 4.0, .027, .049);

    if (coatroomWall || level.openCoatroom) continue;
    const wall = k.group(room, side * 2.59, 0, -4.43);
    k.mesh(wall, k.box, wood, 0, 1.49, .019, 1.63, 2.77, .05);
    k.mesh(wall, k.box, wood, 0, 2.51, .036, 1.62, .081, .14);
    hangCoat(k, wall, -.37, side > 0 ? 1 : 0, .105);
    hangCoat(k, wall, .38, side > 0 ? 3 : 2, .105);
    k.mesh(wall, k.box, lamp, 0, 2.457, .12, 1.46, .025, .04);
  }
  k.mesh(room, k.box, wood, 0, 3.17, -1.91, 1.27, .15, .46);
  k.mesh(room, k.box, lamp, 0, 3.083, -1.91, 1.09, .035, .31);
  if (!coatroomWall) {
    k.mesh(room, k.box, wood, 0, 2.87, -4.30, 2.67, .49, .20);
    k.mesh(room, plaqueFace, plaque, 0, 2.87, -4.193, 2.53, .42, 1);
    return;
  }

  const divider = k.group(parent, coatroomWall.x, coatroomWall.z, coatroomWall.y);
  divider.rotation.y = coatroomWall.facing;
  const [door] = coatroomWall.doors;
  for (const { offset, width, bottom, top } of shopWallSections(coatroomWall)) {
    const center = (bottom + top) / 2;
    const section = roomWallSection(k, divider, offset, center, 0);
    k.mesh(section, k.box, wood, 0, 0, 0, width, top - bottom, SHOP_WALL_THICKNESS);
    if (bottom === 0) k.block(section, 0x56493f, 0, .07 - center, 0, width, .14, SHOP_WALL_THICKNESS + .04);
  }
  const { offset, width } = door!;
  const frame = 0x8e6e52;
  for (const side of [-1, 1]) {
    const jamb = offset + side * (width / 2 + .068);
    k.block(divider, frame, jamb, SHOP_DOOR_HEIGHT / 2, 0, .136, SHOP_DOOR_HEIGHT, .28);
    k.mesh(divider, k.box, lamp, jamb, 1.55, .15, .031, 1.29, .025);
  }
  k.block(divider, frame, offset, SHOP_DOOR_HEIGHT + .075, 0, width + .272, .15, .28);
  k.mesh(divider, plaqueFace, plaque, offset, 2.75, SHOP_WALL_THICKNESS / 2 + .016, 2.22, .43, 1);
}

export function omegaArchitecture(res: Resources, k: Kit, parent: T.Object3D, level: Level, maps: OmegaMaterialMaps) {
  const walnut = res.own(new T.MeshLambertMaterial({ map: maps.walnut, color: 0xcdd4e0 }));
  const rim = res.own(new T.MeshLambertMaterial({ map: maps.limestone, color: 0xfbfae9 }));
  const bronze = res.own(new T.MeshLambertMaterial({ map: maps.champagne, color: 0x9aa8b2 }));
  const pane = res.own(new T.MeshBasicMaterial({ map: maps.glass }));
  if (level.fitted) coatroom(res, k, parent, level, walnut);
  if (!level.coatroomWall && !level.openCoatroom) {
    const entrance = level.start;
    const hallFloor = floorAt(level, entrance.x, entrance.y);
    const entry = k.group(parent, entrance.x, hallFloor, entrance.y - 4.67);
    const entryFace = res.own(new T.PlaneGeometry(1, 1));
    const entryPlaque = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture('ОМЕГА ПЛАЗА', 'БЛОК B  /  ЭТАЖ 02', false)) }));
    const warmLight = res.own(new T.MeshBasicMaterial({ color: 0xffdeb0 }));
    k.mesh(entry, k.box, walnut, 0, 3.04, 0, 3.17, .53, .34);
    k.mesh(entry, entryFace, entryPlaque, 0, 3.03, .177, 2.63, .48, 1);
    for (const side of [-1, 1]) {
      k.mesh(entry, k.box, bronze, side * 1.47, 1.41, 0, .15, 2.82, .34);
      k.mesh(entry, k.box, warmLight, side * 1.40, 1.49, .15, .039, 2.25, .049);
      if (!level.fitted) k.mesh(entry, k.box, rim, side * 1.02, .012, 2, .19, .021, 6);
    }
  }
  for (const shop of level.shops) {
    const root = k.group(parent, shop.x, floorAt(level, shop.x, shop.y), shop.y);
    root.rotation.y = shop.facing;
    buildStore(res, k, root, level, shop, walnut, rim);
    for (const wall of shop.sideWalls ?? []) {
      const partition = k.group(parent, wall.x, wall.z, wall.y);
      partition.name = 'shop-side-wall';
      partition.rotation.y = wall.facing;
      k.block(partition, 0xc3b7aa, 0, wall.height / 2, 0, wall.width, wall.height, SHOP_WALL_THICKNESS).userData.roomWall = true;
    }
  }

  for (const [walls, title, colors] of [
    [level.gardenWalls, 'ЗИМНИЙ САД', [0x52654d, 0x2a492e, 0x28864d, 0x398f56]],
    [level.aquarium?.walls, 'АКВАРИУМ', [0x41656f, 0x2d4d59, 0x247f9a, 0x4caeb7]],
    [level.serverWalls, '', [0x3c4966, 0x273953, 0x3c4966, 0x273953]],
  ] as const) {
    if (!walls) continue;
    const face = res.own(new T.PlaneGeometry(1, 1));
    const plaque = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture(title, '', true)) }));
    for (const wall of walls) {
      const root = k.group(parent, wall.x, wall.z, wall.y);
      root.rotation.y = wall.facing;
      for (const { offset, width, bottom, top } of shopWallSections(wall)) {
        const center = (top + bottom) / 2;
        const section = roomWallSection(k, root, offset, center, 0);
        k.block(section, colors[0], 0, 0, 0, width, top - bottom, SHOP_WALL_THICKNESS);
        if (bottom === 0) k.block(section, colors[1], 0, .10 - center, 0, width, .20, .22);
      }
      for (const { offset, width } of wall.doors) {
        for (const side of [-1, 1]) {
          k.block(root, colors[2], offset + side * (width / 2 + .08), SHOP_DOOR_HEIGHT / 2, 0, .16, SHOP_DOOR_HEIGHT, .34);
        }
        k.block(root, colors[3], offset, SHOP_DOOR_HEIGHT + .089, 0, width + .32, .178, .34);
        for (const side of [-1, 1]) k.mesh(root, face, plaque, offset, SHOP_DOOR_HEIGHT + .46, side * .11,
          Math.max(1.4, width + .16), .40, 1).rotation.y = side < 0 ? Math.PI : 0;
      }
    }
  }

  hangPaintings(res, k, parent, level);

  const parkingExit = level.portals.find((portal) => portal.exit);
  if (parkingExit) {
    const facade = k.group(parent, parkingExit.x, 0, parkingExit.y);
    const roof = parkingExit.floor + 4.4;
    for (const side of [-1, 1]) {
      k.mesh(facade, k.box, bronze, side * 3.01, roof / 2, -.30, 3.03, roof, .82);
      k.mesh(facade, k.box, rim, side * 3.01, .32, .17, 3.03, .64, .23);
      k.mesh(facade, k.box, bronze, side * 1.72, 1.72, 3.18, .43, 3.44, 6.82);
      k.mesh(facade, k.box, rim, side * 1.70, 3.46, 3.24, .49, .16, 6.94);
      for (const x of [1.71, 2.75, 3.79]) {
        k.mesh(facade, k.box, pane, side * x, roof - 1.17, .125, .80, 1.28, .09);
      }
    }
  }

  const hall = level.arenas.find((arena) => arena.theme === 'plush')!;
  const h = floorAt(level, hall.x, hall.y);
  const lit = res.own(new T.MeshBasicMaterial({ color: new T.Color(0xffd481) }));
  // The tall light and the bronze glass elevator split the atrium into a recognizable silhouette.
  const chandelier = k.group(parent, hall.x, h + hall.roof - 1.4, hall.y);
  chandelier.scale.setScalar(.75);
  k.mesh(chandelier, k.cylinder, bronze, 0, 1.1, 0, .055, 1.55, .055);
  for (const [radius, y, count] of [[.22, .62, 9], [.58, .12, 16], [1.02, -.42, 26], [1.4, -.92, 30], [.94, -1.3, 23], [.50, -1.63, 14]] as const) {
    for (let i = 0; i < count; i++) {
      const a = i / count * 2 * Math.PI;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      k.mesh(chandelier, k.cylinder, bronze, x, y + .17, z, .021, .37, .021);
      k.mesh(chandelier, k.ball, lit, x, y, z, .051, .18 + (i % 3) * .053, .051);
    }
  }
  for (const side of [-1, 1]) for (let offset = -12; offset <= 12; offset += 4) {
    const x = hall.x + offset;
    const z = Array.from({ length: 6 }, (_, i) => hall.y + side * (Math.floor(hall.depth / 2) - i))
      .find((row) => cellAt(level, x, row) && !cellAt(level, x, row + side));
    if (z === undefined) continue;
    const faceZ = z + side * .36;
    for (const deck of [3.4, 5.7]) {
      if (deck + .70 >= hall.roof) continue;
      k.mesh(parent, k.box, walnut, x, h + deck - .5, faceZ, 3.95, .55, .22);
      k.mesh(parent, k.box, rim, x, h + deck - .19, faceZ, 4, .10, .28);
      k.mesh(parent, k.box, pane, x, h + deck + .22, faceZ, 3.75, .72, .055);
      k.mesh(parent, k.box, bronze, x, h + deck + .62, faceZ, 4, .058, .12);
      for (const dx of [-1.82, 0, 1.82]) k.mesh(parent, k.box, bronze, x + dx, h + deck + .24, faceZ, .05, .74, .082);
    }
  }

  const liftZ = hall.y - Math.floor(hall.depth / 2) + 3.25;
  const liftX = hall.x + 12;
  if (cellAt(level, liftX, liftZ)) {
    const paneHeight = hall.roof - 2.78;
    for (const side of [-1, 1]) {
      k.mesh(parent, k.box, bronze, liftX + side * .71, h + 2.66 + paneHeight / 2, liftZ, .065, paneHeight, .12);
    }
    k.mesh(parent, k.box, pane, liftX, h + 2.66 + paneHeight / 2, liftZ, 1.40, paneHeight, .09);
    k.mesh(parent, k.box, walnut, liftX, h + 3.02, liftZ, 1.62, .47, .15);
  }
}

export function officeBlocks(res: Resources, k: Kit, parent: T.Object3D, level: Level, maps: OmegaMaterialMaps) {
  const concrete = res.own(new T.MeshBasicMaterial({ map: maps.champagne, color: 0x8b9ead }));
  const stone = res.own(new T.MeshBasicMaterial({ map: maps.granite, color: 0x859aaa }));
  const opaqueGlass = res.own(new T.MeshBasicMaterial({ map: maps.glass }));
  const dusk = res.own(new T.MeshBasicMaterial({ color: 0x8c9d8e }));
  for (const [index, building] of level.parkingBuildings.entries()) {
    const { x, y, width, depth, height } = building;
    const root = k.group(parent, x, 0, y);
    k.mesh(root, k.box, index % 2 ? concrete : stone, 0, height / 2, 0, width, height, depth);
    k.block(root, 0x364957, 0, 1.16, 0, width + .08, 2.35, depth + .08);
    k.block(root, 0x9eabb4, 0, height + .04, 0, width + .14, .16, depth + .14);
    for (let side = 0; side < 4; side++) {
      const angle = side * Math.PI / 2;
      const halfDepth = (side % 2 === 0 ? depth : width) / 2;
      const facadeWidth = side % 2 === 0 ? width : depth;
      const facade = k.group(root, Math.sin(angle) * (halfDepth + .04), 0, Math.cos(angle) * (halfDepth + .04));
      facade.rotation.y = angle;
      const columns = Math.max(1, Math.floor(facadeWidth / 1.8));
      const spacing = facadeWidth / columns;
      for (let storey = 0, h = 3.8; h < height - 1; storey++, h += 2.70) {
        k.mesh(facade, k.box, concrete, 0, h - .89, .004, facadeWidth, .29, .15);
        for (let col = 0; col < columns; col++) {
          const x = (col + .5) * spacing - facadeWidth / 2;
          k.block(facade, 0x243a4c, x, h, .022, spacing - .13, 1.75, .11);
          const lit = (col * 13 + side * 5 + storey * 7 + index) % 17 === 0;
          k.mesh(facade, k.box, lit ? dusk : opaqueGlass, x, h, .087, spacing - .25, 1.53, .035);
          k.block(facade, 0x526673, x, h, .11, .041, 1.57, .022);
        }
      }
    }
  }
}

export function amberFountain(k: Kit, root: T.Object3D, res: Resources) {
  const amber = res.own(new T.MeshBasicMaterial({ color: 0xf8ba56 }));
  k.block(root, 0x5f5956, 0, .11, 0, 3.74, .20, 1.94);
  k.mesh(root, k.box, amber, 0, .34, 0, 3.62, .31, 1.82);
  k.block(root, 0x97a29f, 0, .52, 0, 3.73, .11, 1.92);
  k.block(root, 0x247c9f, 0, .584, 0, 3.43, .023, 1.64);
  for (let i = -1; i <= 1; i++) {
    const x = i * .96;
    k.mesh(root, k.cone, k.mat(0x7dc8ea), x, .84, 0, .084, .61, .084);
    k.mesh(root, k.ball, k.mat(0xcbf3fb), x + .08, 1.08, -.045, .062, .095, .06);
  }
}

export function rhinoStatue(k: Kit, root: T.Object3D) {
  const body = 0x323033, shade = 0x232529, horn = 0x5c5448;
  k.block(root, 0xc2a77d, 0, .19, 0, 1.38, .38, 3.25);
  k.orb(root, body, 0, 1.31, -.13, .55, .56, .99);
  k.orb(root, body, 0, 1.24, .61, .49, .48, .60);
  k.orb(root, shade, 0, .99, 1.04, .36, .30, .52).rotation.x = -.34;
  for (const side of [-1, 1]) for (const z of [-.64, .56]) {
    k.mesh(root, k.cylinder, k.mat(shade), side * .32, .69, z, .143, .71, .18);
    k.orb(root, body, side * .32, .41, z + .07, .19, .13, .24);
  }
  for (const side of [-1, 1]) {
    k.mesh(root, k.cone, k.mat(shade), side * .23, 1.60, .77, .19, .32, .16).rotation.z = side * -.28;
  }
  k.mesh(root, k.cone, k.mat(horn), 0, 1.43, 1.35, .20, .59, .21).rotation.x = .22;
  k.mesh(root, k.cone, k.mat(horn), 0, 1.48, 1.03, .15, .34, .16).rotation.x = .13;
  const random = rng(5761);
  for (let i = 0; i < 43; i++) {
    const t = random() * Math.PI * 2, z = random() * 1.53 - .83;
    const cross = Math.sqrt(1 - z * z);
    k.mesh(root, k.ball, k.mat(i % 5 ? 0x504b44 : 0x837460),
      Math.cos(t) * .55 * cross, 1.31 + Math.sin(t) * .56 * cross, z - .13, .026, .026, .025);
  }
}

export function goldSculpture(k: Kit, root: T.Object3D) {
  k.block(root, 0x523c2d, 0, .19, 0, 1.05, .38, 1.12);
  k.orb(root, 0xb88b36, 0, .71, 0, .47, .31, .37);
  k.orb(root, 0xcb9d45, 0, 1.18, 0, .36, .47, .32);
  k.orb(root, 0xe0b55b, 0, 1.09, .29, .076, .12, .08);
  k.block(root, 0x775114, 0, 1.00, .306, .22, .031, .025);
  for (const side of [-1, 1]) {
    k.orb(root, 0xb88b36, side * .335, 1.16, .03, .073, .22, .096);
    k.block(root, 0x79581c, side * .14, 1.23, .27, .126, .027, .018);
  }
  k.mesh(root, k.cone, k.mat(0xb99347), 0, 1.61, -.02, .34, .35, .28);
}

export function plazaPalm(k: Kit, root: T.Object3D) {
  k.mesh(root, k.cylinder, k.mat(0xa7aeb0), 0, .26, 0, .35, .51, .35);
  k.mesh(root, k.cylinder, k.mat(0x3d3933), 0, .52, 0, .336, .028, .336);
  for (const side of [-1, 1]) {
    const branch = k.group(root, side * .085, .49, .018);
    branch.rotation.z = side * .14;
    k.mesh(branch, k.cylinder, k.mat(0x857d5a), 0, .413, 0, .043, .82, .042);
    for (let i = 0; i < 6; i++) {
      const frond = k.group(branch, 0, .81, 0);
      frond.rotation.y = i * Math.PI / 3 + side * .28;
      k.block(frond, 0x739466, 0, .04, .31, .019, .020, .61).rotation.x = .16;
      for (let j = 1; j <= 5; j++) for (const direction of [-1, 1]) {
        const z = j * .095;
        const length = .18 * Math.sin((j + .7) / 6 * Math.PI);
        const leaf = k.mesh(frond, k.ball, k.mat((i + j) % 3 ? 0x56784b : 0x7d9b55),
          direction * length * .49, .075 - z * .16, z, length, .008, .033);
        leaf.rotation.y = direction * -.58;
      }
    }
  }
}

export function parkedCar(k: Kit, root: T.Object3D, paint: number) {
  k.block(root, paint, 0, .55, 0, 1.72, .59, 3.57);
  k.block(root, 0x263849, 0, 1.00, -.22, 1.48, .52, 1.87);
  k.block(root, paint, 0, 1.25, -.23, 1.49, .14, 1.66);
  k.block(root, 0xb9d1de, 0, 1.34, -.24, 1.39, .06, 1.5);
  for (const side of [-1, 1]) {
    for (const z of [-1.1, 1.13]) {
      k.mesh(root, k.cylinder, k.mat(0x171a20), side * .80, .31, z, .37, .24, .37).rotation.z = Math.PI / 2;
      k.mesh(root, k.cylinder, k.mat(0x8c959a), side * .93, .31, z, .19, .018, .19).rotation.z = Math.PI / 2;
    }
    k.block(root, 0xeeeacb, side * .62, .65, 1.788, .36, .15, .042);
    k.block(root, 0xd06149, side * .62, .65, -1.788, .27, .18, .042);
  }
}
