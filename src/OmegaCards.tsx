import { useState } from 'react';
import { FoilCard } from './FoilCard';
import { giftImage } from './gift-art';
import { giftItems } from './gift-items';
import { PixelText } from './pixel-ui';
import { navigateMenu } from './OmegaBriefing';
import { SECRET_COLLECTION_TITLE } from './copy';

export function OmegaCard({ id }: { id: number }) {
  const item = giftItems[id - 1]!;
  const image = giftImage(item.image);
  return <FoilCard>
    <div className="md-card-art" aria-hidden="true">
      {image ? <img src={image} alt="" /> : <i>{item.icon}</i>}
    </div>
    <p>{item.name}</p>
  </FoilCard>;
}

export function OmegaCollection({ ids, onBack }: {
  ids: readonly number[]; onBack: () => void;
}) {
  const [page, setPage] = useState(0);
  const pageSize = 4;
  const current = Math.min(page, Math.max(0, Math.ceil(ids.length / pageSize) - 1));
  return <section className="md-retro md-card-catalog" aria-label={SECRET_COLLECTION_TITLE} onKeyDown={(event) => {
    if (event.key === 'Escape') { event.preventDefault(); onBack(); }
    else if (event.key === 'ArrowLeft' && current > 0) setPage(current - 1);
    else if (event.key === 'ArrowRight' && (current + 1) * pageSize < ids.length) setPage(current + 1);
    else navigateMenu(event);
  }}>
    <h1 className="md-retro-title"><PixelText tone="blue">{SECRET_COLLECTION_TITLE}</PixelText></h1>
    <p>{ids.length} из {giftItems.length}</p>
    {ids.length ? <ul>
      {ids.slice(current * pageSize, (current + 1) * pageSize).map((id) => <li key={id}><OmegaCard id={id} /></li>)}
    </ul> : <p>Ищи карточки в тупиковых комнатах.</p>}
    <nav aria-label="Страницы собранных секретов">
      {current > 0 && <button type="button" className="md-retro-option" onClick={() => setPage(current - 1)}><PixelText tone="blue">Предыдущие</PixelText></button>}
      {(current + 1) * pageSize < ids.length && <button type="button" className="md-retro-option" onClick={() => setPage(current + 1)}><PixelText tone="blue">Следующие</PixelText></button>}
      <button type="button" className="md-retro-option" onClick={onBack} autoFocus><PixelText tone="blue">Назад</PixelText></button>
    </nav>
  </section>;
}
