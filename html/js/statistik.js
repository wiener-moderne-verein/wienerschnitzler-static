import { DATA_BASE_URL } from './config.js';
import { localPage } from './translations.js';

const lang = document.documentElement.lang || 'de';

const LABELS = {
  de: {
    daysVienna: 'Tage mit Aufenthalt in Wien',
    daysElsewhere: 'Tage ohne Wien-Aufenthalt',
    days: 'Aufenthaltstage',
    factDays: 'Tage mit belegtem Aufenthalt',
    factElsewhere: 'davon ohne Aufenthalt in Wien',
    factTrips: 'Abwesenheiten ab drei Tagen',
    factLongest: 'Tage dauerte die längste',
    factNorth: 'nördlichster Ort',
    factSouth: 'südlichster Ort',
    period: 'Zeitraum',
    month: 'Monat',
    shareVienna: 'Anteil der Wiener Tage',
    shareElsewhere: 'Anteil der Tage ohne Wien-Aufenthalt',
    of: 'von',
    table: 'Werte als Tabelle',
  },
  en: {
    daysVienna: 'Days with a stay in Vienna',
    daysElsewhere: 'Days without a stay in Vienna',
    days: 'Documented days',
    factDays: 'days with a documented stay',
    factElsewhere: 'of these without a stay in Vienna',
    factTrips: 'absences of three days or more',
    factLongest: 'days was the longest',
    factNorth: 'northernmost place',
    factSouth: 'southernmost place',
    period: 'Period',
    month: 'Month',
    shareVienna: 'Share of days in Vienna',
    shareElsewhere: 'Share of days without a stay in Vienna',
    of: 'of',
    table: 'Values as a table',
  },
}[lang] || {};

const formatNumber = value => value.toLocaleString(lang === 'en' ? 'en-GB' : 'de-DE');
const formatPercent = share => (share > 0 && share < 0.005 ? '< 1 %' : `${formatNumber(Math.round(share * 100))} %`);
const formatDate = (iso, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'de-AT', { ...options, timeZone: 'UTC' });

// Farben stehen auf der ganzen Seite für dasselbe: blau = in Wien, orange = ohne Wien
const COLOR_VIENNA = '#1f77b4';
const COLOR_ELSEWHERE = '#ff7f0e';

// Wien (grob als Bounding-Box der heutigen Stadtgrenzen)
const VIENNA = { latMin: 48.10, latMax: 48.34, lonMin: 16.17, lonMax: 16.59 };
const inVienna = f => {
  const [lon, lat] = f.geometry?.coordinates || [];
  return lat >= VIENNA.latMin && lat <= VIENNA.latMax && lon >= VIENNA.lonMin && lon <= VIENNA.lonMax;
};

// GeoNames-Featureklasse aus dem abbr-Feld, z. B. "S.HSE" -> "S", "P.PPL" -> "P".
// Typen ohne GeoNames-Code haben dort nur ihre Bezeichnung (z. B. "Kaffeehaus") -> ""
const featureClass = f => {
  const abbr = f.properties?.abbr || '';
  const m = abbr.match(/^([A-Z])\.[A-Z0-9]+/);
  return m ? m[1] : '';
};
// P = besiedelte Orte, A = Verwaltungsgebiete, T/H/V/L = Naturräume
const SETTLEMENT_CLASSES = ['P', 'A'];
const NATURE_CLASSES = ['T', 'H', 'V', 'L'];
// Park, Vergnügungspark und Hafen gehören bei GeoNames zu L, sind hier aber Einzelorte
const L_DETAIL_CODES = ['L.PRK', 'L.AMUS', 'L.PRT'];

// Vor 1880 sind nur einzelne Zeiträume überliefert, Anteile wären irreführend
const FIRST_REGULAR_YEAR = 1880;

// Gewohnheiten: Ortstypen der Projektdaten, dazu einzelne Orte mit anderem Typ
const HABITS = [
  { canvas: 'chart-habit-coffee', types: ['Kaffeehaus'] },
  { canvas: 'chart-habit-restaurant', types: ['Restaurant', 'Lokal', 'Gastgewerbegebäude', 'Bierhaus'] },
  { canvas: 'chart-habit-theatre', types: ['Theater', 'Oper'] },
  { canvas: 'chart-habit-concert', types: ['Konzerthaus', 'Konzertsaal'], titles: /^Bösendorfer-Saal/ },
  { canvas: 'chart-habit-panorama', types: [], titles: /^Kaiserpanorama/ },
  { canvas: 'chart-habit-cinema', types: ['Kino'] },
];

const MIN_TRIP_DAYS = 3;

// Zeiträume, die in den Daten nur pauschal eingetragen sind (jeder Tag derselbe Ort);
// sie erscheinen nicht unter den Abwesenheiten
const BLANKET_PERIODS = [
  ['1871-07-01', '1871-08-31'], // Rigi Kulm
  ['1872-06-01', '1872-06-30'], // Altaussee
  ['1873-06-14', '1873-08-31'], // Bad Vöslau
  ['1874-07-01', '1874-07-31'], // Bad Vöslau
];
const LONGEST_TRIPS = 15;

let features = [];
let placesChart = null;

// Je belegtem Tag die Orte; dazu die Menge der Tage mit Wien-Aufenthalt
const placesByDay = new Map();
const viennaDays = new Set();
function indexDays() {
  features.forEach(f => {
    const vienna = inVienna(f);
    new Set(f.properties?.timestamp || []).forEach(day => {
      if (!placesByDay.has(day)) placesByDay.set(day, []);
      placesByDay.get(day).push(f);
      if (vienna) viennaDays.add(day);
    });
  });
}

fetch(`${DATA_BASE_URL}/geojson/wienerschnitzler_distinctPlaces.geojson`)
  .then(res => res.json())
  .then(data => {
    features = data.features || [];
    document.getElementById('stats-loading').style.display = 'none';
    document.getElementById('stats-content').style.display = '';
    indexDays();
    const trips = findTrips();
    showFacts(trips);
    drawYearsChart();
    drawHabitCharts();
    drawSeasonChart();
    setupTrips(trips);
    drawPlacesChart('detail');
    setupToggle('places-mode-detail', 'places-mode-settlement', mode => drawPlacesChart(mode), ['detail', 'settlement']);
  })
  .catch(err => {
    console.error('Statistik-Daten konnten nicht geladen werden:', err);
    document.getElementById('stats-loading').innerHTML =
      lang === 'en' ? 'Data could not be loaded.' : 'Die Daten konnten nicht geladen werden.';
  });

function setupToggle(idA, idB, callback, modes) {
  const btnA = document.getElementById(idA);
  const btnB = document.getElementById(idB);
  const activate = (active, inactive, mode) => {
    active.classList.replace('btn-outline-primary', 'btn-primary');
    inactive.classList.replace('btn-primary', 'btn-outline-primary');
    callback(mode);
  };
  btnA.addEventListener('click', () => activate(btnA, btnB, modes[0]));
  btnB.addEventListener('click', () => activate(btnB, btnA, modes[1]));
}

// 1. Aufenthaltstage pro Jahr, aufgeteilt in Wien / außerhalb
function drawYearsChart() {
  const allDays = new Map(); // Jahr -> Zahl der belegten Tage
  const inViennaDays = new Map();
  const count = (map, day) => map.set(day.slice(0, 4), (map.get(day.slice(0, 4)) || 0) + 1);
  placesByDay.forEach((_, day) => count(allDays, day));
  viennaDays.forEach(day => count(inViennaDays, day));

  const years = [...allDays.keys()].sort();
  const minYear = parseInt(years[0], 10);
  const maxYear = parseInt(years[years.length - 1], 10);
  const labels = [];
  for (let y = minYear; y <= maxYear; y++) labels.push(String(y));

  const viennaData = labels.map(y => inViennaDays.get(y) || 0);
  const elsewhereData = labels.map(y => (allDays.get(y) || 0) - (inViennaDays.get(y) || 0));

  new Chart(document.getElementById('chart-years'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: LABELS.daysVienna, data: viennaData, backgroundColor: COLOR_VIENNA },
        { label: LABELS.daysElsewhere, data: elsewhereData, backgroundColor: COLOR_ELSEWHERE },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true, ticks: { maxRotation: 90, autoSkip: true } },
        y: { stacked: true, title: { display: true, text: LABELS.days } },
      },
      plugins: { tooltip: { mode: 'index' } },
      onClick: (event, elements, chart) => {
        if (!elements.length) return;
        const year = chart.data.labels[elements[0].index];
        const target = lang === 'en' ? 'jahr-en.html' : 'jahr.html';
        window.location.href = `${target}#${year}`;
      },
      onHover: (event, elements) => {
        event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
      },
    },
  });
}

// 2. Meistbesuchte Orte (Top 20), wahlweise Gebäude/Lokale oder Städte/Gemeinden
function drawPlacesChart(mode) {
  const filtered = features.filter(f => {
    const cls = featureClass(f);
    // Wien selbst und seine Bezirke würden die Skala sprengen, daher
    // im Ortschaften-Modus nur Ziele außerhalb Wiens
    if (mode === 'settlement') return SETTLEMENT_CLASSES.includes(cls) && !inVienna(f);
    if (L_DETAIL_CODES.includes(f.properties?.abbr)) return true;
    return !SETTLEMENT_CLASSES.includes(cls) && !NATURE_CLASSES.includes(cls);
  });
  const top = filtered
    .sort((a, b) => (b.properties.importance || 0) - (a.properties.importance || 0))
    .slice(0, 20);

  const config = {
    type: 'bar',
    data: {
      labels: top.map(f => f.properties.title),
      datasets: [{
        label: LABELS.days,
        data: top.map(f => f.properties.importance || 0),
        backgroundColor: '#1f77b4',
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      scales: { x: { title: { display: true, text: LABELS.days } } },
      plugins: { legend: { display: false } },
      onClick: (event, elements) => {
        if (!elements.length) return;
        const id = top[elements[0].index].properties.id;
        if (id) window.location.href = localPage(id);
      },
      onHover: (event, elements) => {
        event.native.target.style.cursor = elements.length ? 'pointer' : 'default';
      },
    },
  };

  if (placesChart) {
    placesChart.destroy();
  }
  placesChart = new Chart(document.getElementById('chart-places'), config);
}

// ---------- Balkendiagramm mit Anteilen ----------
// Schreibt den höchsten Wert über seinen Balken
const peakLabel = {
  id: 'peakLabel',
  afterDatasetsDraw(chart) {
    const values = chart.data.datasets[0].data;
    const peak = values.indexOf(Math.max(...values));
    const bar = chart.getDatasetMeta(0).data[peak];
    if (!bar) return;
    const { ctx } = chart;
    ctx.save();
    ctx.font = '600 12px "Source Sans Pro", sans-serif';
    ctx.fillStyle = '#212529';
    ctx.textAlign = 'center';
    ctx.fillText(formatPercent(values[peak]), bar.x, bar.y - 5);
    ctx.restore();
  },
};

/** rows: [{ label, fullLabel, days, total }]; der Anteil ist days / total */
function drawShareChart(canvas, rows, { max, color, shareLabel, firstColumn, ticks }) {
  const share = row => (row.total ? row.days / row.total : 0);
  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: rows.map(row => row.label),
      datasets: [{ label: shareLabel, data: rows.map(share), backgroundColor: color, maxBarThickness: 24, borderRadius: 4 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 18 } },
      scales: {
        x: { grid: { display: false }, ticks },
        y: { min: 0, max, ticks: { stepSize: max > 0.5 ? 0.2 : 0.1, callback: formatPercent } },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => rows[items[0].dataIndex].fullLabel,
            label: item => {
              const row = rows[item.dataIndex];
              return `${formatPercent(share(row))} (${formatNumber(row.days)} ${LABELS.of} ${formatNumber(row.total)})`;
            },
          },
        },
      },
    },
    plugins: [peakLabel],
  });

  const details = document.createElement('details');
  details.className = 'stat-table';
  const summary = document.createElement('summary');
  summary.textContent = LABELS.table;
  const table = document.createElement('table');
  table.className = 'table table-sm';
  const addRow = (parent, cells, tag) => {
    const line = parent.insertRow();
    cells.forEach((cell, i) => {
      const element = document.createElement(i === 0 ? 'th' : tag);
      element.scope = tag === 'th' ? 'col' : 'row';
      if (i > 0 && tag === 'td') element.removeAttribute('scope');
      element.textContent = cell;
      line.append(element);
    });
  };
  addRow(table.createTHead(), [firstColumn, LABELS.days, shareLabel], 'th');
  const body = table.createTBody();
  rows.forEach(row => addRow(body, [row.fullLabel, formatNumber(row.days), formatPercent(share(row))], 'td'));
  details.append(summary, table);
  canvas.parentElement.after(details);
}

// 3. Gewohnheiten: an wie vielen der Wiener Tage ein Ort dieser Art belegt ist, je Jahrfünft
function drawHabitCharts() {
  const lastYear = Math.max(...[...viennaDays].map(day => Number(day.slice(0, 4))));
  const starts = [];
  for (let year = FIRST_REGULAR_YEAR; year <= lastYear; year += 5) starts.push(year);
  const periodOf = day => Math.floor((Number(day.slice(0, 4)) - FIRST_REGULAR_YEAR) / 5);
  const countPerPeriod = days => {
    const counts = starts.map(() => 0);
    days.forEach(day => { if (periodOf(day) >= 0) counts[periodOf(day)] += 1; });
    return counts;
  };

  const totals = countPerPeriod(viennaDays);
  const charts = HABITS.map(({ canvas, types, titles }) => {
    const days = new Set(features
      .filter(f => inVienna(f) && (types.includes(f.properties?.type) || titles?.test(f.properties?.title)))
      .flatMap(f => f.properties.timestamp || []));
    const counts = countPerPeriod(days);
    return {
      canvas: document.getElementById(canvas),
      rows: starts.map((start, i) => ({
        label: String(start),
        fullLabel: `${start}–${Math.min(start + 4, lastYear)}`,
        days: counts[i],
        total: totals[i],
      })),
    };
  });

  // Gleiche Skala für alle, damit sich die Diagramme vergleichen lassen
  const highest = Math.max(...charts.flatMap(({ rows }) => rows.map(row => row.days / row.total)));
  const max = Math.ceil(highest * 10) / 10;
  charts.forEach(({ canvas, rows }) => drawShareChart(canvas, rows, {
    max, color: COLOR_VIENNA, shareLabel: LABELS.shareVienna, firstColumn: LABELS.period,
    ticks: { maxRotation: 0, autoSkip: true },
  }));
}

// 4. Jahreslauf: Anteil der Tage ohne Wien-Aufenthalt je Kalendermonat
function drawSeasonChart() {
  const rows = Array.from({ length: 12 }, (_, i) => {
    const iso = `2000-${String(i + 1).padStart(2, '0')}-01`;
    return {
      label: formatDate(iso, { month: 'short' }), fullLabel: formatDate(iso, { month: 'long' }), days: 0, total: 0,
    };
  });
  placesByDay.forEach((_, day) => {
    if (Number(day.slice(0, 4)) < FIRST_REGULAR_YEAR) return;
    const row = rows[Number(day.slice(5, 7)) - 1];
    row.total += 1;
    if (!viennaDays.has(day)) row.days += 1;
  });
  drawShareChart(document.getElementById('chart-season'), rows, {
    max: 0.8, color: COLOR_ELSEWHERE, shareLabel: LABELS.shareElsewhere, firstColumn: LABELS.month,
    ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 6 },
  });
}

// 5. Abwesenheiten: aufeinanderfolgende belegte Tage ohne Wien-Aufenthalt
function findTrips() {
  const DAY = 24 * 60 * 60 * 1000;
  const trips = [];
  let current = null;
  [...placesByDay.keys()].sort().forEach(day => {
    if (viennaDays.has(day)) {
      current = null;
      return;
    }
    if (current && Date.parse(day) - Date.parse(current.at(-1)) === DAY) {
      current.push(day);
    } else {
      current = [day];
      trips.push(current);
    }
  });
  const isBlanket = days => BLANKET_PERIODS
    .some(([from, to]) => days[0] >= from && days.at(-1) <= to);
  return trips.filter(days => days.length >= MIN_TRIP_DAYS && !isBlanket(days));
}

// Die Gemeinden mit den meisten Tagen; Ortsteile, Regionen und Länder bleiben weg
function mainPlaces(days) {
  const isMunicipality = f => /^(P\.(?!PPLX)|A\.ADM[34]$)/.test(f.properties?.abbr || '');
  const counts = new Map();
  days.forEach(day => placesByDay.get(day).filter(isMunicipality)
    .forEach(f => counts.set(f, (counts.get(f) || 0) + 1)));
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4);
}

function setupTrips(trips) {
  const body = document.querySelector('#trips tbody');
  const link = (href, content) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = content;
    return a;
  };
  const render = mode => {
    const shown = mode === 'longest'
      ? [...trips].sort((a, b) => b.length - a.length).slice(0, LONGEST_TRIPS)
      : trips;
    body.replaceChildren(...shown.map(days => {
      const line = document.createElement('tr');
      const [first, last] = [days[0], days.at(-1)];
      const sameYear = first.slice(0, 4) === last.slice(0, 4);
      const from = formatDate(first, sameYear ? { day: 'numeric', month: 'long' } : undefined);
      line.insertCell().append(link(`${localPage('monat')}#${first.slice(0, 7)}`, `${from} – ${formatDate(last)}`));
      line.insertCell().append(formatNumber(days.length));
      const places = line.insertCell();
      mainPlaces(days).forEach(([f, count], i) => {
        if (i > 0) places.append(', ');
        places.append(link(localPage(f.properties.id), f.properties.title), ` (${count})`);
      });
      return line;
    }));
  };
  render('longest');
  setupToggle('trips-mode-longest', 'trips-mode-all', render, ['longest', 'all']);
}

// Zahlen auf einen Blick
function showFacts(trips) {
  const located = features.filter(f => f.geometry?.coordinates && f.properties?.timestamp?.length);
  const latitude = f => f.geometry.coordinates[1];
  const north = located.reduce((a, b) => (latitude(b) > latitude(a) ? b : a));
  const south = located.reduce((a, b) => (latitude(b) < latitude(a) ? b : a));
  const longest = trips.reduce((a, b) => (b.length > a.length ? b : a));
  const facts = [
    { value: formatNumber(placesByDay.size), label: LABELS.factDays },
    { value: formatNumber(placesByDay.size - viennaDays.size), label: LABELS.factElsewhere },
    { value: formatNumber(trips.length), label: LABELS.factTrips },
    {
      value: formatNumber(longest.length), label: LABELS.factLongest,
      detail: formatDate(longest[0], { month: 'long', year: 'numeric' }), href: `${localPage('monat')}#${longest[0].slice(0, 7)}`,
    },
    ...[[north, LABELS.factNorth], [south, LABELS.factSouth]].map(([f, label]) => ({
      value: f.properties.title, label,
      detail: formatDate(f.properties.timestamp[0]), href: `${localPage('tag')}#${f.properties.timestamp[0]}`,
    })),
  ];
  document.getElementById('stats-facts').replaceChildren(...facts.map(({ value, label, detail, href }) => {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const number = document.createElement('dd');
    number.textContent = value;
    item.append(term, number);
    if (detail) {
      const more = document.createElement('dd');
      more.className = 'stat-fact-detail';
      const a = document.createElement('a');
      a.href = href;
      a.textContent = detail;
      more.append(a);
      item.append(more);
    }
    return item;
  }));
}
