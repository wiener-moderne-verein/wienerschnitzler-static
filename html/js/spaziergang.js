// Karte eines Spaziergangs. Die Stationen stehen im HTML (Liste .walk-stops).
import { initializeMapLarge, map } from './fuer-alle-karten.js';
import { showPlaces } from './historische-karten.js';

const stops = [...document.querySelectorAll('.walk-stop')].map((element, index) => ({
  element,
  number: index + 1,
  name: element.querySelector('h2 a').textContent.trim(),
  position: [Number(element.dataset.lat), Number(element.dataset.lng)]
}));

function select(stop) {
  stops.forEach(other => {
    const active = other === stop;
    other.element.classList.toggle('active', active);
    other.marker.getElement().classList.toggle('active', active);
    other.marker.setZIndexOffset(active ? 1000 : 0);
  });
}

// Nebeneinander scrollt nur die Liste; auf schmalen Bildschirmen die ganze Seite
function scrollToStop({ element }) {
  const list = element.parentElement;
  if (list.scrollHeight > list.clientHeight + 1) {
    list.scrollTo({ top: element.offsetTop - list.offsetTop, behavior: 'smooth' });
  } else {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

initializeMapLarge();

const positions = stops.map(stop => stop.position);
L.polyline(positions, { color: '#6F5106', weight: 3, dashArray: '6 8', interactive: false }).addTo(map);

stops.forEach(stop => {
  stop.marker = L.marker(stop.position, {
    icon: L.divIcon({ className: 'walk-marker', html: String(stop.number), iconSize: [30, 30] }),
    title: `${stop.number}. ${stop.name}`,
    alt: `${stop.number}. ${stop.name}`
  }).addTo(map);
  stop.marker.on('click', () => {
    select(stop);
    scrollToStop(stop);
  });

  const button = stop.element.querySelector('[data-show-on-map]');
  button.hidden = false;
  button.addEventListener('click', () => {
    select(stop);
    map.setView(stop.position, 17);
    map.getContainer().scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
});

showPlaces(map, L.latLngBounds(positions).pad(0.08));
