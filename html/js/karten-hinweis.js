// Hinweis auf der Karte, wenn für einen Zeitraum keine Orte verzeichnet sind.
// Anders als alert() unterbricht er weder das Blättern noch das Abspielen.
const text = document.documentElement.lang === 'en'
  ? 'No places recorded for this period.'
  : 'Für diesen Zeitraum sind keine Aufenthaltsorte verzeichnet.';

export function showNoDataNotice(visible) {
  const container = document.getElementById('map-large');
  if (!container) return;

  let notice = container.querySelector('.map-notice');
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'map-notice';
    notice.setAttribute('role', 'status');
    container.append(notice);
  }
  notice.textContent = visible ? text : '';
}
