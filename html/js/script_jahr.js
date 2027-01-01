import { map, createCircleMarkerDynamic, bindPopupEvents, clearGeoJsonLayers, geoJsonLayers, initializeMapLarge } from './fuer-alle-karten.js';
import { setupLineToggleControl, updateLineUrlParam } from './linie-anzeigen.js';
import { createStaticLegend } from './legend_static.js';
import { DATA_BASE_URL } from './config.js';
import { setupPlayback } from './abspielen.js';
import { showPlaces } from './historische-karten.js';
import { showNoDataNotice } from './karten-hinweis.js';

// Globale Variablen und Funktionen
let lineLayer =[]; // Für den Linien-Layer



// --- NEU: Konstanten für den Jahresbereich ---
const startYear = 1869;
const endYear = 1931;

// Funktion, um das Fragment in der URL zu aktualisieren
function updateUrlFragment(year) {
    // Stelle sicher, dass year ein String ist für den Vergleich
    const yearStr = String(year);
    if (window.location.hash.substring(1) !== yearStr) {
        window.location.hash = yearStr;
    }
}

// Funktion, um das Jahr aus der URL zu lesen
function getYearFromUrl() {
    const hash = window.location.hash;
    // Gibt den Hash-Wert ohne # zurück, oder null
    return hash ? hash.substring(1) : null;
}

// Funktion zum Laden von GeoJSON basierend auf einem Jahr
let requestedYear = null; // zuletzt angefordertes Jahr; verspätete Antworten werden verworfen

function loadGeoJsonByYear(year) {
    requestedYear = year;
    showNoDataNotice(false);
    const url = `${DATA_BASE_URL}/geojson/${year}.geojson`;

    clearGeoJsonLayers(); // Vorherige Layer entfernen

    fetch(url)
        .then(response => {
            if (!response.ok) {
                if (year === requestedYear) showNoDataNotice(true);
                throw new Error(`GeoJSON für ${year} nicht gefunden.`);
            }
            return response.json();
        })
        .then(data => {
            if (year !== requestedYear) return;
            if (!data.features || data.features.length === 0) {
                console.warn(`Keine gültigen Features für ${year} gefunden.`);
                showNoDataNotice(true);
                return;
            }

            // --- 🔁 NEU: Features nach importance sortieren (niedrig -> hoch) ---
            data.features.sort((a, b) => {
                const impA = a.properties?.importance || 0;
                const impB = b.properties?.importance || 0;
                return impA - impB; // zuerst weniger wichtige
            });

            // --- NEU: Layer mit sortierten Features erstellen ---
            const newLayer = L.geoJSON(data, {
             pointToLayer: createCircleMarkerDynamic("importance"),
            onEachFeature: function (feature, layer) {
              if (typeof bindPopupEvents === 'function') {
                   bindPopupEvents(feature, layer);
                 }
              }
        }).addTo(map);

            geoJsonLayers.push(newLayer);

            if (newLayer.getLayers().length > 0) {
                showPlaces(map, newLayer.getBounds());
            }

            // Maximalen Wert für die Wichtigkeit bestimmen
            const maxImportance = Math.max(
                0,
                ...data.features.map(f => f.properties?.importance || 0)
            );

            if (typeof createStaticLegend === 'function') {
                createStaticLegend(maxImportance);
            }
        })
        .catch(error => {
            console.error('Fehler beim Laden oder Verarbeiten von GeoJSON:', error);
            clearGeoJsonLayers(); // Aufräumen
        });
}


// Laden des Linien-Layers für das ausgewählte Jahr
function loadLineGeoJsonByYear(year) {
    const url = `${DATA_BASE_URL}/geojson/l_years.geojson`;

    // Entferne vorhandenen Linien-Layer sicher
    if (lineLayer && map.hasLayer(lineLayer)) {
        map.removeLayer(lineLayer);
    }
    lineLayer = null; // Zurücksetzen

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Line GeoJSON nicht gefunden.`); // Generische Fehlermeldung
            }
            return response.json();
        })
        .then(data => {
            // Filtere Features sicher und mit String-Vergleich
            const yearStr = String(year);
            const filteredFeatures = data.features.filter(feature =>
                feature.properties && String(feature.properties.year) === yearStr
            );

            // console.log("Gefilterte Linien-Features für Jahr", year, filteredFeatures);

             if (filteredFeatures.length === 0) {
                 console.log(`Keine Linien-Features für Jahr ${year} gefunden.`);
                 // Optional: Toggle deaktivieren
                 const lineToggle = document.getElementById('lineToggle');
                 if (lineToggle) lineToggle.disabled = true;
                 return; // Beenden
             }

              // Optional: Toggle aktivieren, falls er deaktiviert war
              const lineToggle = document.getElementById('lineToggle');
              if (lineToggle) lineToggle.disabled = false;


            // Erstelle den Linien-Layer
            lineLayer = L.geoJSON(filteredFeatures, {
                style: {
                    color: '#FF5A64',
                    weight: 2
                },
                onEachFeature: function(feature, layer) {
                    if (feature.properties && typeof layer.bindPopup === 'function') {
                        const popupContent = `Jahr: ${feature.properties.year}`;
                        layer.bindPopup(popupContent);
                    }
                }
            });

            // Layer nur hinzufügen, wenn Toggle aktiv ist
            if (lineToggle && lineToggle.checked) {
                 if (lineLayer) {
                     lineLayer.addTo(map);
                     lineLayer.bringToBack();
                 }
            }

            // Stelle sicher, dass setupLineToggleControl existiert und rufe es auf
             if (typeof setupLineToggleControl === 'function') {
                 setupLineToggleControl(lineLayer); // Übergibt den *neuen* lineLayer
             }
        })
        .catch(error => {
            console.error("Error loading line GeoJSON:", error);
            if (lineLayer && map.hasLayer(lineLayer)) {
                map.removeLayer(lineLayer);
            }
             lineLayer = null;
             // Optional: Toggle deaktivieren bei Fehler
             const lineToggle = document.getElementById('lineToggle');
             if (lineToggle) lineToggle.disabled = true;
        });
}

function setYearAndLoad(year) {
    const yearSelect = document.getElementById('date-input');
    // Konvertiere zu Nummer für Vergleiche, zu String für's Setzen
    const yearNum = parseInt(String(year), 10);
    const yearStr = String(yearNum); // Bereinigter String

    // Prüfen, ob das Jahr im gültigen Bereich ist
    if (isNaN(yearNum) || yearNum < startYear || yearNum > endYear) {
         console.warn(`Ungültiges Jahr ${year} wird ignoriert oder auf Standard gesetzt.`);
         // Fallback auf das erste Jahr oder einen Standardwert
         const fallbackYear = yearSelect.options[0]?.value || startYear;
         yearSelect.value = String(fallbackYear);
         alert(`Das angeforderte Jahr ${year} ist ungültig. Zeige ${yearSelect.value}.`);
         // Nur Map initialisieren, ohne automatische Datenladung
         if (!map) {
           initializeMapLarge();
         }
         setYearAndLoad(yearSelect.value);
         return; // Wichtig: Beende die aktuelle Ausführung
    }

    // Setze den Wert im Dropdown (als String!)
    yearSelect.value = yearStr;

    // Aktualisiere URL
    updateUrlFragment(yearStr);

    // Linien-Layer und Toggle zurücksetzen (Logik bleibt gleich)
    if (lineLayer && map.hasLayer(lineLayer)) {
        map.removeLayer(lineLayer);
        lineLayer = null;
    }
    const lineToggle = document.getElementById('lineToggle');
    if (lineToggle) {
         // Status des Toggles nicht ändern, nur den zugehörigen Layer entfernen
        // lineToggle.checked = false; // Entfernt, Status bleibt erhalten
        const lineToggleIcon = document.getElementById('lineToggleIcon');
        if (lineToggleIcon) {
            // lineToggleIcon.innerHTML = ''; // Optional: Icon-Reset
        }
    }

    // Lade die GeoJSON-Daten für Punkte und Linien neu
    loadGeoJsonByYear(yearStr);
    loadLineGeoJsonByYear(yearStr); // Wird den Layer nur hinzufügen, wenn Toggle aktiv ist

     // Optional: Buttons deaktivieren, wenn an den Grenzen
     const prevYearButton = document.getElementById('prev-year');
     const nextYearButton = document.getElementById('next-year');
     if (prevYearButton) prevYearButton.disabled = (yearNum <= startYear);
     if (nextYearButton) nextYearButton.disabled = (yearNum >= endYear);
}


// Event-Listener und Initialisierung
document.addEventListener('DOMContentLoaded', () => {

    // Referenzen zu den Steuerelementen
    const yearSelect = document.getElementById('date-input'); // Das SELECT-Element
    const prevYearButton = document.getElementById('prev-year');
    const nextYearButton = document.getElementById('next-year');

    // --- NEU: Dropdown mit Jahren befüllen ---
    yearSelect.innerHTML = ''; // Sicherstellen, dass es leer ist
    for (let y = startYear; y <= endYear; y++) {
        const option = document.createElement('option');
        option.value = y;
        option.textContent = y;
        yearSelect.appendChild(option);
    }

    // --- ANGEPASSTE Eventlistener ---

    // Eventlistener für das Jahres-Dropdown (SELECT)
    yearSelect.addEventListener('change', function () {
        // Der Wert des Selects ist bereits der String des Jahres
        setYearAndLoad(this.value);
    });

    // Eventlistener für "vorheriges Jahr"
    prevYearButton.addEventListener('click', () => {
         // Lese Wert aus dem SELECT
        const currentYear = parseInt(yearSelect.value, 10);
        if (!isNaN(currentYear)) {
             setYearAndLoad(currentYear - 1); // setYearAndLoad prüft die Grenzen
        }
    });

    // Eventlistener für "nächstes Jahr"
    nextYearButton.addEventListener('click', () => {
         // Lese Wert aus dem SELECT
        const currentYear = parseInt(yearSelect.value, 10);
        if (!isNaN(currentYear)) {
             setYearAndLoad(currentYear + 1); // setYearAndLoad prüft die Grenzen
        }
    });

    // Überwache Änderungen am URL-Fragment
    window.addEventListener('hashchange', function () {
         const yearFromHash = getYearFromUrl();
         const currentSelectedYear = yearSelect.value;
         // Nur neu laden, wenn der Hash sich geändert hat UND vom aktuell ausgewählten abweicht
         if (yearFromHash && yearFromHash !== currentSelectedYear) {
            setYearAndLoad(yearFromHash);
         }
    });

    // --- Initialisierung ---
    // Initialisiere die Karte ZUERST
    if (!map) {
        initializeMapLarge();
    }

    // Dann initialisiere die Karte mit dem Jahr aus der URL oder einem Standardwert
    const initialYear = getYearFromUrl() || '1890'; // Dein Standardjahr
    setYearAndLoad(initialYear); // Setzt Dropdown-Wert, lädt Daten, prüft Grenzen

    // Initialisiere Line-Toggle-Logik (falls vorhanden und benötigt)
     if (typeof initLineToggleControl === 'function') {
         initLineToggleControl(); // Eventuell anpassen, falls es auf activeLineLayer basiert
     } else if (typeof setupLineToggleControl === 'function') {
         // Eventuell initiale Einrichtung hier, falls nicht in loadLineGeoJsonByYear
         // setupLineToggleControl(null); // Initial ohne Layer?
     }


});

setupPlayback('next-year', 3500);
