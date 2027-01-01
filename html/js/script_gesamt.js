import { initView, clearGeoJsonLayers, createCircleMarkerDynamic, bindPopupEvents, populateLocationDropdown, geoJsonLayers, getStayClass, showStartRegion } from './fuer-alle-karten.js';
import { createFilterTime } from './filter_jahre.js';
import { createLegend, getSelectedStayClasses } from './filter_dauer.js';
import { getSelectedYears } from './jahre-url.js';

document.addEventListener('DOMContentLoaded', initView);

export function displayFilteredGeoJsonImportance(map) {
    if (!window.geoJsonData || !window.geoJsonData.features) {
        console.warn("GeoJSON-Daten nicht geladen.");
        return;
    }

    let features = window.geoJsonData.features;

    createFilterTime(features);
    createLegend();
    showStartRegion();

    // Jahre: mindestens ein Aufenthaltstag im ausgewählten Zeitraum
    const selectedYears = getSelectedYears();
    if (selectedYears !== null) {
        features = features.filter(feature =>
            [].concat(feature.properties.timestamp || []).some(date => selectedYears.has(date.substring(0, 4)))
        );
    }
    populateLocationDropdown(features);

    // Häufigkeit (Legende)
    const selectedClasses = getSelectedStayClasses();
    features = features.filter(feature => selectedClasses.has(getStayClass(feature.properties.importance).min));

    clearGeoJsonLayers();
    if (features.length === 0) return;

    // Häufig besuchte Orte zuletzt zeichnen, damit sie oben liegen
    features = [...features].sort((a, b) => (a.properties.importance || 0) - (b.properties.importance || 0));

    const newLayer = L.geoJSON(features, {
        pointToLayer: createCircleMarkerDynamic("importance"),
        onEachFeature: bindPopupEvents
    }).addTo(map);
    geoJsonLayers.push(newLayer);
}
