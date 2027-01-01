import { stayClasses, stayClassLabel } from './fuer-alle-karten.js';

// Punkt in Farbe und Größe der Stufe, wie auf der Karte
export function createLegendSwatch(stayClass) {
  const size = stayClass.radius * 2;
  const dot = document.createElement('span');
  dot.className = 'legend-dot';
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.backgroundColor = stayClass.color;

  const swatch = document.createElement('span');
  swatch.className = 'legend-swatch';
  swatch.setAttribute('aria-hidden', 'true');
  swatch.appendChild(dot);
  return swatch;
}

// Nicht-interaktive Legende; zeigt nur Stufen, die im Zeitraum vorkommen können
export function createStaticLegend(maxImportance) {
  const legend = document.getElementById('legend');
  if (!legend) return;

  const items = stayClasses
    .filter(stayClass => stayClass.min <= Math.max(maxImportance, 1))
    .map(stayClass => {
      const item = document.createElement('span');
      item.className = 'legend-item';
      item.append(createLegendSwatch(stayClass), stayClassLabel(stayClass));
      return item;
    });
  legend.replaceChildren(...items);
}
