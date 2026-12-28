const images = import.meta.glob<string>('./assets/gifts/*.webp', {
  eager: true, query: '?url&no-inline', import: 'default',
});

export function giftImage(name?: string) {
  return name ? images[`./assets/gifts/${name}.webp`] : undefined;
}
