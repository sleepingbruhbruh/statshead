import { useState } from 'react';

// Player ids are NBA.com person ids, so headshots come straight from NBA's CDN.
// Ids without a photo get NBA's own generic silhouette; if the request fails, we draw ours.
const SIZES = { small: '260x190', large: '1040x760' };

export const headshotUrl = (id, size = 'small') =>
  `https://cdn.nba.com/headshots/nba/latest/${SIZES[size]}/${id}.png`;

function Silhouette({ className }) {
  return (
    <svg viewBox="0 0 200 180" className={className} role="img" aria-label="Player photo unavailable">
      <circle cx="100" cy="62" r="38" fill="#334155" />
      <path d="M24 180c4-46 36-72 76-72s72 26 76 72z" fill="#334155" />
    </svg>
  );
}

export default function PlayerHeadshot({ id, name, size = 'small', className = '' }) {
  const [failedId, setFailedId] = useState(null);
  if (id == null || failedId === id) return <Silhouette className={className} />;
  return (
    <img
      src={headshotUrl(id, size)}
      alt={name ? `${name} headshot` : 'Player headshot'}
      loading="lazy"
      onError={() => setFailedId(id)}
      className={className}
    />
  );
}
