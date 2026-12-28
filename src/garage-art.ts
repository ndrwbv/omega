import * as T from 'three';
import { signTexture, texture } from './art';
import { GARAGE_BAGS, GARAGE_CREDITS, GARAGE_DESKS, GARAGE_FIXTURES, GARAGE_HEIGHT, GARAGE_CAST, GARAGE_SCALE, garageCycle, garagePose, nearGarage, type Garage } from './garage-plan';
import { visitorHurt, visitorSquash, type Enemy } from './simulation';
import { TOY_VISITOR_BODY } from './shop-fixtures';
import { makeToyBody, type Kit, type Resources } from './models';

const COLORS = [0xff6fd0, 0xd7ff3a, 0x4fd8ff, 0xff8a1a, 0xffffff] as const;

export function addGarage(res: Resources, k: Kit, scene: T.Scene, room: Garage) {
  const root = k.group(scene, room.x, room.z, room.y);
  root.scale.x = room.direction;
  const face = res.own(new T.PlaneGeometry(1, 1));
  const neon = (color: number) => res.own(new T.MeshBasicMaterial({ color }));
  const pink = neon(COLORS[0]), lime = neon(COLORS[1]), blue = neon(COLORS[2]);
  function sign(title: string, sub: string, x: number, y: number, width: number, height: number, colors = false) {
    const material = res.own(new T.MeshBasicMaterial({ map: res.own(signTexture(title, sub, colors)) }));
    const panel = k.mesh(root, face, material, x, y, -3.88, width * room.direction, height, 1);
    panel.userData.label = { title, sub, width, height, color: colors ? '#d7ff3a' : '#f2f7fc' };
  }
  const rug = k.block(root, 0x24212c, .1, .013, 1.5, 7, .026, 3.4);
  for (const side of [-1, 1]) {
    k.mesh(root, k.box, lime, .1 + side * rug.scale.x / 2, .031, 1.5, .033, .018, 3.4);
    k.mesh(root, k.box, lime, .1, .031, 1.5 + side * rug.scale.z / 2, 7, .018, .033);
  }
  for (const [z, width] of [[-2.5, 3], [3, 2]] as const) {
    k.block(root, 0x8e879e, -5, 1.8, z, .18, 3.6, width).userData.roomWall = true;
  }
  k.block(root, 0x8e879e, -5, 2.93, .5, .18, 1.34, 3).userData.roomWall = true;
  for (const z of [-1, 2]) k.mesh(root, k.box, pink, -4.89, 1.16, z, .05, 2.32, .055);
  k.mesh(root, k.box, pink, -4.89, 2.32, .5, .052, .055, 3.05);
  for (let i = 0; i < 8; i++) {
    const stripe = k.block(root, i % 2 ? 0x25212b : 0xe9bc35, -4.42, .029, -.84 + i * .38, .62, .022, .15);
    stripe.rotation.y = .55;
  }
  for (const [row, bits] of ['..#..#.#..', '.#...#..#.', '#...#....#', '.#..#...#.', '..#.#..#..'].entries()) {
    [...bits].forEach((pixel, col) => {
      if (pixel === '#') k.mesh(root, k.box, lime, -4.88, 2.75 - row * .13, -3.55 + col * .13, .04, .11, .11);
    });
  }
  k.block(root, 0x211c2c, -1, 2.70, -3.96, 4.60, 1.30, .08);
  for (const side of [-1, 1]) {
    k.mesh(root, k.box, pink, -1, 2.70 + side * .59, -3.885, 4.5, .032, .036);
    k.mesh(root, k.box, pink, -1 + side * 2.24, 2.70, -3.885, .032, 1.18, .036);
  }
  sign('VIBE CODING', 'GARAGE', -1, 2.70, 4.32, 1.09, true);
  const creditsMap = res.own(texture(768, 384, (ctx) => {
    ctx.fillStyle = '#171729';
    ctx.fillRect(0, 0, 768, 384);
    ctx.fillStyle = '#d7ff3a';
    ctx.fillRect(0, 0, 10, 384);
    ctx.textBaseline = 'middle';
    ctx.font = '800 56px sans-serif';
    ctx.fillText('MADE BY', 42, 56);
    ctx.fillStyle = '#bfc6d7';
    ctx.font = '700 24px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('DODO ENGINEERING', 726, 62);
    ctx.fillRect(42, 104, 684, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff8df';
    ctx.font = '700 45px sans-serif';
    GARAGE_CREDITS.forEach((name, i) => ctx.fillText(name, 42, 137 + i * 52));
  }));
  k.block(root, 0x201c2b, .35, 2.14, 3.965, 4.30, 2.19, .07);
  const credits = k.mesh(root, face, res.own(new T.MeshBasicMaterial({ map: creditsMap })), .35, 2.14, 3.925,
    4.16 * room.direction, 2.08, 1);
  credits.name = 'garage-credits';
  credits.rotation.y = Math.PI;
  const rack = GARAGE_FIXTURES.rack, shelf = GARAGE_FIXTURES.shelf, tools = GARAGE_FIXTURES.tools;
  k.block(root, 0x2d2937, rack.x, rack.height / 2, -rack.y, rack.width, rack.height, rack.depth);
  for (let row = 0; row < 7; row++) {
    const h = .24 + row * .26;
    k.block(root, 0x625e70, rack.x, h, -rack.y + .335, .64, .145, .025);
    for (let i = 0; i < 3; i++) k.mesh(root, k.box, (i + row) % 4 ? lime : pink, rack.x - .23 + i * .105, h, -rack.y + .35, .038, .034, .020);
  }
  for (const h of [.05, .75, 1.45]) {
    k.block(root, 0xb38b62, shelf.x, h, -shelf.y, shelf.width, .06, shelf.depth);
    for (const [i, color] of [0xc75258, 0xedb460, 0x7d94b6].entries()) {
      k.block(root, color, shelf.x - .62 + i * .58, h + .20, -shelf.y, .38, .34, .35);
    }
  }
  for (const side of [-1, 1]) k.block(root, 0x8c644b, shelf.x + side * .92, .95, -shelf.y, .06, 1.90, .45);
  k.block(root, 0x963c49, tools.x, tools.height / 2, -tools.y, tools.width, tools.height, tools.depth);
  for (let i = 0; i < 4; i++) {
    k.block(root, 0x572e42, tools.x, .19 + i * .20, -tools.y + .29, 1.16, .155, .023);
    k.block(root, 0xa2abb5, tools.x, .196 + i * .20, -tools.y + .31, .49, .03, .025);
  }
  GARAGE_DESKS.forEach((x, i) => {
    const accent = [pink, lime, blue][i]!;
    k.block(root, 0xbc8e64, x - .10, 1.07, -2.3, .80, .07, 1.4);
    for (const y of [-1.72, -2.88]) k.block(root, 0x777e8d, x - .14, .52, y, .115, 1.04, .115);
    k.mesh(root, k.box, accent, x + .302, 1.045, -2.3, .015, .034, 1.29);
    k.block(root, 0x272234, x - .415, 1.53, -2.3, .075, .60, 1);
    k.mesh(root, k.box, accent, x - .368, 1.53, -2.3, .019, .56, .96);
    k.block(root, 0x1b2a3c, x - .353, 1.53, -2.3, .017, .51, .90);
    for (let row = 0; row < 5; row++) {
      const length = [.51, .70, .46, .63, .30][row]!;
      k.mesh(root, k.box, accent, x - .341, 1.71 - row * .076, -2.68 + length / 2, .01, .018, length);
    }
    k.block(root, 0x282837, x + .018, 1.116, -2.3, .24, .04, .58);
    k.block(root, 0x343448, x - .08, 1.116, -2.835, .35, .034, .23);
    k.mesh(root, k.cylinder, k.mat(0xf5ebd9), x + .021, 1.165, -1.8, .048, .11, .048);
    k.mesh(root, k.cylinder, k.mat(0x45495b), x + .78, .35, -2.3, .059, .70, .059);
    k.mesh(root, k.cylinder, accent, x + .78, .66, -2.3, .207, .063, .207);
    k.mesh(root, k.cylinder, k.mat(0x6a6779), x + .78, .704, -2.3, .218, .052, .218);
  });
  for (const { x, y, color } of GARAGE_BAGS) k.orb(root, color, x, .30, -y, .45, .32, .45);
  for (const y of [1.25, 1.75]) {
    k.block(root, 0xecd36c, -4.59, .036, -y, .35, .062, .36);
    k.mesh(root, k.cone, k.mat(0xf28145), -4.59, .31, -y, .18, .57, .18);
  }
  for (let i = 0; i < 4; i++) {
    k.mesh(root, k.cone, k.mat(i % 2 ? 0x487859 : 0x335a45), -4.22, .58 + i * .42, 3.40, .65 - i * .11, .83 - i * .075, .54 - i * .08);
    for (const side of [-1, 1]) k.orb(root, COLORS[i]!, -4.22 + side * (.4 - i * .077), .46 + i * .43, 3.13, .074, .074, .074);
  }
  const overhead = k.group(root);
  overhead.name = 'garage-ceiling';
  k.block(overhead, 0xaaa3b2, 0, GARAGE_HEIGHT + .075, 0, 10, .15, 8);
  for (const x of [-3.35, 0, 3.35]) {
    k.block(overhead, 0x807b8a, x, GARAGE_HEIGHT - .025, 0, .22, .05, 8);
    k.block(overhead, 0x51515e, x, GARAGE_HEIGHT - .065, 0, 1.72, .12, .26);
    k.mesh(overhead, k.box, neon(0xe4ddca), x, GARAGE_HEIGHT - .127, 0, 1.65, .035, .21);
  }

  const actors = GARAGE_CAST.map(({ sitting, x, beats }, i) => {
    const actor = k.group(root);
    const shell = [0xcf70a9, 0x8dab62, 0x628db5, 0xc98b57, 0x9b7ac6][i]!;
    const body = makeToyBody(k, actor, shell, COLORS[i]!, true);
    const hands = sitting ? [-1, 1].map((side) => k.orb(root, shell, x - .65, 1.13, -2.3 + side * .16, .072, .056, .087)) : [];
    actor.scale.setScalar(GARAGE_SCALE);
    const phrases = new Map<string, T.SpriteMaterial>();
    for (const { text } of beats) if (text) {
      phrases.set(text, res.own(new T.SpriteMaterial({ map: res.own(signTexture(GARAGE_CREDITS[i]!, text, true)), depthWrite: false })));
    }
    const bubble = new T.Sprite(phrases.values().next().value!);
    bubble.scale.set(2.42, .57, 1);
    scene.add(bubble);
    return { actor, body, hands, bubble, phrases };
  });
  let enteredAt: number | undefined;
  return (time: number, player: { x: number; y: number }, reducedMotion: boolean,
    state?: { elapsed: number; garageEnteredAt?: number; guests: readonly (Enemy | undefined)[] }) => {
    const close = nearGarage(room, player);
    if (close) enteredAt ??= time;
    const cycle = state ? garageCycle(state.elapsed, state.garageEnteredAt) : reducedMotion ? 1.4 : garageCycle(time, enteredAt);
    for (const [i, { actor, body, hands, bubble, phrases }] of actors.entries()) {
      const guest = state?.guests[i];
      const { x, y, height, moving, facing, wave, text } = garagePose(i, cycle);
      const hurt = guest ? visitorHurt(guest) : 0;
      const attacking = Boolean(guest?.awake);
      const lunge = attacking ? (guest?.strike ?? 0) / .25 : 0;
      actor.visible = !state || Boolean(guest && guest.hp > 0);
      hands.forEach((hand) => { hand.visible = actor.visible && !attacking; });
      bubble.visible = actor.visible && close && Boolean(text) && !hurt && !attacking;
      if (!actor.visible) continue;
      actor.position.set(guest ? (guest.x - room.x + Math.cos(guest.facing) * lunge * .34) * room.direction : x,
        guest ? guest.z + TOY_VISITOR_BODY.height - room.z : height,
        guest ? guest.y - room.y + Math.sin(guest.facing) * lunge * .34 : -y);
      actor.scale.setScalar(GARAGE_SCALE * (guest ? visitorSquash(guest) : 1));
      actor.rotation.y = guest && attacking ? Math.atan2(Math.cos(guest.facing) * room.direction, Math.sin(guest.facing)) : facing;
      actor.rotation.z = reducedMotion ? 0 : attacking ? Math.sin(guest!.gait) * .12 : hurt * .20 * Math.sin(cycle * 42);
      body.eye.position.x = attacking ? 0 : Math.sin(wave * .63) * .060;
      body.eye.scale.y = attacking ? .67 : (cycle + i * .77) % 3.4 < .13 ? .16 : 1;
      body.white.scale.y = .172 * body.eye.scale.y;
      body.mouth.scale.y = attacking ? 1.1 + lunge : hurt ? 1.18 : text ? .8 + Math.sin(cycle * 19) * .37 : .58;
      body.jaw!.position.y = -.179 - body.mouth.scale.y * .082;
      hands.forEach((hand, j) => { hand.position.y = 1.14 + Math.max(0, Math.sin(cycle * 11 + j * 2.5)) * .065; });
      if (text && bubble.visible) {
        bubble.material = phrases.get(text)!;
        bubble.position.set(room.x + x * room.direction, room.z + height + (moving ? .90 : .87), room.y - y);
        bubble.userData.label = { title: GARAGE_CREDITS[i], sub: text, width: 2.42, height: .57, color: '#f6f7ed' };
      }
    }
  };
}
