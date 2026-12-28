import { useEffect, useRef } from 'react';

// Each glyph is five pixels wide. The seven hex values are its rows.
const glyphs: Record<string, string> = {
  A: '0e111f11111111', D: '1e11111111111e', M: '111b1515111111', O: '0e11111111110e',
  'А': '0e1111111f1111', 'Б': '1f10101e11111e', 'В': '1e11111e11111e', 'Г': '1f101010101010',
  'Д': '0f090909111f11', 'Е': '1f10101e10101f', 'Ё': '0a001f101e101f', 'Ж': '1515150e151515',
  'З': '0e11010e01110e', 'И': '11111315191111', 'Й': '0a001113151911', 'К': '11121418141211',
  'Л': '07090a0a121212', 'М': '111b1515111111', 'Н': '1111111f111111', 'О': '0e11111111110e',
  'П': '1f111111111111', 'Р': '1e11111e101010', 'С': '0f10101010100f', 'Т': '1f040404040404',
  'У': '1111110f01010e', 'Ф': '040e1515150e04', 'Х': '11110a040a1111', 'Ц': '11111111111f01',
  'Ч': '1111110f010101', 'Ш': '1515151515151f', 'Щ': '15151515151f01', 'Ъ': '1810101e11111e',
  'Ы': '1111111d15151d', 'Ь': '1010101e11111e', 'Э': '1e01010f01011e', 'Ю': '1215151d151512',
  'Я': '0f11110f050911', '0': '0e11131519110e', '1': '040c040404040e', '2': '0e11010204081f',
  '3': '1e01010601111e', '4': '02060a121f0202', '5': '1f101e0101110e', '6': '0608101e11110e',
  '7': '1f010204080808', '8': '0e11110e11110e', '9': '0e11110f01020c', ' ': '00000000000000',
  '·': '00000004000000', ':': '00040c00040c00', '%': '19190204081313', '/': '01010204081010', '-': '0000001f000000', '—': '0000001f000000',
};

const inks = {
  olive: ['#24300d', '#283411', '#2b3911', '#26320e', '#26310d', '#202a0c', '#20290a'],
  blue: ['#e0fcff', '#c9f5ff', '#a6e7ff', '#80d7ff', '#57b7f4', '#3c97dd', '#377dc5'],
  brass: ['#fcf2c5', '#ffd08d', '#f0a864', '#e88a4d', '#d8663d', '#bf4636', '#c75535'],
  red: ['#ffd7a1', '#fa9367', '#f17851', '#e96546', '#df4c36', '#c13b30', '#af312b'],
  scarlet: ['#ff887b', '#ff7769', '#fd6153', '#f34e42', '#e94134', '#d3322d', '#a81f19'],
  cream: ['#fff1c8', '#fff1c8', '#f3dab2', '#efcf9c', '#e8c495', '#d6a97c', '#e1b087'],
} as const;

export function PixelText({ children, tone = 'red' }: { children: string; tone?: keyof typeof inks }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = [...children].length * 6 + 1;
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, width, 9);
    const text = [...children.toUpperCase()];
    text.forEach((letter, column) => {
      const glyph = glyphs[letter];
      if (!glyph) return;
      for (let y = 0; y < 7; y++) {
        const dots = Number.parseInt(glyph.slice(y * 2, y * 2 + 2), 16);
        for (let x = 0; x < 5; x++) {
          if (!(dots & (16 >> x))) continue;
          const at = column * 6 + x;
          c.fillStyle = tone === 'olive' ? '#edf6a4' : tone === 'blue' ? '#061934' : '#240e19';
          c.fillRect(at, y + 1, 2, 2);
        }
      }
    });
    text.forEach((letter, column) => {
      const glyph = glyphs[letter];
      if (!glyph) return;
      for (let y = 0; y < 7; y++) {
        const dots = Number.parseInt(glyph.slice(y * 2, y * 2 + 2), 16);
        c.fillStyle = inks[tone][y]!;
        for (let x = 0; x < 5; x++) if (dots & (16 >> x)) c.fillRect(column * 6 + x, y, 1, 1);
      }
    });
  }, [children, tone, width]);
  return <><span className="md-sr">{children}</span><canvas className="md-pixel-type" ref={ref} width={width} height={9} aria-hidden="true" /></>;
}
