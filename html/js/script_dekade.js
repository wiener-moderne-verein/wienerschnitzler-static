import { map, createCircleMarkerDynamic, bindPopupEvents, clearGeoJsonLayers, geoJsonLayers, initializeMapLarge } from './fuer-alle-karten.js';
import { setupLineToggleControl } from './linie-anzeigen.js';
import { createStaticLegend } from './legend_static.js';
import { DATA_BASE_URL } from './config.js';
import { setupPlayback } from './abspielen.js';
import { showPlaces } from './historische-karten.js';

// Array zur Verwaltung der Punkt-Layer
let lineLayer; 
let lineRequestId = 0; // Laufende Nummer, um verspätete Antworten zu erkennen

// Funktion zum Laden der Punktdaten basierend auf einer Dekade
let latestRequest = 0; // Antworten auf ältere Anfragen werden verworfen

function loadGeoJsonByDecade(decade) {
    const request = ++latestRequest;
    const startYear = decade;
    const endYear = parseInt(decade, 10) + 9;
    const url = `${DATA_BASE_URL}/geojson/${encodeURIComponent(startYear)}-${encodeURIComponent(endYear)}.geojson`;

    clearGeoJsonLayers();

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`GeoJSON für die Dekade ${startYear}-${endYear} nicht gefunden.`);
            }
            return response.json();
        })
        .then(data => {
            if (request !== latestRequest) return;
            // 🔁 Features nach importance aufsteigend sortieren (weniger wichtig zuerst)
            data.features.sort((a, b) => {
                const impA = a.properties?.importance ?? 0;
                const impB = b.properties?.importance ?? 0;
                return impA - impB;
            });

            const newLayer = L.geoJSON(data, {
                pointToLayer: createCircleMarkerDynamic("importance"),
                onEachFeature: function (feature, layer) {
                    bindPopupEvents(feature, layer);
                }
            }).addTo(map);

            geoJsonLayers.push(newLayer);

            if (newLayer.getLayers().length > 0) {
                showPlaces(map, newLayer.getBounds());
            } else {
                console.warn('Keine gültigen Features gefunden.');
            }

            // Maximalwert der Wichtigkeit ermitteln
            const maxImportance = Math.max(
                0,
                ...data.features.map(feature => feature.properties.importance || 0)
            );
            createStaticLegend(maxImportance);
        })
        .catch(error => {
            console.error('Fehler beim Laden des GeoJSON:', error);
            clearGeoJsonLayers();
        });
}


// Neue Funktion: Laden des Linien-Layers für die Dekade
function loadLineGeoJsonByDecade(decade) {
  // Entferne eventuell vorhandenen Linien-Layer
  if (lineLayer && map.hasLayer(lineLayer)) {
    map.removeLayer(lineLayer);
    lineLayer = null;
  }
  
  const url = `${DATA_BASE_URL}/geojson/l_decades.geojson`;
  const requestId = ++lineRequestId;
  
  fetch(url)
    .then(response => {
      if (!response.ok) {
        throw new Error("Fehler beim Laden der Dekaden-Linien GeoJSON");
      }
      return response.json();
    })
    .then(data => {
      // Inzwischen wurde neu geladen: verspätete Antwort verwerfen
      if (requestId !== lineRequestId) return;

      // Filtere Features, deren Property "decade" mit dem gewünschten Wert beginnt
      const filteredFeatures = data.features.filter(feature =>
        feature.properties &&
        feature.properties.decade &&
        feature.properties.decade.startsWith(decade)
      );
      
      // Erstelle den neuen Linien-Layer
      lineLayer = L.geoJSON(filteredFeatures, {
        style: {
          color: '#82D282',
          weight: 2
        },
        onEachFeature: function (feature, layer) {
          if (feature.properties) {
            const popupContent = `Dekade: ${feature.properties.decade}`;
            layer.bindPopup(popupContent);
          }
        }
      });
      
      // Prüfe den Toggle-Zustand und füge ggf. den Layer der Karte hinzu
      const lineToggle = document.getElementById('lineToggle');
      if (lineToggle.checked) {
        lineLayer.addTo(map);
        lineLayer.bringToBack();
      }
      
      // Richte den Toggle-Listener ein (dabei wird der Button zuvor "bereinigt")
      setupLineToggleControl(lineLayer, lineToggle.checked);
    })
    .catch(error => {
      console.error("Fehler beim Laden der Dekaden-Linien:", error);
      if (lineLayer && map.hasLayer(lineLayer)) {
        map.removeLayer(lineLayer);
      }
    });
}

// Funktion zur Aktualisierung des URL-Parameters "l" (optional)
function updateLineUrlParam(state) {
  const params = new URLSearchParams(window.location.search);
  if (state === 'off') {
    params.set('l', 'off');
  } else {
    params.delete('l');
  }
  const newUrl = window.location.pathname + '?' + params.toString() + window.location.hash;
  window.history.replaceState({}, '', newUrl);
}

// --- Funktionen zum Aktualisieren des URL-Fragments, Lesen und Ändern der Dekade ---

function updateUrlFragment(decade) {
    if (window.location.hash.substring(1) !== decade) {
        window.location.hash = decade;
    }
}

function getDecadeFromUrl() {
    const hash = window.location.hash;
    return hash ? hash.substring(1) : null;
}

// Diese Funktion setzt den Dropdown-Wert, aktualisiert das URL-Fragment,
// und entfernt den vorhandenen Linien-Layer, bevor die neuen GeoJSON-Daten geladen werden.
// Ob der Switch (lineToggle) ein- oder ausgeschaltet ist, bleibt beim Blättern erhalten.
function setDecadeAndLoad(decade) {
    const decadeNum = parseInt(decade, 10);
    if (isNaN(decadeNum) || decadeNum < 1861 || decadeNum > 1921) {
        console.warn(`Ungültige Dekade: ${decade}`);
        return;
    }

    document.getElementById('decade-input').value = decade;
    updateUrlFragment(decade);

    if (lineLayer && map.hasLayer(lineLayer)) {
        map.removeLayer(lineLayer);
        lineLayer = null;
    }

    loadGeoJsonByDecade(decade);
    loadLineGeoJsonByDecade(decade);
}

function changeDecadeByYears(currentDecade, years) {
    const startYear = parseInt(currentDecade, 10);
    const newStartYear = startYear + (years * 10);

    // Nur Dekaden zwischen 1861 und 1921 erlauben
    if (newStartYear < 1861 || newStartYear > 1921) {
        return currentDecade; // Keine Änderung
    }

    return newStartYear.toString();
}

// Fülle das Dropdown-Menü mit Dekaden
function populateDecadeDropdown() {
    const selectElement = document.getElementById('decade-input'); // ID muss stimmen
    // Beispiel: Von 1861 bis 1930 in 10-Jahres-Schritten
    for (let year = 1861; year <= 1930; year += 10) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = `${year}-${year + 9}`;
        selectElement.appendChild(option);
    }
}

// Nur Map initialisieren, ohne automatische Datenladung
if (!map) {
  initializeMapLarge();
}

// Eventlistener für das Dekadeneingabefeld (Dropdown)
document.getElementById('decade-input').addEventListener('change', function () {
    const decade = this.value;
    if (decade) {
        setDecadeAndLoad(decade);
    }
});

// Eventlistener für "Vorherige Dekade"-Button
document.getElementById('prev-decade').addEventListener('click', function () {
    const selectEl = document.getElementById('decade-input');
    const currentDecade = selectEl.value;
    const newDecade = changeDecadeByYears(currentDecade, -1);
    setDecadeAndLoad(newDecade);
});

// Eventlistener für "Nächste Dekade"-Button
document.getElementById('next-decade').addEventListener('click', function () {
    const selectEl = document.getElementById('decade-input');
    const currentDecade = selectEl.value;
    const newDecade = changeDecadeByYears(currentDecade, 1);
    setDecadeAndLoad(newDecade);
});

// Überwache Änderungen am URL-Fragment
window.addEventListener('hashchange', function () {
    const decade = getDecadeFromUrl();
    // Nach Blättern oder Auswahl ist die Dekade bereits geladen
    if (decade && decade !== document.getElementById('decade-input').value) {
        setDecadeAndLoad(decade);
    }
});

// Fülle das Dropdown mit Dekaden
populateDecadeDropdown();

// Initialisiere mit der Dekade aus der URL oder einem Standardwert (z. B. "1891")
const initialDecade = getDecadeFromUrl() || '1891';
setDecadeAndLoad(initialDecade);

setupPlayback('next-decade', 3500);
