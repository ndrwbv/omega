export const OMEGA_TITLE = 'Омега';
export const SECRET_COLLECTION_TITLE = 'Собранные секреты';
export const OMEGA_TICKS_PER_SECOND = 60;

export function formatOmegaTime(ticks: number) {
  const centiseconds = Math.floor(ticks * 100 / OMEGA_TICKS_PER_SECOND);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = Math.floor(centiseconds / 100) % 60;
  const fraction = centiseconds % 100;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(fraction).padStart(2, '0')}`;
}
