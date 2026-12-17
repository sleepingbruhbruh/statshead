// Team logos live in src/assets/logos, named by lowercase team abbreviation (e.g. bos.png).
// Vite bundles every file found here, so a missing logo (old franchises, 'TOT') renders nothing.
const LOGOS = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/logos/*.png', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.split('/').pop().replace('.png', ''), url]),
);

export const logoFor = (abbr) => (abbr ? LOGOS[String(abbr).toLowerCase()] : undefined);

// size: Tailwind size class matching the surrounding text, e.g. 'size-4' in tables, 'size-8' in headings.
export default function TeamLogo({ abbr, size = 'size-5', className = '' }) {
  const src = logoFor(abbr);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className={`${size} inline-block shrink-0 object-contain ${className}`}
    />
  );
}
