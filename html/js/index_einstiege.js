// Startseite: Datumswahl und "Heute vor … Jahren"
(() => {
  const isEnglish = document.documentElement.lang === 'en';
  const suffix = isEnglish ? '-en' : '';

  const form = document.getElementById('day-form');
  form?.addEventListener('submit', event => {
    event.preventDefault();
    const day = form.elements.day.value;
    if (day) window.location.href = `tag${suffix}.html#${day}`;
  });

  // Die untersten Orte der Hierarchie sind die genauesten (Café statt Bezirk)
  function mostSpecificPlaces(places) {
    return (places || []).flatMap(place =>
      place.children && place.children.length ? mostSpecificPlaces(place.children) : [place]);
  }

  function showDay(container, iso, yearsAgo, places) {
    const date = new Date(`${iso}T00:00:00Z`).toLocaleDateString(isEnglish ? 'en-GB' : 'de-AT',
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    container.querySelector('[data-title]').textContent = isEnglish
      ? `${yearsAgo} years ago today`
      : `Heute vor ${yearsAgo} Jahren`;

    const list = container.querySelector('[data-places]');
    const shown = places.slice(0, 4);
    shown.forEach((place, i) => {
      if (i > 0) list.append(', ');
      const link = document.createElement('a');
      link.href = `${place.id}${suffix}.html`;
      link.textContent = place.name;
      list.append(link);
    });
    const rest = places.length - shown.length;
    if (rest > 0) {
      list.append(isEnglish ? ` and ${rest} more` : ` und ${rest} ${rest === 1 ? 'weiterer Ort' : 'weitere Orte'}`);
    }

    const more = container.querySelector('[data-day-link]');
    more.href = `tag${suffix}.html#${iso}`;
    more.textContent = isEnglish ? `Map for ${date}` : `Karte zu ${date}`;
    container.hidden = false;
  }

  async function today() {
    const container = document.getElementById('on-this-day');
    if (!container) return;
    const now = new Date();
    const monthDay = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    // Ab 1890 ist fast jeder Tag belegt; bei Lücken (oder am 29. Februar) das nächste Jahr versuchen
    const years = Array.from({ length: 41 }, (_, i) => 1890 + i).sort(() => Math.random() - 0.5);
    for (const year of years.slice(0, 12)) {
      const iso = `${year}-${monthDay}`;
      try {
        const response = await fetch(`geojson/${iso}.geojson`);
        if (!response.ok) continue;
        const data = await response.json();
        // Ein Ort kann mehreren übergeordneten Orten zugeordnet sein
        const places = [...new Map(mostSpecificPlaces(data.hierarchy).map(place => [place.id, place])).values()];
        if (!places.length) continue;
        showDay(container, iso, now.getFullYear() - year, places);
        return;
      } catch (error) {
        console.error('Heute vor … Jahren:', error);
        return;
      }
    }
  }
  today();
})();
