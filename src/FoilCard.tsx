import type { PointerEvent, ReactNode } from 'react';
import './gift-card.css';

function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--foil-x', String((event.clientX - bounds.left) / bounds.width - .5));
  event.currentTarget.style.setProperty('--foil-y', String((event.clientY - bounds.top) / bounds.height - .5));
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--foil-x');
  event.currentTarget.style.removeProperty('--foil-y');
}

export function FoilCard({ children }: { children: ReactNode }) {
  return <div className="gc-foil-hit" onPointerMove={tilt} onPointerLeave={resetTilt}>
    <article className="gc-foil gc-gift-card">
      <span>ОМЕГА</span>
      {children}
    </article>
  </div>;
}
