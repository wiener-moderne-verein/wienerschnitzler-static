// Jahresauswahl im URL-Parameter "years".
// Erlaubt sind Zeiträume ("1890-1900"), einzelne Jahre ("1890_1895") und "0" für keine Auswahl.

/**
 * @returns {Set<string>|null} ausgewählte Jahre; null, wenn kein Filter gesetzt ist
 */
export function getSelectedYears() {
  const param = new URLSearchParams(window.location.search).get('years');
  if (!param) return null;

  const years = new Set();
  param.split('_').forEach(part => {
    const match = part.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!match) return;
    const from = Number(match[1]);
    const to = Number(match[2] || match[1]);
    for (let year = from; year <= to; year++) years.add(String(year));
  });
  return years;
}

/** Schreibt einen Zeitraum in die URL; ohne Argumente wird der Filter entfernt. */
export function setYearRange(from, to) {
  const url = new URL(window.location);
  if (from === undefined) {
    url.searchParams.delete('years');
  } else {
    url.searchParams.set('years', from === to ? String(from) : `${from}-${to}`);
  }
  window.history.replaceState({}, '', url);
}
