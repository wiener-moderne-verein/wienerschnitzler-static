// Historische Stadtpläne der Stadt Wien als zuschaltbare Kartenebene.
// Quelle: WMS-Dienst data.wien.gv.at (Nennung siehe ATTRIBUTION)
const isEnglish = document.documentElement.lang === 'en';
const WMS_URL = 'https://data.wien.gv.at/daten/wms';
const ATTRIBUTION = `${isEnglish ? 'Historical map' : 'Stadtplan'}: <a href="https://data.wien.gv.at">Datenquelle: Stadt Wien – data.wien.gv.at</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.de">CC BY 4.0</a>)`;
const VIENNA = [[48.15, 16.27], [48.28, 16.45]];
const MIN_ZOOM = 11; // darunter liefert der Dienst keine Bilder

const PLANS = {
  1858: 'HISTWIENPL1858OGD',
  1904: 'GENLPLAN1904OGD',
  1912: 'GENLPLAN1912OGD'
};

const text = isEnglish
  ? { label: 'City map', today: 'Map: today', plan: year => `Vienna in ${year}` }
  : { label: 'Stadtplan', today: 'Karte: heute', plan: year => `Wien im Jahr ${year}` };

/** Liegt der Punkt im Gebiet der Stadtpläne? */
export function isInVienna(lat, lng) {
  return L.latLngBounds(VIENNA).pad(0.2).contains([lat, lng]);
}

/** Zeigt Wien, wenn vom gewählten Stadtplan sonst nichts zu sehen wäre. */
function ensureViennaVisible(map) {
  const visible = map.getZoom() >= MIN_ZOOM && map.getBounds().intersects(VIENNA);
  if (!visible) map.fitBounds(VIENNA);
}

/**
 * Passt den Ausschnitt an die Orte eines Zeitraums an. Ist ein Stadtplan gewählt und
 * berührt der Zeitraum Wien, wird nur der Wiener Teil gezeigt, damit der Plan sichtbar bleibt.
 */
export function showPlaces(map, bounds) {
  const vienna = L.latLngBounds(VIENNA);
  if (!map.options.historicMap || !bounds.intersects(vienna)) {
    map.fitBounds(bounds);
    return;
  }
  map.fitBounds([
    [Math.max(bounds.getSouth(), vienna.getSouth()), Math.max(bounds.getWest(), vienna.getWest())],
    [Math.min(bounds.getNorth(), vienna.getNorth()), Math.min(bounds.getEast(), vienna.getEast())]
  ], { maxZoom: 17 });
}

/** Ergänzt ein Auswahlfeld für die Stadtpläne; die Auswahl steht als ?karte=1904 in der URL. */
export function addHistoricMaps(map) {
  let layer = null;

  function show(year) {
    if (layer) map.removeLayer(layer);
    map.options.historicMap = PLANS[year] ? year : null;
    layer = PLANS[year]
      ? L.tileLayer.wms(WMS_URL, {
          layers: PLANS[year],
          format: 'image/png',
          version: '1.1.1',
          minZoom: MIN_ZOOM,
          maxZoom: 19,
          opacity: 0.75,
          attribution: ATTRIBUTION
        }).addTo(map)
      : null;
  }

  const select = document.createElement('select');
  select.setAttribute('aria-label', text.label);
  select.add(new Option(text.today, ''));
  Object.keys(PLANS).forEach(year => select.add(new Option(text.plan(year), year)));

  select.addEventListener('change', () => {
    show(select.value);
    const url = new URL(window.location);
    if (select.value) url.searchParams.set('karte', select.value);
    else url.searchParams.delete('karte');
    window.history.replaceState(window.history.state, '', url);
    if (select.value) ensureViennaVisible(map);
  });

  const control = L.control({ position: 'bottomright' });
  control.onAdd = () => {
    const container = L.DomUtil.create('div', 'leaflet-bar historic-map-control');
    container.append(select);
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);
    return container;
  };
  control.addTo(map);

  const fromUrl = new URLSearchParams(window.location.search).get('karte');
  if (PLANS[fromUrl]) {
    select.value = fromUrl;
    show(fromUrl);
    ensureViennaVisible(map);
  }
}
