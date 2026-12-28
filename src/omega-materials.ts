import * as T from 'three';
import champagne from './assets/omega-champagne.webp';
import granite from './assets/omega-granite.webp';
import limestone from './assets/omega-limestone.webp';
import walnut from './assets/omega-walnut.webp';
import { texture } from './art';
import type { Resources } from './models';

export function omegaMaterialMaps(res: Resources) {
  const load = (src: string, base: string) => {
    const map = res.own(texture(1, 1, (ctx) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 1, 1);
    }));
    map.minFilter = T.LinearMipmapLinearFilter;
    const image = new Image();
    image.onload = () => {
      const canvas = map.image;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      map.needsUpdate = true;
    };
    image.src = src;
    return map;
  };
  const glass = res.own(texture(24, 48, (ctx) => {
    const shade = ctx.createLinearGradient(0, 0, 12, 48);
    shade.addColorStop(0, '#526d7a');
    shade.addColorStop(.25, '#354c5b');
    shade.addColorStop(.66, '#1a303e');
    shade.addColorStop(1, '#3b5d6f');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 24, 48);
    ctx.fillStyle = '#b6cbce35';
    ctx.fillRect(4, 6, 14, 1);
    ctx.fillRect(2, 36, 19, 2);
    ctx.fillStyle = '#14202b';
    ctx.fillRect(0, 0, 24, 1);
    ctx.fillRect(0, 0, 1, 48);
  }));
  return {
    champagne: load(champagne, '#c5bbb0'), granite: load(granite, '#726961'),
    limestone: load(limestone, '#e4ddd3'), walnut: load(walnut, '#49382d'), glass,
  };
}

export type OmegaMaterialMaps = ReturnType<typeof omegaMaterialMaps>;
