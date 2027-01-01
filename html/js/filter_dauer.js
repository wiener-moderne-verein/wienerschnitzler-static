import { displayFilteredGeoJsonImportance } from './script_gesamt.js';
import { stayClasses, stayClassLabel, map } from './fuer-alle-karten.js';
import { createLegendSwatch } from './legend_static.js';
import { t } from './translations.js';

const allMins = stayClasses.map(c => c.min);

/**
 * Ausgewählte Stufen aus der URL (Parameter "thresholds", Untergrenzen der Stufen).
 * @returns {Set<number>} ohne oder mit unbekanntem Filter alle Stufen
 */
export function getSelectedStayClasses() {
  const param = new URLSearchParams(window.location.search).get('thresholds');
  if (param === '0') return new Set();
  const selected = (param || '').split('_').map(Number).filter(min => allMins.includes(min));
  return new Set(selected.length ? selected : allMins);
}

function selectStayClasses(selected) {
  const url = new URL(window.location);
  if (selected.size === allMins.length) {
    url.searchParams.delete('thresholds');
  } else {
    url.searchParams.set('thresholds', selected.size ? [...selected].sort((a, b) => a - b).join('_') : '0');
  }
  window.history.replaceState({}, '', url);
  displayFilteredGeoJsonImportance(map);
  updateLegend();
}

function updateLegend() {
  const selected = getSelectedStayClasses();
  document.querySelectorAll('#legend button[data-min]').forEach(button => {
    button.setAttribute('aria-pressed', String(selected.has(Number(button.dataset.min))));
  });
  document.querySelector('#legend [data-all]')?.setAttribute('aria-pressed', String(selected.size === allMins.length));
  document.querySelector('#legend [data-none]')?.setAttribute('aria-pressed', String(selected.size === 0));
}

// Interaktive Legende: jede Stufe lässt sich ein- und ausblenden.
// Wird nur einmal aufgebaut, danach wird nur noch der Zustand aktualisiert.
export function createLegend() {
  const legend = document.getElementById('legend');
  if (!legend || legend.querySelector('button')) return;

  const makeButton = (content, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'legend-item';
    button.append(...content);
    button.addEventListener('click', onClick);
    return button;
  };

  const all = makeButton([t('filter.all') || 'Alle'], () => selectStayClasses(new Set(allMins)));
  all.dataset.all = '';
  const none = makeButton([t('filter.none') || 'Keine'], () => selectStayClasses(new Set()));
  none.dataset.none = '';

  const items = stayClasses.map(stayClass => {
    const button = makeButton([createLegendSwatch(stayClass), stayClassLabel(stayClass)], () => {
      const selected = getSelectedStayClasses();
      if (!selected.delete(stayClass.min)) selected.add(stayClass.min);
      selectStayClasses(selected);
    });
    button.dataset.min = stayClass.min;
    return button;
  });

  legend.classList.add('legend-interactive');
  legend.replaceChildren(all, none, ...items);
  updateLegend();
}
