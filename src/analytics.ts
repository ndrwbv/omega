import type { MouseEvent, PointerEvent } from 'react';

export function trackClick(event: MouseEvent<HTMLElement>) {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest('button, input, select');
  if (!control || control.hasAttribute('data-pointer-action')) return;
  const action = control.getAttribute('aria-label') || control.textContent?.trim() || control.tagName;
  performance.mark('omega:click', { detail: { action, phase: event.currentTarget.dataset.phase } });
}

export function trackPress(event: PointerEvent<HTMLElement>) {
  if (!(event.target instanceof Element)) return;
  const action = event.target.closest('[data-pointer-action]')?.getAttribute('aria-label');
  if (action) performance.mark('omega:click', { detail: { action, phase: event.currentTarget.dataset.phase, pointer: event.pointerType } });
}
