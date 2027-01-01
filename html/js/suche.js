// Suche nach Orten, ihren Bewohner:innen und Daten. Versorgt alle Formulare mit
// [data-place-search]; der Index wird erst geladen, wenn jemand das Feld benutzt.
(() => {
  const isEnglish = document.documentElement.lang === 'en';
  const suffix = isEnglish ? '-en' : '';
  const locale = isEnglish ? 'en-GB' : 'de-DE';
  const MAX_RESULTS = 8;
  const FIRST_YEAR = 1862;
  const LAST_YEAR = 1931;
  const FIRST_DAY = '1862-05-15';
  const LAST_DAY = '1931-10-21';

  const text = isEnglish ? {
    day: 'Day', month: 'Month', year: 'Year', oneDay: '1 day of stay', days: 'days of stay',
    people: 'Residence or workplace of', none: 'No results.', loading: 'Loading …',
    error: 'The search could not be loaded.', results: n => (n === 1 ? '1 result' : `${n} results`),
    more: n => `${n} more results. Add another word to narrow the search.`
  } : {
    day: 'Tag', month: 'Monat', year: 'Jahr', oneDay: '1 Aufenthaltstag', days: 'Aufenthaltstage',
    people: 'Wohn- oder Arbeitsort von', none: 'Keine Treffer.', loading: 'Wird geladen …',
    error: 'Die Suche konnte nicht geladen werden.', results: n => `${n} Treffer`,
    more: n => `${n} weitere Treffer. Ein zusätzliches Wort grenzt die Suche ein.`
  };

  const normalize = value => value
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/str\.(?=\s|$)|str(?=\s|$)/g, 'strasse')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  // ---------- Index ----------
  let indexPromise;
  function loadIndex() {
    indexPromise ??= fetch(`search-index${suffix}.json`)
      .then(response => {
        if (!response.ok) throw new Error(`Status ${response.status}`);
        return response.json();
      })
      .then(rows => rows.map(([id, name, otherNames, partOf, type, days, people]) => ({
        id, name, partOf, type, days, people: people ? people.split(', ') : [],
        nameKey: normalize(name),
        otherKey: normalize(otherNames),
        contextKey: normalize(`${partOf} ${type}`),
        peopleKey: normalize(people)
      })))
      .catch(error => {
        indexPromise = undefined; // beim nächsten Tippen erneut versuchen
        throw error;
      });
    return indexPromise;
  }

  const startsWord = (key, query) => ` ${key}`.includes(` ${query}`);

  function score(place, query, words) {
    const all = `${place.nameKey} ${place.otherKey} ${place.peopleKey} ${place.contextKey}`;
    if (!words.every(word => all.includes(word))) return 0;
    if (place.nameKey === query) return 7;
    if (place.nameKey.startsWith(query)) return 6;
    if (startsWord(place.nameKey, query)) return 5;
    if (words.every(word => startsWord(`${place.nameKey} ${place.otherKey}`, word))) return 4;
    if (words.every(word => startsWord(place.peopleKey, word))) return 3;
    if (words.every(word => startsWord(all, word))) return 2;
    return 1;
  }

  function searchPlaces(places, input) {
    const query = normalize(input);
    if (query.length < 2) return [];
    const words = query.split(' ');
    return places
      .map(place => ({ place, points: score(place, query, words) }))
      .filter(hit => hit.points > 0)
      .sort((a, b) => b.points - a.points || b.place.days - a.place.days)
      .map(({ place, points }) => {
        const person = points <= 3 && place.people.find(name => words.some(word => startsWord(normalize(name), word)));
        const days = place.days === 1 ? text.oneDay : `${place.days.toLocaleString(locale)} ${text.days}`;
        return {
          href: `${place.id}${suffix}.html`,
          title: place.name,
          detail: person ? `${text.people} ${person}` : [place.partOf, place.type].filter(Boolean).join(' · '),
          note: days
        };
      });
  }

  // ---------- Datum ----------
  const MONTHS = [
    ['janner', 'januar', 'january', 'jan'], ['feber', 'februar', 'february', 'feb'],
    ['marz', 'maerz', 'march', 'mar'], ['april', 'apr'], ['mai', 'may'], ['juni', 'june', 'jun'],
    ['juli', 'july', 'jul'], ['august', 'aug'], ['september', 'sept', 'sep'],
    ['oktober', 'october', 'okt', 'oct'], ['november', 'nov'], ['dezember', 'december', 'dez', 'dec']
  ];
  const pad = n => String(n).padStart(2, '0');

  function parseDate(input) {
    const value = normalize(input); // "5. Mai 1895" → "5 mai 1895", "1895-05-05" → "1895 05 05"
    let match;
    let year, month, day;
    if ((match = value.match(/^(\d{4})(?: (\d{1,2}))?(?: (\d{1,2}))?$/))) {
      [, year, month, day] = match;
    } else if ((match = value.match(/^(\d{1,2}) (\d{1,2}) (\d{4})$/))) {
      [, day, month, year] = match;
    } else if ((match = value.match(/^(\d{1,2}) (\d{4})$/))) {
      [, month, year] = match;
    } else if ((match = value.match(/^(?:(\d{1,2}) )?([a-z]+)(?: (\d{1,2}))? (\d{4})$/))) {
      month = MONTHS.findIndex(names => names.includes(match[2])) + 1;
      if (!month) return null;
      day = match[1] || match[3];
      year = match[4];
    } else {
      return null;
    }
    year = Number(year);
    month = month === undefined ? undefined : Number(month);
    day = day === undefined ? undefined : Number(day);
    if (year < FIRST_YEAR || year > LAST_YEAR) return null;
    if (month !== undefined && (month < 1 || month > 12)) return null;

    if (day !== undefined) {
      const iso = `${year}-${pad(month)}-${pad(day)}`;
      const date = new Date(`${iso}T00:00:00Z`);
      if (Number.isNaN(date.getTime()) || date.getUTCDate() !== day) return null;
      if (iso < FIRST_DAY || iso > LAST_DAY) return null;
      return { kind: 'day', page: 'tag', hash: iso, date, options: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } };
    }
    const date = new Date(Date.UTC(year, (month || 1) - 1, 1));
    return month
      ? { kind: 'month', page: 'monat', hash: `${year}-${pad(month)}`, date, options: { month: 'long', year: 'numeric' } }
      : { kind: 'year', page: 'jahr', hash: String(year), date, options: { year: 'numeric' } };
  }

  function searchDate(input) {
    const found = parseDate(input);
    if (!found) return [];
    return [{
      href: `${found.page}${suffix}.html#${found.hash}`,
      title: found.date.toLocaleDateString(isEnglish ? 'en-GB' : 'de-AT', { ...found.options, timeZone: 'UTC' }),
      detail: text[found.kind],
      note: ''
    }];
  }

  // ---------- Bedienung (Combobox mit Trefferliste) ----------
  function setup(form, number) {
    const input = form.querySelector('input[type="search"]');
    const list = document.createElement('ul');
    list.id = `place-search-list-${number}`;
    list.className = 'place-search-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', input.getAttribute('aria-label'));
    list.hidden = true;

    const status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    form.append(list, status);

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');

    let active = -1;
    let request = 0;

    const options = () => [...list.querySelectorAll('[role="option"]')];

    function close() {
      list.hidden = true;
      active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function setActive(position) {
      const all = options();
      if (!all.length) return;
      active = (position + all.length) % all.length;
      all.forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
      input.setAttribute('aria-activedescendant', all[active].id);
      all[active].scrollIntoView({ block: 'nearest' });
    }

    function message(content) {
      const item = document.createElement('li');
      item.className = 'place-search-message';
      item.setAttribute('role', 'presentation');
      item.textContent = content;
      return item;
    }

    function open(items) {
      list.replaceChildren(...items);
      list.hidden = false;
      active = -1;
      input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-expanded', String(options().length > 0));
    }

    function render(hits) {
      const items = hits.slice(0, MAX_RESULTS).map((hit, i) => {
        const item = document.createElement('li');
        item.id = `${list.id}-${i}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.dataset.href = hit.href;
        const link = document.createElement('a');
        link.href = hit.href;
        link.tabIndex = -1;
        [['title', hit.title], ['detail', hit.detail], ['note', hit.note]].forEach(([name, content]) => {
          if (!content) return;
          const span = document.createElement('span');
          span.className = `place-search-${name}`;
          span.textContent = content;
          link.append(span, ' ');
        });
        item.append(link);
        return item;
      });
      if (!hits.length) items.push(message(text.none));
      if (hits.length > MAX_RESULTS) items.push(message(text.more(hits.length - MAX_RESULTS)));
      open(items);
      status.textContent = hits.length ? text.results(hits.length) : text.none;
    }

    async function search() {
      const current = ++request;
      const value = input.value;
      if (normalize(value).length < 2) {
        close();
        status.textContent = '';
        return;
      }
      const dates = searchDate(value);
      if (dates.length) {
        render(dates);
        if (!/^\s*\d{4}\s*$/.test(value)) return; // Tag oder Monat: eindeutig, keine Ortssuche
      } else if (list.hidden) {
        open([message(text.loading)]);
      }
      try {
        const places = await loadIndex();
        if (current !== request) return; // inzwischen wurde weitergetippt
        render([...dates, ...searchPlaces(places, value)]);
      } catch (error) {
        console.error('Suchindex:', error);
        if (current === request && !dates.length) {
          open([message(text.error)]);
          status.textContent = text.error;
        }
      }
    }

    input.addEventListener('focus', () => loadIndex().catch(() => {}), { once: true });
    input.addEventListener('input', search);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (list.hidden) search();
        else if (event.key === 'ArrowDown') setActive(active + 1);
        else setActive(active < 0 ? -1 : active - 1);
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (list.hidden || !options().length) await search();
      const target = options()[Math.max(active, 0)];
      if (target) window.location.href = target.dataset.href;
    });
    list.addEventListener('click', event => {
      // Auf derselben Seite (z. B. Tagesansicht) ändert sich nur der Hash
      if (event.target.closest('a')) close();
    });
    form.addEventListener('focusout', event => {
      if (!form.contains(event.relatedTarget)) close();
    });
    list.addEventListener('mousedown', event => event.preventDefault()); // Fokus im Feld halten
  }

  function init() {
    document.querySelectorAll('[data-place-search]').forEach(setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
