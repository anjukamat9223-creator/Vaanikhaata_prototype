// Soft, decorative grocery-themed doodle wallpaper. Uses the Material Symbols
// Outlined icon set already loaded for the rest of the app (no extra image
// assets needed) — scattered at low opacity so it reads as background texture,
// not real content. Fixed + pointer-events-none so it never blocks clicks or
// scroll, and sits behind everything else via z-0.
const DOODLE_ICONS = [
  { icon: 'shopping_basket', top: '6%', left: '4%', size: 72, rotate: -12 },
  { icon: 'nutrition', top: '14%', left: '88%', size: 64, rotate: 18 },
  { icon: 'egg', top: '32%', left: '18%', size: 48, rotate: 8 },
  { icon: 'local_grocery_store', top: '4%', left: '46%', size: 60, rotate: -6 },
  { icon: 'bakery_dining', top: '46%', left: '92%', size: 68, rotate: 10 },
  { icon: 'icecream', top: '62%', left: '6%', size: 56, rotate: -16 },
  { icon: 'coffee', top: '78%', left: '40%', size: 52, rotate: 14 },
  { icon: 'rice_bowl', top: '88%', left: '82%', size: 64, rotate: -10 },
  { icon: 'eco', top: '22%', left: '66%', size: 44, rotate: 20 },
  { icon: 'cookie', top: '70%', left: '70%', size: 50, rotate: -8 },
  { icon: 'local_grocery_store', top: '94%', left: '14%', size: 58, rotate: 12 },
  { icon: 'nutrition', top: '54%', left: '50%', size: 40, rotate: -20 },
];

export function GroceryDoodleBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
    >
      {DOODLE_ICONS.map((d, idx) => (
        <span
          key={idx}
          className="material-symbols-outlined absolute text-light-primary/[0.06]"
          style={{
            top: d.top,
            left: d.left,
            fontSize: `${d.size}px`,
            transform: `rotate(${d.rotate}deg)`,
          }}
        >
          {d.icon}
        </span>
      ))}
    </div>
  );
}
