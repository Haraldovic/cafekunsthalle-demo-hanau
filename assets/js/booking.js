(() => {
  'use strict';

  const form = document.getElementById('booking-form');
  if (!form) return;

  const fields = form.elements;
  const status = document.getElementById('booking-status');
  const alternative = document.getElementById('booking-fallback');
  const submit = form.querySelector('[type="submit"]');
  const submitLabel = document.getElementById('booking-submit-label');
  const method = document.getElementById('booking-method');
  const emailLink = document.getElementById('booking-email');
  const newRequest = document.getElementById('booking-new');
  const endpoint = new URL('anfrage.php', location.href);
  const berlinClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const variants = {
    tisch: ['Ein Tisch für Sie.', 'Für Ihren Besuch im Café können Sie hier einen Tisch anfragen. Unser Team bestätigt Ihnen den Termin persönlich.', 'Tischreservierung', 'Wünsche zum Besuch'],
    feier: ['Ihre Veranstaltung.', 'Empfang, Hochzeit oder Firmenfeier: Erzählen Sie uns von Ihrem Anlass. Skender Azemi bespricht die Möglichkeiten im Café mit Ihnen.', 'Veranstaltungsanfrage', 'Anlass und Vorstellungen'],
    bankett: ['Die Bankettmappe.', 'Die Bankettmappe gibt Ihnen einen Einblick in die Räume und Möglichkeiten für Ihre Feier. Ihre Fragen zu einer Feier beantworten wir gerne persönlich.', 'Anfrage zur Bankettmappe', 'Ihre Fragen zur Veranstaltung'],
    gutschein: ['Ein Café-Gutschein.', 'Fragen Sie Ihren Wunschbetrag an. Unser Team meldet sich bei Ihnen und stimmt die Übergabe mit Ihnen ab.', 'Gutscheinanfrage', 'Ihre Wünsche zum Gutschein']
  };

  let direct = false;
  let engaged = false;
  let busy = false;
  let requestId = null;
  for (let halfHour = 20; halfHour < 36; halfHour += 1) {
    const time = String(Math.floor(halfHour / 2)).padStart(2, '0') + (halfHour % 2 ? ':30' : ':00');
    fields.time.add(new Option(time + ' Uhr', time));
  }
  const initialType = new URLSearchParams(location.search).get('art');
  if (Object.hasOwn(variants, initialType)) fields.type.value = initialType;

  function updateType() {
    const type = fields.type.value;
    const [title, lead, , note] = variants[type];
    document.getElementById('booking-title').textContent = title;
    document.getElementById('booking-lead').textContent = lead;
    document.getElementById('booking-note-label').textContent = note;
    document.getElementById('booking-brochure').hidden = !['feier', 'bankett'].includes(type);
    const isTable = type === 'tisch';
    const event = type === 'feier';
    const enabled = { date: isTable || event, time: isTable, guests: isTable || event, value: type === 'gutschein' };

    for (const [name, visible] of Object.entries(enabled)) {
      const field = fields[name];
      field.closest('label').hidden = !visible;
      field.disabled = !visible;
      field.required = visible && isTable;
      field.setCustomValidity('');
    }
    form.querySelector('[data-optional-date]').hidden = !event;
    form.querySelector('[data-optional-guests]').hidden = !event;
    refreshTime();
  }

  function refreshTime() {
    const parts = Object.fromEntries(berlinClock.formatToParts(new Date()).map(part => [part.type, part.value]));
    const today = parts.year + '-' + parts.month + '-' + parts.day;
    const now = parts.hour + ':' + parts.minute;
    fields.date.min = today;
    const date = fields.date.value;
    const isTable = fields.type.value === 'tisch';
    const monday = date && new Date(date + 'T12:00:00Z').getUTCDay() === 1;
    fields.date.setCustomValidity(isTable && monday ? 'Montags ist das Café geschlossen. Bitte wählen Sie Dienstag bis Sonntag.' : '');
    for (const option of fields.time.options) {
      option.disabled = Boolean(isTable && option.value && date === today && option.value <= now);
    }
    const past = fields.time.selectedOptions[0]?.disabled;
    fields.time.setCustomValidity(isTable && past ? 'Bitte wählen Sie eine Uhrzeit, die noch bevorsteht.' : '');
  }

  function clearFeedback() {
    requestId = null;
    status.textContent = '';
    alternative.hidden = true;
  }

  function payload() {
    return Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
  }

  function buildAlternative(data) {
    const subject = variants[data.type][2] + ' · Café Kunsthalle';
    const lines = [subject, '', 'Name: ' + data.name, 'E-Mail: ' + data.email];
    if (data.phone) lines.push('Telefon: ' + data.phone);
    if (data.date) lines.push('Wunschdatum: ' + data.date.split('-').reverse().join('.'));
    if (data.time) lines.push('Uhrzeit: ' + data.time + ' Uhr');
    if (data.guests) lines.push('Personenzahl: ' + data.guests);
    if (data.value) lines.push('Gewünschter Gutscheinwert: ' + data.value + ' €');
    if (data.message) lines.push('', data.message);
    const body = lines.join('\r\n');
    emailLink.href = 'mailto:info@cafe-kunsthalle.de?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    document.getElementById('booking-copy').value = body;
    alternative.hidden = false;
  }

  function token() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function checkTransport() {
    if (!['https:', 'http:'].includes(location.protocol)) return;
    if (location.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
    if (/(^|\.)(github\.io|chatgpt\.site|chatgpt\.com|oaiusercontent\.com|rateriser\.tech)$/.test(location.hostname)) return;
    try {
      const reply = await fetch(endpoint, { method: 'HEAD', cache: 'no-store', credentials: 'omit' });
      if (engaged || !reply.ok || reply.headers.get('X-Kunsthalle-Form') !== '1') return;
      direct = true;
      submitLabel.textContent = 'Anfrage senden';
      method.textContent = 'Ihre Nachricht geht direkt an das Café.';
    } catch { /* E-mail remains available if this host has no mail endpoint. */ }
  }

  fields.type.addEventListener('change', () => {
    updateType();
    const url = new URL(location.href);
    if (fields.type.value === 'tisch') url.searchParams.delete('art');
    else url.searchParams.set('art', fields.type.value);
    history.replaceState(null, '', url);
  });
  form.addEventListener('input', () => {
    clearFeedback();
    fields.namedItem('name').setCustomValidity('');
    refreshTime();
  });
  window.addEventListener('focus', refreshTime);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    engaged = true;
    refreshTime();
    const data = payload();
    fields.namedItem('name').setCustomValidity(data.name ? '' : 'Bitte geben Sie Ihren Namen ein.');
    if (!form.reportValidity()) return;
    if (!direct) {
      buildAlternative(data);
      status.textContent = 'Ihr E-Mail-Entwurf ist vorbereitet. Versenden Sie ihn in Ihrem E-Mail-Programm oder kopieren Sie den Nachrichtentext.';
      emailLink.click();
      return;
    }

    busy = true;
    const controls = Array.from(fields).filter(field => !field.disabled);
    controls.forEach(field => { field.disabled = true; });
    submitLabel.textContent = 'Wird gesendet …';
    status.textContent = '';
    alternative.hidden = true;
    const timer = new AbortController();
    const timeout = setTimeout(() => timer.abort(), 20000);
    try {
      requestId ??= token();
      const reply = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ ...data, requestId }), credentials: 'omit', cache: 'no-store', signal: timer.signal
      });
      const result = reply.headers.get('content-type')?.includes('application/json') ? await reply.json() : {};
      if (!reply.ok || result.accepted !== true) {
        if (result.message) status.textContent = result.message;
        else status.textContent = 'Der Versand konnte nicht bestätigt werden. Sie können es erneut versuchen oder uns per E-Mail erreichen.';
        buildAlternative(data);
        status.focus();
        return;
      }
      form.hidden = true;
      newRequest.href = location.href;
      newRequest.hidden = false;
      status.textContent = data.type === 'tisch'
        ? 'Vielen Dank. Ihre Anfrage wurde zum Versand übergeben. Das Café meldet sich bei Ihnen, um den Tisch zu bestätigen.'
        : 'Vielen Dank. Ihre Anfrage wurde zum Versand übergeben. Unser Team meldet sich persönlich bei Ihnen.';
      status.focus();
    } catch {
      status.textContent = 'Die Verbindung wurde unterbrochen. Ob der Versand erfolgt ist, ist unklar. Sie können dieselbe Anfrage erneut prüfen lassen oder das Café direkt kontaktieren.';
      buildAlternative(data);
      status.focus();
    } finally {
      clearTimeout(timeout);
      busy = false;
      controls.forEach(field => { field.disabled = false; });
      submitLabel.textContent = 'Anfrage senden';
    }
  });

  updateType();
  form.hidden = false;
  checkTransport();
})();
