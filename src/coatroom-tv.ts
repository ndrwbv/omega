import { drawSnowmanHead } from './snowman-portrait';
import { MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, CanvasTexture, type Group, type Mesh, type Object3D, type Scene } from 'three';
import type { Level } from './level';
import type { Kit, Resources } from './models';
import { COATROOM_TV_HEIGHT as SCREEN_HEIGHT, COATROOM_TV_WIDTH as SCREEN_WIDTH, coatroomTelevision } from './television-layout';
import { fallenHanging, type WallHanging } from './wall-hangings';

export function animateFallingTelevision(k: Kit, scene: Scene, level: Level, cabinet: Group, display: Mesh,
  television?: WallHanging, powerLight?: Object3D) {
  if (!television) return;
  const dark = k.mat(0x151b21);
  return (elapsed: number) => {
    const pose = fallenHanging(level, television, elapsed);
    if (!pose) return;
    if (cabinet.parent !== scene) scene.attach(cabinet);
    display.material = dark;
    if (powerLight) powerLight.visible = false;
    cabinet.position.set(pose.x, pose.z, pose.y);
    cabinet.rotation.set(pose.tilt, television.facing, pose.roll, 'YXZ');
  };
}

export function addCoatroomTelevision(res: Resources, k: Kit, scene: Scene, level: Level, screen: MeshBasicMaterial) {
  const tv = coatroomTelevision(level);
  if (!tv) return;
  const arm = Math.abs(tv.wallX - tv.x);
  const mount = k.group(scene, tv.wallX, tv.z, tv.y);
  k.block(mount, 0x232933, 0, 0, 0, .08, .45, .55);
  k.block(mount, 0x303743, (tv.x - tv.wallX) / 2, 0, 0, arm, .11, .13);
  const cabinet = k.group(scene, tv.x, tv.z, tv.y);
  cabinet.rotation.y = tv.facing;
  cabinet.attach(mount);
  k.block(cabinet, 0x252a33, 0, -.021, 0, SCREEN_WIDTH + .14, SCREEN_HEIGHT + .15, .12);
  k.block(cabinet, 0x11161b, 0, 0, .047, SCREEN_WIDTH + .052, SCREEN_HEIGHT + .052, .032);
  const lamp = k.block(cabinet, 0x80e0a7, SCREEN_WIDTH / 2 - .05, -SCREEN_HEIGHT / 2 - .042, .061, .041, .016, .01);
  const display = k.mesh(cabinet, res.own(new PlaneGeometry(SCREEN_WIDTH, SCREEN_HEIGHT)), screen, 0, 0, .067);
  return { ...tv, update: animateFallingTelevision(k, scene, level, cabinet, display, level.coatroomScreen, lamp) };
}

export function makeTelevisionFeed(channel: 'night' | 'sunset') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const screen = new MeshBasicMaterial({ map: texture, toneMapped: false });
  const night = channel === 'night';
  const sky = ctx.createLinearGradient(0, 0, 0, 144);
  sky.addColorStop(0, night ? '#10183b' : '#943a63');
  sky.addColorStop(1, night ? '#5799c2' : '#ffc381');
  let lastFrame = -1;

  function draw(frame: number) {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = night ? '#fffdd5' : '#ffebae';
    ctx.fillRect(177, 19, 32, 32);
    ctx.fillStyle = '#224367';
    for (let i = 0; i < 16; i++) {
      const height = 11 + (i * 19) % 46;
      ctx.fillRect(i * 16, 105 - height, 15, height);
    }
    ctx.fillStyle = '#e3f6ff';
    ctx.fillRect(0, 105, 256, 39);
    const x = Math.round(128 + 83 * Math.sin(frame / 16));
    ctx.fillStyle = '#bcd9ed';
    ctx.fillRect(x - 24, 98, 48, 25);
    ctx.fillStyle = '#faffff';
    ctx.fillRect(x - 18, 90, 36, 36);
    drawSnowmanHead(ctx, x, 94, 64, night ? 0 : 1);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 80; i++) {
      ctx.fillRect((i * 59 + frame) % 256, (i * 37 + frame * (i % 3 + 1)) % 144, 2, 2);
    }
    texture.needsUpdate = true;
  }

  draw(0);
  return {
    screen,
    update(visible: boolean, time: number) {
      const frame = Math.floor(time * 12);
      if (!visible || frame === lastFrame) return;
      lastFrame = frame;
      draw(frame);
    },
    dispose() {
      texture.dispose();
      screen.dispose();
    },
  };
}
