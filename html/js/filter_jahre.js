import { displayFilteredGeoJsonImportance } from './script_gesamt.js';
import { displayFilteredGeoJsonType } from './script_gesamt_typen.js';
import { map } from './fuer-alle-karten.js';
import { getSelectedYears, setYearRange } from './jahre-url.js';
import { t } from './translations.js';

function refreshMap() {
  window.location.pathname.includes('_typen')
    ? displayFilteredGeoJsonType()
    : displayFilteredGeoJsonImportance(map);
}

function createSlider(min, max, label) {
  const input = document.createElement('input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = 1;
  input.setAttribute('aria-label', label);
  return input;
}

// Erzeugt den Zeitfilter: zwei Regler (von/bis) auf einer gemeinsamen Leiste.
// Er wird nur einmal aufgebaut, damit der Tastaturfokus beim Filtern erhalten bleibt.
export function createFilterTime(features) {
  const filter = document.getElementById('filter-time');
  if (!filter || filter.querySelector('.year-range')) return;

  let minYear = Infinity;
  let maxYear = -Infinity;
  features.forEach(feature => {
    [].concat(feature.properties.timestamp || []).forEach(date => {
      const year = Number(date.substring(0, 4));
      if (year < minYear) minYear = year;
      if (year > maxYear) maxYear = year;
    });
  });
  if (!Number.isFinite(minYear)) return;

  const from = createSlider(minYear, maxYear, t('filter.year_from') || 'Von Jahr');
  const to = createSlider(minYear, maxYear, t('filter.year_to') || 'Bis Jahr');

  const output = document.createElement('output');
  output.className = 'year-range-output';

  const track = document.createElement('div');
  track.className = 'year-range-track';
  track.append(from, to);

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'btn btn-sm btn-outline-secondary';
  reset.textContent = t('filter.all_years') || 'Alle Jahre';

  const container = document.createElement('div');
  container.className = 'year-range';
  container.append(output, track, reset);
  filter.replaceChildren(container);

  const span = maxYear - minYear || 1;
  function updateDisplay() {
    const a = Number(from.value);
    const b = Number(to.value);
    output.textContent = a === b ? String(a) : `${a}–${b}`;
    track.style.setProperty('--from', `${((a - minYear) / span) * 100}%`);
    track.style.setProperty('--to', `${((b - minYear) / span) * 100}%`);
    // Liegen beide Regler rechts übereinander, muss der linke greifbar bleiben
    from.style.zIndex = a > minYear + span / 2 ? 2 : 1;
    reset.disabled = getSelectedYears() === null && a === minYear && b === maxYear;
  }

  // Startwerte aus der URL
  const selected = getSelectedYears();
  const years = selected ? [...selected].map(Number).filter(y => y >= minYear && y <= maxYear) : [];
  from.value = years.length ? Math.min(...years) : minYear;
  to.value = years.length ? Math.max(...years) : maxYear;
  updateDisplay();
  if (years.length && years.length !== Number(to.value) - Number(from.value) + 1) {
    // Älterer Link mit einzelnen Jahren: genau diese anzeigen, bis ein Regler bewegt wird
    output.textContent = years.sort((a, b) => a - b).join(', ');
  }

  let timer;
  function onInput(event) {
    // Die Regler schieben einander nicht über Kreuz
    if (Number(from.value) > Number(to.value)) {
      if (event.target === from) from.value = to.value;
      else to.value = from.value;
    }
    updateDisplay();
    clearTimeout(timer);
    timer = setTimeout(() => {
      const a = Number(from.value);
      const b = Number(to.value);
      if (a === minYear && b === maxYear) setYearRange();
      else setYearRange(a, b);
      updateDisplay();
      refreshMap();
    }, 200);
  }
  from.addEventListener('input', onInput);
  to.addEventListener('input', onInput);

  reset.addEventListener('click', () => {
    clearTimeout(timer);
    from.value = minYear;
    to.value = maxYear;
    setYearRange();
    updateDisplay();
    refreshMap();
  });
}
