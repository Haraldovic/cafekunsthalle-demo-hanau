(() => {
  'use strict';

  const form = document.getElementById('booking-form');
  if (!form) return;

  const fields = form.elements;
  const status = document.getElementById('booking-status');
  const alternative = document.getElementById('booking-fallback');
  const occasions = document.getElementById('booking-occasion');
  const summary = document.getElementById('booking-summary');
  const eventPhoto = document.getElementById('booking-photo');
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
    tisch: ['Ein Tisch für Sie.', 'Wann möchten Sie uns besuchen? Wählen Sie den Tag, die Uhrzeit und die Anzahl der Gäste.', 'Tischreservierung', 'Wünsche zum Besuch'],
    feier: ['Ihr Fest in der Kunsthalle.', 'Ob Geburtstagsessen im Foyer oder Empfang auf der Terrasse – erzählen Sie uns, wie Sie feiern möchten. Skender Azemi bespricht die Einzelheiten mit Ihnen.', 'Veranstaltungsanfrage', 'Was wünschen Sie sich für Ihre Feier?'],
    bankett: ['Die Bankettmappe.', 'Die Bankettmappe gibt Ihnen einen Einblick in die Räume und Möglichkeiten für Ihre Feier. Ihre Fragen zu einer Feier beantworten wir gerne persönlich.', 'Anfrage zur Bankettmappe', 'Ihre Fragen zur Veranstaltung'],
    gutschein: ['Ein Café-Gutschein.', 'Fragen Sie Ihren Wunschbetrag an. Unser Team meldet sich bei Ihnen und stimmt die Übergabe mit Ihnen ab.', 'Gutscheinanfrage', 'Ihre Wünsche zum Gutschein']
  };

  const thankYou = {
    tisch: 'Vielen Dank für Ihre Tischanfrage. Wir prüfen Ihren Wunschtermin und melden uns bei Ihnen.',
    feier: 'Vielen Dank für Ihre Anfrage. Wir melden uns bei Ihnen, um Ihre Veranstaltung gemeinsam zu planen.',
    bankett: 'Vielen Dank für Ihre Nachricht. Wir melden uns bei Ihnen und beantworten Ihre Fragen zur Bankettmappe.',
    gutschein: 'Vielen Dank für Ihre Gutscheinanfrage. Wir melden uns bei Ihnen, um die Übergabe zu vereinbaren.'
  };

  const pictures = {
    empfang: ['empfang-glaeser', 'Sektgläser und Blumen für einen Empfang auf der Terrasse', 'Ein Empfang auf der Terrasse'],
    fruehstueck: ['foyer-fenstertische', 'Cafétische am Fenster vor farbigen Vorhängen im Foyer', 'Frühstück im Foyer'],
    tafel: ['festtafel-abend', 'Gedeckte Tafel mit Weingläsern und Blumenschmuck im Abendlicht', 'Die Festtafel im Abendlicht'],
    foyer: ['vernissage-im-foyer', 'Gäste im farbig beleuchteten Foyer bei einer Abendveranstaltung', 'Ein Abend im Foyer der Kunsthalle'],
    musik: ['musik-am-abend', 'Musikprogramm bei einer Abendveranstaltung im Café', 'Musik am Abend im Café']
  };
  const occasionPictures = {
    hochzeit: 'tafel', geburtstag: 'tafel', jubilaeum: 'empfang', firmenfeier: 'foyer', fruehstueck: 'fruehstueck',
    kongress: 'foyer', empfang: 'empfang', lesung: 'foyer', musik: 'musik', anderes: 'empfang'
  };
  const occasionNames = Object.fromEntries(Array.from(occasions.querySelectorAll('input'), radio => [
    radio.value, radio.labels[0].textContent.trim()
  ]));

  let direct = false;
  let engaged = false;
  let busy = false;
  let requestId = null;
  for (let halfHour = 20; halfHour < 36; halfHour += 1) {
    const time = String(Math.floor(halfHour / 2)).padStart(2, '0') + (halfHour % 2 ? ':30' : ':00');
    fields.time.add(new Option(time + ' Uhr', time));
  }
  const query = new URLSearchParams(location.search);
  const initialType = query.get('art');
  if (Object.hasOwn(variants, initialType)) fields.type.value = initialType;
  if (initialType === 'gutschein') {
    const amount = Number(query.get('wert'));
    if (Number.isInteger(amount) && amount >= 1 && amount <= 99999) {
      fields.namedItem('value').value = String(amount);
    }
  }
  if (initialType === 'feier') {
    const occasion = query.get('anlass');
    if (Object.hasOwn(occasionNames, occasion)) fields.occasion.value = occasion;
    const guests = query.get('gaeste') || '';
    if (/^[1-9]\d{0,3}$/.test(guests)) fields.guests.value = guests;
    fields.date.value = query.get('datum') || '';
    fields.eventTime.value = query.get('uhrzeit') || '';
  }

  function updateEventDetails() {
    if (fields.type.value !== 'feier') return;
    const occasion = fields.occasion.value;
    const photo = pictures[occasionPictures[occasion] || 'empfang'];
    const image = eventPhoto.querySelector('img');
    const source = 'assets/media/' + photo[0] + '.webp';
    if (image.getAttribute('src') !== source) {
      image.src = source;
      image.alt = photo[1];
      eventPhoto.querySelector('figcaption').textContent = photo[2];
    }

    const details = [];
    if (occasion) details.push(occasionNames[occasion]);
    if (fields.guests.value && fields.guests.validity.valid) {
      const guests = fields.guests.valueAsNumber;
      details.push(guests + (guests === 1 ? ' Person' : ' Personen'));
    }
    if (fields.date.value && fields.date.validity.valid) details.push(fields.date.value.split('-').reverse().join('.'));
    if (fields.eventTime.value && fields.eventTime.validity.valid) details.push(fields.eventTime.value + ' Uhr');
    summary.textContent = details.join(' · ');
    summary.hidden = !details.length;
  }

  function updateType() {
    const type = fields.type.value;
    const [title, lead, , note] = variants[type];
    document.getElementById('booking-title').textContent = title;
    document.getElementById('booking-lead').textContent = lead;
    document.getElementById('booking-note-label').textContent = note;
    document.getElementById('booking-brochure').hidden = !['feier', 'bankett'].includes(type);
    const isTable = type === 'tisch';
    const event = type === 'feier';
    document.getElementById('booking-kicker').textContent = event ? 'Veranstaltungsanfrage · Baden-Baden' : 'Reservierung & Kontakt';
    document.getElementById('booking-details').hidden = !(isTable || event);
    document.getElementById('booking-details-title').textContent = event ? 'Ihr Wunschtermin' : 'Ihr Besuch';
    document.getElementById('booking-event-hint').hidden = !event;
    document.getElementById('booking-guests-label').textContent = event ? 'Gästezahl (ca.)' : 'Personenzahl';
    occasions.hidden = !event;
    occasions.disabled = !event;
    eventPhoto.hidden = !event;
    summary.hidden = true;
    const enabled = { date: isTable || event, time: isTable, eventTime: event, guests: isTable || event, value: type === 'gutschein' };

    for (const [name, visible] of Object.entries(enabled)) {
      const field = fields[name];
      field.closest('label').hidden = !visible;
      field.disabled = !visible;
      field.required = visible && isTable;
      field.setCustomValidity('');
    }
    refreshTime();
    updateEventDetails();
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
    const pastEvent = fields.type.value === 'feier' && date === today && fields.eventTime.value && fields.eventTime.value <= now;
    fields.eventTime.setCustomValidity(pastEvent ? 'Bitte wählen Sie eine Uhrzeit, die noch bevorsteht.' : '');
    const past = fields.time.selectedOptions[0]?.disabled;
    fields.time.setCustomValidity(isTable && past ? 'Bitte wählen Sie eine Uhrzeit, die noch bevorsteht.' : '');
  }

  function clearFeedback() {
    requestId = null;
    status.textContent = '';
    alternative.hidden = true;
  }

  function payload() {
    const data = Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, value.trim()]));
    for (const name of ['guests', 'value']) {
      if (data[name]) data[name] = String(fields.namedItem(name).valueAsNumber);
    }
    if (data.type === 'feier') {
      data.time = data.eventTime;
      delete data.eventTime;
    }
    return data;
  }

  function buildAlternative(data) {
    const subject = variants[data.type][2] + ' · Café Kunsthalle';
    const lines = [subject, '', 'Name: ' + data.name, 'E-Mail: ' + data.email];
    if (data.phone) lines.push('Telefon: ' + data.phone);
    if (data.occasion) lines.push('Anlass: ' + occasionNames[data.occasion]);
    if (data.date) lines.push('Wunschdatum: ' + data.date.split('-').reverse().join('.'));
    if (data.time) lines.push('Uhrzeit: ' + data.time + ' Uhr');
    if (data.guests) lines.push((data.type === 'feier' ? 'Gästezahl (ca.): ' : 'Personenzahl: ') + data.guests);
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
    clearFeedback();
    updateType();
    const url = new URL(location.href);
    for (const key of ['anlass', 'gaeste', 'datum', 'uhrzeit', 'wert']) url.searchParams.delete(key);
    if (fields.type.value === 'tisch') url.searchParams.delete('art');
    else url.searchParams.set('art', fields.type.value);
    history.replaceState(null, '', url);
  });
  form.addEventListener('input', () => {
    clearFeedback();
    fields.namedItem('name').setCustomValidity('');
    refreshTime();
    updateEventDetails();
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
      newRequest.href = location.pathname + location.search;
      newRequest.hidden = false;
      status.textContent = thankYou[data.type];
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
