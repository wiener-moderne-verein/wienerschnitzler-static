// Spielt Tage, Monate, Jahre oder Dekaden nacheinander ab, indem der
// "Weiter"-Knopf der Seite in festem Abstand ausgelöst wird.
const text = document.documentElement.lang === 'en'
  ? { play: 'Play', pause: 'Pause' }
  : { play: 'Abspielen', pause: 'Anhalten' };

/**
 * @param {string} nextButtonId - ID des "Weiter"-Knopfs
 * @param {number} interval - Abstand in Millisekunden
 * @param {() => boolean} [isLast] - true, wenn kein weiterer Zeitraum folgt
 */
export function setupPlayback(nextButtonId, interval, isLast = () => false) {
  const next = document.getElementById(nextButtonId);
  const controls = next?.closest('.controls');
  if (!controls) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-sm btn-outline-secondary playback-button';
  const icon = document.createElement('i');
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  button.append(icon, ' ', label);
  controls.after(button);

  let timer = null;
  let stepping = false;

  function update() {
    icon.className = timer ? 'bi bi-pause-fill' : 'bi bi-play-fill';
    label.textContent = timer ? text.pause : text.play;
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    update();
  }

  function step() {
    const before = window.location.hash;
    if (isLast()) return stop();
    stepping = true;
    next.click();
    stepping = false;
    if (window.location.hash === before) stop(); // letzter Zeitraum erreicht
  }

  button.addEventListener('click', () => {
    if (timer) return stop();
    timer = setInterval(step, interval);
    update();
    step();
  });

  // Wer selbst blättert oder ein Datum wählt, übernimmt wieder die Steuerung
  controls.addEventListener('click', () => { if (timer && !stepping) stop(); });
  controls.addEventListener('change', () => { if (timer) stop(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stop(); });

  update();
}
