import { fallenHanging } from './wall-hangings';
import * as T from 'three';
import { FEAST_ART, loadFeastOutfits, loadFeastScene } from './feast-art';
import { drawSnowmanHead } from './snowman-portrait';
import mandarins from './assets/feast/dish-mandarins.webp';
import olivier from './assets/feast/dish-olivier.webp';
import { cellAt, rng, type Level } from './level';
import type { Kit, Resources } from './models';

type Guest = { name: string; variant: number };
type TablePhoto = { guests: Guest[]; caption: string; group: boolean };

const PHOTO_WIDTH = 1536;
const PHOTO_HEIGHT = 879;
const OUTFITS_PER_SHEET = 8;
const SWEATERS = [0, 2, 6, 7, 8, 11, 13, 15];
const SEATS_PER_TABLE = 5;

const guests = [
  'Снежок', 'Иней', 'Пломбир', 'Мороз', 'Вьюга', 'Снежинка', 'Метель', 'Буран',
  'Льдинка', 'Сугроб', 'Север', 'Шторм', 'Хрусталь', 'Сосулька', 'Мандарин', 'Какао',
  'Шарик', 'Айсберг', 'Хлопья', 'Снегирь', 'Пурга', 'Полюс',
].map((name, variant) => ({ name, variant }));

async function readImage(source: string) {
  const img = new Image();
  img.src = source;
  await img.decode();
  return img;
}

function photoCrop(theme: (typeof FEAST_ART.themes)[number], guests: number) {
  const atTable = Math.min(SEATS_PER_TABLE, guests);
  const firstSeat = Math.floor((SEATS_PER_TABLE - atTable) / 2);
  const seats = theme.x.slice(firstSeat, firstSeat + atTable).map((position) => PHOTO_WIDTH * position / 100);
  const margin = guests === 1 ? 173 : 136;
  const left = seats[0]! - margin;
  const width = seats.at(-1)! - left + margin;
  const tableY = PHOTO_HEIGHT * theme.edge / 100;
  const height = guests === 1 ? 356 : 407;
  return { left, width, top: tableY - 254, height, tableY, seats };
}

function drawGuest(ctx: CanvasRenderingContext2D, guest: Guest,
  outfits: HTMLImageElement[], outfit: number, x: number, y: number, size: number) {
  const sheet = Math.floor(outfit / OUTFITS_PER_SHEET), slot = outfit % OUTFITS_PER_SHEET;
  const sprites = outfits[sheet]!;
  const width = sprites.naturalWidth / 4, height = sprites.naturalHeight / 2;
  const top = y - size * .96;
  ctx.drawImage(sprites, (slot % 4) * width, Math.floor(slot / 4) * height, width, height, x - size / 2, top, size, size);

  const neck = top + size * (FEAST_ART.outfitNecks[sheet]![slot]! + .037);
  drawSnowmanHead(ctx, x, neck, size * .5, guest.variant);
}

function drawTablePhoto(ctx: CanvasRenderingContext2D, photo: TablePhoto, crop: ReturnType<typeof photoCrop>, choices: number[],
  background: HTMLImageElement, outfits: HTMLImageElement[], dishes: HTMLImageElement[]) {
  const { width, height } = ctx.canvas;
  const captionHeight = photo.group ? 58 : 66;
  const rows = Math.ceil(photo.guests.length / SEATS_PER_TABLE);
  const rowHeight = (height - captionHeight) / rows;
  for (let row = 0; row < rows; row++) {
    const start = row * SEATS_PER_TABLE;
    const guests = photo.guests.slice(start, start + SEATS_PER_TABLE);
    const seats = crop.seats.slice(Math.floor((crop.seats.length - guests.length) / 2)).slice(0, guests.length);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, row * rowHeight, width, rowHeight);
    ctx.clip();
    ctx.translate(0, row * rowHeight);
    ctx.scale(width / crop.width, rowHeight / crop.height);
    ctx.translate(-crop.left, -crop.top);
    ctx.drawImage(background, 0, 0);
    for (const [i, guest] of guests.entries()) {
      const x = seats[i]!;
      drawGuest(ctx, guest, outfits, choices[start + i]!, x, crop.tableY, PHOTO_WIDTH * FEAST_ART.seatScale);
      if (photo.group) {
        ctx.fillStyle = '#352018';
        ctx.fillRect(x - 100, crop.tableY + 95, 200, 39);
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff0d6';
        ctx.fillText(guest.name, x, crop.tableY + 124, 184);
      }
    }
    const dishWidth = photo.group ? 137 : 114;
    for (const [i, dish] of dishes.entries()) {
      const x = crop.left + crop.width * (i === 0 ? .31 : .70);
      const size = dishWidth * dish.naturalHeight / dish.naturalWidth;
      ctx.drawImage(dish, x - dishWidth / 2, crop.tableY + 76 - size, dishWidth, size);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#eddec2';
  ctx.fillRect(0, height - captionHeight, width, captionHeight);
  ctx.fillStyle = '#3a241c';
  ctx.font = `bold ${photo.group ? 30 : 33}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(photo.caption, width / 2, height - captionHeight / 2, width - 36);
}

export function feastTablePhotos(frames: number, seed: number): TablePhoto[] {
  const random = rng(seed);
  const portraits = [...guests];
  const takeGuest = () => portraits.splice(Math.floor(random() * portraits.length), 1)[0];
  const photos: TablePhoto[] = [];
  if (frames > 0) {
    photos.push({
      guests: Array.from({ length: SEATS_PER_TABLE }, () => takeGuest()!),
      caption: 'Снеговики за столом', group: true,
    });
  }
  while (photos.length < frames && portraits.length) {
    const guest = takeGuest()!;
    photos.push({ guests: [guest], caption: `${guest.name} на застолье`, group: false });
  }
  return photos;
}

export function hangFeastPaintings(res: Resources, k: Kit, parent: T.Object3D, level: Level, seed: number) {
  const spots = level.feastPaintings;
  if (!spots?.length) return;
  const photos = feastTablePhotos(spots.length, seed);
  const random = rng(seed ^ 0x41696b);
  const plane = res.own(new T.PlaneGeometry(1, 1));
  const scenes = new Map<number, Promise<HTMLImageElement>>();
  const outfits = loadFeastOutfits().then((urls) => Promise.all(urls.map(readImage)));
  const dishes = Promise.all([mandarins, olivier].map(readImage));

  const art = (index: number) => {
    let image = scenes.get(index);
    if (!image) {
      image = loadFeastScene(index)!.then(readImage);
      scenes.set(index, image);
    }
    return image;
  };

  const falling: ((elapsed: number) => void)[] = [];
  for (const [index, photo] of photos.entries()) {
    const { x, y, z, facing } = spots[index]!;
    const scene = Math.floor(random() * FEAST_ART.themes.length);
    const crop = photoCrop(FEAST_ART.themes[scene]!, photo.guests.length);
    const canvas = document.createElement('canvas');
    canvas.width = photo.group ? 840 : 480;
    canvas.height = Math.round(canvas.width * crop.height / crop.width * Math.ceil(photo.guests.length / SEATS_PER_TABLE))
      + (photo.group ? 58 : 66);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const map = res.own(new T.CanvasTexture(canvas));
    let active = true;
    map.addEventListener('dispose', () => { active = false; });
    map.colorSpace = T.SRGBColorSpace;
    const surface = res.own(new T.MeshBasicMaterial({ map }));
    const root = k.group(parent, x, z, y);
    root.rotation.y = facing;
    root.visible = false;
    const wideWall = photo.group && [-1.17, 1.17].every((offset) => {
      const wallX = x + Math.cos(facing) * offset, wallY = y - Math.sin(facing) * offset;
      return cellAt(level, wallX, wallY) && !cellAt(level, wallX - Math.sin(facing) * .15, wallY - Math.cos(facing) * .15);
    });
    const ratio = canvas.width / canvas.height;
    const hanging = level.wallHangings?.get(spots[index]!);
    const width = hanging ? hanging.width - .12 : Math.min(wideWall ? 2.26 : 1.20, ratio * 1.30);
    const height = hanging ? hanging.height - .12 : width / ratio;
    if (hanging) falling.push((elapsed) => {
      const pose = fallenHanging(level, hanging, elapsed);
      if (!pose) return;
      root.position.set(pose.x, pose.z, pose.y);
      root.rotation.set(pose.tilt, facing, pose.roll, 'YXZ');
    });
    k.block(root, 0x593a29, 0, 0, 0, width + .12, height + .12, .08);
    k.block(root, 0xc3ac91, 0, 0, .031, width + .04, height + .04, .031);
    k.mesh(root, plane, surface, 0, 0, .055, width, height, 1);

    const startOutfit = Math.floor(random() * SWEATERS.length);
    const choices = photo.guests.map((_, i) => SWEATERS[(startOutfit + i) % SWEATERS.length]!);
    void Promise.all([art(scene), outfits, dishes]).then(([background, sprites, dishes]) => {
      if (!active) return;
      drawTablePhoto(ctx, photo, crop, choices, background, sprites, dishes);
      map.needsUpdate = true;
      root.visible = true;
    }).catch(() => {});
  }
  return (elapsed: number) => falling.forEach((update) => update(elapsed));
}
