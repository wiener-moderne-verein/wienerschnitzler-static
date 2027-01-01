// Lazy imports um zirkuläre Abhängigkeiten und ungewollte Event-Listener zu vermeiden
// import { createFilterTime } from './filter_jahre.js';
// import { createLegend } from './filter_dauer.js';
// import { displayFilteredGeoJsonType } from './script_gesamt_typen.js';

import { t, localPage } from './translations.js';
import { DATA_BASE_URL } from './config.js';
import { getSelectedYears } from './jahre-url.js';
import { addHistoricMaps } from './historische-karten.js';

// Globale Map-Referenz
export let map;
export let lineLayer = [];
export let geoJsonLayers = [];
export let geoJsonData = null;

// ===============================
// Map Initialisierung
// ===============================
export function initializeMapLarge() {
  if (map) {
    console.warn("Map ist bereits initialisiert. Initialisierung abgebrochen.");
    return; // Map nicht doppelt initialisieren
  }

  map = L.map('map-large').setView([48.2082, 16.3738], 5);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_26sm_2_0e50b9fd4fe72d9d8965bdb3', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 18
  }).addTo(map);
  addHistoricMaps(map);
}

// ===============================
// Regionen: Startausschnitt und Knöpfe auf der Karte
// ===============================
const REGIONS = [
  { key: 'vienna', label: 'Wien', bounds: [[48.15, 16.27], [48.28, 16.45]] },
  { key: 'austria', label: 'Österreich', bounds: [[46.4, 9.5], [49.0, 17.2]] },
  { key: 'europe', label: 'Ganz Europa', bounds: [[35.5, -10], [71, 31]] }
];

// Füllt die Karte möglichst ganz mit der Region. Nur in ganzen Zoomstufen bliebe
// Europa je nach Fenstergröße ein kleiner Fleck in der Mitte.
function showRegion(bounds) {
  const { zoomSnap } = map.options;
  map.options.zoomSnap = 0.25;
  map.fitBounds(bounds);
  map.options.zoomSnap = zoomSnap;
}

// Zeigt beim ersten Aufruf Wien und ergänzt die Regionsknöpfe. Danach bleibt der
// Ausschnitt, den man gewählt hat, auch beim Filtern erhalten.
let startRegionShown = false;
export function showStartRegion() {
  if (startRegionShown || !map) return;
  startRegionShown = true;
  map.fitBounds(REGIONS[0].bounds);

  const control = L.control({ position: 'topright' });
  control.onAdd = () => {
    const group = L.DomUtil.create('div', 'leaflet-bar region-control');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', t('region.label') || 'Kartenausschnitt');
    REGIONS.forEach(region => {
      const button = L.DomUtil.create('button', '', group);
      button.type = 'button';
      button.textContent = t(`region.${region.key}`) || region.label;
      button.addEventListener('click', () => showRegion(region.bounds));
    });
    L.DomEvent.disableClickPropagation(group);
    return group;
  };
  control.addTo(map);
}

// ===============================
// GeoJSON Layer entfernen
// ===============================
export function clearGeoJsonLayers() {
  if (geoJsonLayers.length > 0 && map) {
    geoJsonLayers.forEach(layer => {
      if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
    geoJsonLayers.length = 0; // Array leeren
    
    // Alle Popups schließen
    map.closePopup();
  }
}


// ===============================
// Vollständige Map-Bereinigung
// ===============================
export function clearMap() {
  if (!map) return;
  
  // Alle Popups schließen
  map.closePopup();
  
  // Alle GeoJSON Layer entfernen
  clearGeoJsonLayers();
  
  // ALLE Layer sammeln und entfernen (außer TileLayer)
  const layersToRemove = [];
  map.eachLayer(function(layer) {
    if (!(layer instanceof L.TileLayer)) {
      layersToRemove.push(layer);
    }
  });
  
  // Layer entfernen
  layersToRemove.forEach(layer => {
    map.removeLayer(layer);
  });
}

// ===============================
// Dispatcher – erkennt Ansicht
// ===============================
function isTypenView() {
  return window.location.href.includes("_typen");
}

// ===============================
// Daten anzeigen
// ===============================
function displayGeoJson(features, mode) {
  if (!features || features.length === 0 || !map) return;

  // Sicherheitshalber nochmals alle Layer bereinigen
  clearGeoJsonLayers();

  // Sortiere nach importance für bessere Darstellung
  if (mode === "importance") {
    features.sort((a, b) => (a.properties.importance || 0) - (b.properties.importance || 0));
  }

  const markerFunction = createCircleMarkerDynamic(mode);

  const newLayer = L.geoJSON(features, {
    pointToLayer: markerFunction,
    onEachFeature: (feature, layer) => bindPopupEvents(feature, layer)
  });

  // Layer zur Map hinzufügen
  newLayer.addTo(map);
  
  // Layer zur Verwaltung hinzufügen
  geoJsonLayers.push(newLayer);
  
  // Map an die neuen Bounds anpassen
  if (newLayer.getBounds().isValid()) {
    map.fitBounds(newLayer.getBounds());
  }

  if (mode === "importance") {
    const maxImp = features.reduce((max, f) => Math.max(max, f.properties.importance || 0), 0);
    import('./filter_dauer.js').then(module => {
      module.createLegend(maxImp);
    });
  }
}



// ===============================
// Öffentliche Init-Funktion
// ===============================
export let viewInitialized = false;

export function initView() {
  if (viewInitialized) {
    console.warn("initView wurde bereits aufgerufen. Bereinige Map vor Neuinitialisierung.");
    clearMap(); // Vollständige Bereinigung vor Neuinitialisierung
    viewInitialized = false; // Reset für Neuinitialisierung
  }
  
  viewInitialized = true;
  
  // Map nur initialisieren wenn noch nicht vorhanden
  if (!map) {
    initializeMapLarge();
  } else {
    // Wenn Map bereits existiert, nur bereinigen
    clearMap();
  }

  const pathname = window.location.pathname.toLowerCase();
  let viewType = "gesamt"; // Standardansicht

  if (pathname.includes("schnitzler-und-ich")) {
    // Schnitzler-und-ich-Ansicht hat eigene Logik - nicht automatisch laden
    return;
  } else if (pathname.includes("gesamt_typen")) {
    viewType = "typen";
  } else if (pathname.includes("tag")) {
    // Tag-Ansicht hat eigene Logik - nicht automatisch laden
    return;
  } else if (pathname.includes("monat")) {
    // Monat-Ansicht hat eigene Logik - nicht automatisch laden
    return;
  } else if (pathname.includes("jahr")) {
    viewType = "jahr";
  } else if (pathname.includes("dekade")) {
    // Dekade-Ansicht hat eigene Logik - nicht automatisch laden
    return;
  } else if (pathname.includes("gesamt")) {
    viewType = "gesamt";
  }

  const geoJsonUrls = {
    gesamt: `${DATA_BASE_URL}/geojson/wienerschnitzler_distinctPlaces.geojson`,
    typen: `${DATA_BASE_URL}/geojson/wienerschnitzler_distinctPlaces.geojson`,
    jahr: `${DATA_BASE_URL}/geojson/1890.geojson`
  };

  const url = geoJsonUrls[viewType];

  fetch(url)
    .then(res => res.json())
    .then(data => {
      // Bereinige nochmals vor dem Hinzufügen neuer Daten
      clearMap();
      
      window.geoJsonData = data;
      const allFeatures = data.features;

      // Optional: falls Funktion undefiniert sein könnte, absichern
      if (document.getElementById('filter-time')) {
        import('./filter_jahre.js').then(module => {
          module.createFilterTime(allFeatures);
        });
      }

      if (viewType === "typen") {
        import('./script_gesamt_typen.js').then(module => {
          module.displayFilteredGeoJsonType();
        });
      } else if (viewType === "gesamt") {
        // Import displayFilteredGeoJsonImportance function
        import('./script_gesamt.js').then(module => {
          if (typeof module.displayFilteredGeoJsonImportance === "function") {
            module.displayFilteredGeoJsonImportance(map);
          }
        });
      } else {
        const onlyPoints = allFeatures.filter(feature => feature.geometry.type === "Point");
        displayGeoJson(onlyPoints);
      }
    })
    .catch(err => {
      console.error("Fehler beim Laden der GeoJSON-Daten:", err);
    });
}

export function addGeoJsonLayer(layer) {
  geoJsonLayers.push(layer);
}

export function createCircleMarkerDynamic(attributeName) {
  return function (feature, latlng) {
    const value = feature.properties?.[attributeName];

    let color = '#888';
    let radius = 3;

    if (attributeName === 'day') {
      // Sonderfall: "day" → immer roter Marker
      color = '#cc0000';
      radius = 5;

    } else if (attributeName === 'type') {
      const type = value || 'default';
      color = getColorByType(type);
      radius = 6;

    } else if (attributeName === 'importance') {
      const stayClass = getStayClass(value);
      return L.circleMarker(latlng, {
        radius: stayClass.radius,
        color: '#281900', // dunkler Rand, damit helle und überlappende Punkte erkennbar bleiben
        weight: 1,
        fillColor: stayClass.color,
        fillOpacity: 0.9
      });

    } else if (attributeName === 'month') {
      // Monatschattierungen in Blau - extrahiere Monat aus timestamp
      let month = 1; // Default
      if (feature.properties.timestamp && Array.isArray(feature.properties.timestamp)) {
        const firstDate = feature.properties.timestamp[0];
        if (firstDate) {
          month = parseInt(firstDate.split('-')[1], 10) || 1;
        }
      }
      const hue = 200; // Blau-Ton
      const lightness = 30 + (month / 12) * 40; // Von 30% bis 70%
      color = `hsl(${hue}, 80%, ${lightness}%)`;
      radius = 5;

    } else if (attributeName === 'year') {
      // Jahr als Grauverlauf (z. B. 1869–1931)
      const year = parseInt(value, 10);
      const minYear = 1869;
      const maxYear = 1931;
      const percent = (year - minYear) / (maxYear - minYear);
      const gray = Math.round(100 * percent);
      color = `hsl(0, 0%, ${gray}%)`; // Grau-Verlauf von hell zu dunkel
      radius = 5;

    } else if (attributeName === 'decade') {
      // Jahrzehnt: verschiedene feste Farben - extrahiere Jahr aus timestamp
      let decade = '1890'; // Default
      if (feature.properties.timestamp && Array.isArray(feature.properties.timestamp)) {
        const firstDate = feature.properties.timestamp[0];
        if (firstDate) {
          const year = parseInt(firstDate.split('-')[0], 10);
          decade = String(Math.floor(year / 10) * 10);
        }
      }
      const decadeColors = {
        '1870': '#8dd3c7',
        '1880': '#ffffb3',
        '1890': '#bebada',
        '1900': '#fb8072',
        '1910': '#80b1d3',
        '1920': '#fdb462',
        '1930': '#b3de69'
      };
      color = decadeColors[decade] || '#cccccc';
      radius = 5;
    }

    return L.circleMarker(latlng, {
      radius: radius,
      color: color,
      fillColor: color,
      fillOpacity: 1,
      weight: 2
    });
  };
}



export function bindPopupEvents(feature, layer) {
  if (feature.properties) {
    const popupContent = createPopupContent(feature);
    layer.bindPopup(popupContent, { maxWidth: 300 });
    
    // Popup beim Mouseover öffnen
    layer.on('mouseover', function() {
      this.openPopup();
    });
    
    // Es wird bewusst kein mouseout-Handler gesetzt, damit das Popup offen bleibt.
    
    // Falls noch nicht geschehen, einen globalen Klick-Handler an die Karte anhängen,
    // der alle offenen Popups schließt, wenn auf einen leeren Bereich geklickt wird.
    if (map && !map.hasCustomPopupClickHandler) {
      map.on('click', function() {
        map.closePopup();
      });
      // Flag setzen, damit der Handler nur einmal registriert wird
      map.hasCustomPopupClickHandler = true;
    }
  }
}

export function createPopupContent(feature) {
    const title = feature.properties.title || 'Kein Titel';
    const id = feature.properties.id || '#';
    const titleLink = `<a href="${localPage(id)}" target="_blank" class="text-decoration-none">${title}</a>`;

    // Hole die rohen Timestamps (können als Array oder als String vorliegen)
    const datesRaw = feature.properties.timestamp || [];
    let allDates = [];
    if (Array.isArray(datesRaw)) {
        allDates = datesRaw;
    } else if (typeof datesRaw === 'string') {
        allDates = [datesRaw];
    }

    // Nur Tage in den ausgewählten Jahren berücksichtigen
    const selectedYears = getSelectedYears();
    const yearFilterPresent = selectedYears !== null;
    const filteredDates = yearFilterPresent
        ? allDates.filter(date => selectedYears.has(date.substring(0, 4)))
        : allDates; // Standard: alle Tage werden genutzt

    // Anzahl der relevanten Aufenthaltstage (je nach Filter)
    const count = filteredDates.length;

    // Erstelle Links für die ersten 10 relevanten Tage
    let links = "";
    if (filteredDates.length > 0) {
        links = filteredDates.slice(0, 10)
            .map(date => `<a href="https://schnitzler-chronik.acdh.oeaw.ac.at/${date}.html" target="_blank">${date}</a>`)
            .join('<br>');
    }
    if (filteredDates.length > 10) {
        const remainingCount = filteredDates.length - 10;
        links += `<p style="text-align: right;">… <a href="${localPage(id)}">${remainingCount} weitere</a></p>`;
    }

    // Prüfe, ob "tag.html" in der URL enthalten ist
    const isTagPage = window.location.href.indexOf("tag.html") > -1;

    // Erstelle den anzuzeigenden Text (stayInfo)
    let stayInfo = "";
    if (isTagPage) {
        // Wenn "tag.html" in der URL steht, soll weder "Aufenthaltstag" noch Datum angezeigt werden.
        stayInfo = "";
    } else {
        if (yearFilterPresent) {
            if (selectedYears.size === 0) {
                // Es wurde ein Jahresfilter gesetzt, aber keine Jahre ausgewählt
                stayInfo = t('popup.no_stays') || 'Keine Aufenthalte ausgewählt.';
            } else {
                // Jahresfilter ist gesetzt → zeige nur die Anzahl, ohne Jahre aufzulisten
                stayInfo = (count === 1 ? (t('popup.one_day') || 'Ein Aufenthaltstag') : `${count} ${t('popup.days') || 'Aufenthaltstage'}`) + ":";
            }
            // Anschließend die (gefilterten) Tages-Links anhängen, sofern vorhanden:
            if (links) {
                stayInfo += "<br/>" + links;
            }
        } else {
            // Kein Jahresfilter → alle Tage berücksichtigen, wie bisher
            stayInfo = (count === 1 ? (t('popup.one_day') || 'Ein Aufenthaltstag') : `${count} ${t('popup.days') || 'Aufenthaltstage'}`) + ":<br/>" + links;
        }
    }

    const wikipediaLink = feature.properties.wikipedia
        ? `<a href="${feature.properties.wikipedia}" target="_blank" class="text-dark me-2" title="Wikipedia"><i class="bi bi-wikipedia"></i></a>`
        : '';

    const wiengeschichtewikiLink = feature.properties.wiengeschichtewiki
        ? `<a href="${feature.properties.wiengeschichtewiki}" target="_blank" class="me-2" title="Wien Geschichte Wiki"><img src="../images/Wien_Geschichte_Wiki_Logo.png" alt="Wien Geschichte Wiki" style="height: 20px; width: auto;"></a>`
        : '';

    let wohnortContent = '';
    if (feature.properties.wohnort && Array.isArray(feature.properties.wohnort)) {
        const wohnortListItems = feature.properties.wohnort
            .map(person => `<li><a href="https://pmb.acdh.oeaw.ac.at/entity/${person.p_id.replace(/^#/, '')}/" target="_blank">${person.p_name}</a></li>`)
            .join('');
        wohnortContent = `<p class="m-0 mt-3">Wohnort von:<br/><ul style="padding-left: 20px;">${wohnortListItems}</ul></p>`;
    }

    let arbeitsortContent = '';
    if (feature.properties.arbeitsort && Array.isArray(feature.properties.arbeitsort)) {
        const arbeitsortListItems = feature.properties.arbeitsort
            .map(person => `<li><a href="https://pmb.acdh.oeaw.ac.at/entity/${person.p_id.replace(/^#/, '')}/" target="_blank">${person.p_name}</a></li>`)
            .join('');
        arbeitsortContent = `<p class="m-0 mt-3">Arbeitsort von:<br/><ul style="padding-left: 20px;">${arbeitsortListItems}</ul></p>`;
    }

    return `
    <div class="rounded" style="font-family: Arial, sans-serif;">
    <div class="m-0 mb-2" style="font-size: 1.25rem; font-weight: 500;">${titleLink}</div>
    <p class="m-0">${stayInfo}</p>
    ${wohnortContent}
    ${arbeitsortContent}
    <p class="m-0 mt-3 d-flex align-items-center">
        ${wikipediaLink}
        ${wiengeschichtewikiLink}
    </p>
</div>`;
}

export function populateLocationDropdown(features) {
    const params = new URLSearchParams(window.location.search);
    // Lese auch hier die Filtergrenzen für importance aus der URL
    const minImp = params.has("min") ? Number(params.get("min")) : 0;
    const maxImp = params.has("max") ? Number(params.get("max")) : Infinity;

    const locationSelect = document.getElementById('location-select');
    if (!locationSelect) {
        return;
    }
    // Dropdown leeren, bisherige Auswahl merken
    const previousValue = locationSelect.value;
    locationSelect.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = t('location.choose') || 'Wähle einen Ort';
    locationSelect.appendChild(placeholder);

    // Definiere die gewünschte Reihenfolge für bestimmte Bezirke (Beispiele: Wien, I., II. usw.)
    const forcedOrder = {
        "wien": 0,
        "i., innere stadt": 1,
        "ii., leopoldstadt": 2,
        "iii., landstraße": 3,
        "iv., wieden": 4,
        "v., margareten": 5,
        "vi., mariahilf": 6,
        "vii., neubau": 7,
        "viii., josefstadt": 8,
        "ix., alsergrund": 9,
        "x., favoriten": 10,
        "xi., simmering": 11,
        "xii., meidling": 12,
        "xiii., hietzing": 13,
        "xiv., penzing": 14,
        "xv., rudolfsheim-fünfhaus": 15,
        "xvi., ottakring": 16,
        "xvii., hernals": 17,
        "xviii., währing": 18,
        "xix., döbling": 19,
        "xx., brigittenau": 20,
        "xxi., floridsdorf": 21,
        "xxii., donaustadt": 22,
        "xxiii., liesing": 23
    };

    // Filtere und sortiere die Features anhand vorhandener Eigenschaften, passender Abkürzungen
    // und des importance-Werts (nur Features im gewünschten Bereich werden übernommen)
    const sortedFeatures = features
        .filter(feature => {
            return feature.properties &&
                   feature.properties.title &&
                   feature.properties.abbr &&
                   (feature.properties.abbr.startsWith('BSO') ||
                    feature.properties.abbr.startsWith('P.') ||
                    feature.properties.abbr.startsWith('A.')) &&
                   ((feature.properties.importance || 0) >= minImp && (feature.properties.importance || 0) <= maxImp);
        })
        .sort((a, b) => {
            const titleA = a.properties.title.toLowerCase();
            const titleB = b.properties.title.toLowerCase();

            const orderA = forcedOrder.hasOwnProperty(titleA) ? forcedOrder[titleA] : 100;
            const orderB = forcedOrder.hasOwnProperty(titleB) ? forcedOrder[titleB] : 100;

            if (orderA !== orderB) {
                return orderA - orderB;
            } else {
                return titleA.localeCompare(titleB);
            }
        });

    // Füge die sortierten Optionen zum Dropdown hinzu
    sortedFeatures.forEach(feature => {
        const option = document.createElement('option');
        // Kopie des Koordinaten-Arrays erstellen, bevor reverse aufgerufen wird ([lon, lat] -> [lat, lon])
        const coords = feature.geometry.coordinates.slice().reverse();
        option.value = coords.join(',');
        option.textContent = feature.properties.title;
        option.selected = option.value === previousValue;
        locationSelect.appendChild(option);
    });
}

// Falls ein Dropdown-Element mit der ID "location-select" existiert,
// füge den Event-Listener für die Änderung des Dropdowns hinzu.
document.addEventListener('DOMContentLoaded', function () {
    const locationSelect = document.getElementById('location-select');
    if (!locationSelect) {
        return;
    }

    locationSelect.addEventListener('change', function () {
        if (!this.value) return;
        // Erwartet wird ein Wert im Format "lat,lon"
        const [lat, lon] = this.value.split(',').map(Number);
        map.setView([lat, lon], 14);
    });
});

// Stufen für die Zahl der Aufenthaltstage: eine Farbe von hell nach dunkel, dazu wachsende Punkte
export const stayClasses = [
    { min: 1, color: '#CF9F33', radius: 4 },
    { min: 2, color: '#B28422', radius: 5 },
    { min: 5, color: '#956B14', radius: 6 },
    { min: 20, color: '#78530B', radius: 7.5 },
    { min: 100, color: '#5C3E05', radius: 9 },
    { min: 500, color: '#412A02', radius: 11 },
    { min: 2000, color: '#281900', radius: 13 }
];

/** Stufe, zu der eine Zahl von Aufenthaltstagen gehört */
export function getStayClass(days) {
    return stayClasses.findLast(stayClass => (days || 0) >= stayClass.min) || stayClasses[0];
}

/** Beschriftung einer Stufe, z. B. "5–19" */
export function stayClassLabel(stayClass) {
    const format = n => n.toLocaleString(document.documentElement.lang === 'en' ? 'en-GB' : 'de-DE');
    const next = stayClasses[stayClasses.indexOf(stayClass) + 1];
    if (!next) return `${t('legend.from') || 'ab'} ${format(stayClass.min)}`;
    return next.min - 1 === stayClass.min
        ? format(stayClass.min)
        : `${format(stayClass.min)}–${format(next.min - 1)}`;
}

// Farbpalette für verschiedene Typen
const typeColorMap = {};
const typePalette = [
    '#FFA500', '#FF7F50', '#ff5a64', '#FF4500', '#FF0000', '#FF1493',
    '#FF69B4', '#FF00FF', '#aaaafa', '#8A2BE2', '#9400D3', '#49274b',
    '#8B008B', '#800080', '#4B0082', '#73cee5', '#0000FF', '#0000CD',
    '#00008B', '#000080', '#191970', '#82d282', '#228B22', '#2E8B57',
    '#006400', '#556B2F'
];

export function getColorByType(type) {
    if (!typeColorMap[type]) {
        typeColorMap[type] = typePalette[Object.keys(typeColorMap).length % typePalette.length];
    }
    return typeColorMap[type];
}

// ===============================
// Hilfsfunktion für Seiten-Navigation
// ===============================
export function resetMapForNewPage() {
  if (map) {
    clearMap();
    viewInitialized = false;
  }
}

