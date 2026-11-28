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
  const emailLink = document.getElementById('booking-email');
  const berlinClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const variants = {
    tisch: ['Ein Tisch für Sie.', 'Wann möchten Sie uns besuchen? Wählen Sie den Tag, die Uhrzeit und die Anzahl der Gäste.', 'Tischanfrage', 'Wünsche zum Besuch'],
    feier: ['Ihr Fest in der Kunsthalle.', 'Ob Geburtstagsessen im Foyer oder Empfang auf der Terrasse – erzählen Sie uns, wie Sie feiern möchten. Skender Azemi bespricht die Einzelheiten mit Ihnen.', 'Veranstaltungsanfrage', 'Was wünschen Sie sich für Ihre Feier?'],
    bankett: ['Die Bankettmappe.', 'Die Bankettmappe gibt Ihnen einen Einblick in die Räume und Möglichkeiten für Ihre Feier. Ihre Fragen zu einer Feier beantworten wir gerne persönlich.', 'Frage zur Bankettmappe', 'Ihre Fragen zur Veranstaltung'],
    gutschein: ['Ein Café-Gutschein.', 'Fragen Sie Ihren Wunschbetrag an. Unser Team meldet sich bei Ihnen und stimmt die Übergabe mit Ihnen ab.', 'Gutscheinanfrage', 'Ihre Wünsche zum Gutschein']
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

  const openingLines = {
    tisch: 'ich möchte gerne einen Tisch bei Ihnen anfragen.',
    feier: 'ich plane eine Veranstaltung bei Ihnen und würde mich über einen Vorschlag freuen.',
    bankett: 'ich habe eine Frage zu Ihrer Bankettmappe.',
    gutschein: 'ich würde gerne einen Gutschein für Ihr Café erwerben.'
  };

  function openDraft(data) {
    const date = data.date && data.date.split('-').reverse().join('.');
    const time = data.time && data.time + ' Uhr';
    const occasion = occasionNames[data.occasion];
    const guests = data.guests && data.guests + (data.guests === '1' ? ' Person' : ' Personen');
    const amount = data.value && data.value + ' €';
    const subject = [variants[data.type][2], occasion, date, time, guests, amount]
      .filter(Boolean);
    if (subject.length === 1) subject.push(data.name);
    const subjectText = subject.join(' · ');
    const details = [];
    if (occasion) details.push('Anlass: ' + occasion);
    if (date) details.push('Wunschdatum: ' + date);
    if (time) details.push((data.type === 'feier' ? 'Beginn: ' : 'Uhrzeit: ') + time);
    if (guests) details.push((data.type === 'feier' ? 'Gästezahl (ca.): ' : 'Personenzahl: ') + data.guests);
    if (amount) details.push('Gutscheinwert: ' + amount);
    const paragraphs = ['Liebes Team vom Café Kunsthalle,', openingLines[data.type]];
    if (details.length) paragraphs.push(details.join('\n'));
    if (data.message) paragraphs.push(data.message);
    paragraphs.push('Freundliche Grüße\n' + data.name);
    const contact = ['E-Mail: ' + data.email];
    if (data.phone) contact.push('Telefon: ' + data.phone);
    paragraphs.push(contact.join('\n'));

    const body = paragraphs.join('\n\n').replace(/\r\n|\r|\n/g, '\r\n');
    document.getElementById('booking-subject').value = subjectText;
    document.getElementById('booking-copy').value = body;
    emailLink.href = 'mailto:info@cafe-kunsthalle.de?subject=' + encodeURIComponent(subjectText)
      + '&body=' + encodeURIComponent(body);
    alternative.hidden = false;
    status.textContent = 'Ihr Entwurf ist bereit. Prüfen und senden Sie die Nachricht in Ihrem E-Mail-Programm.';
    emailLink.click();
    status.focus();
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

  form.addEventListener('submit', event => {
    event.preventDefault();
    refreshTime();
    const data = payload();
    fields.namedItem('name').setCustomValidity(data.name ? '' : 'Bitte geben Sie Ihren Namen ein.');
    if (form.reportValidity()) openDraft(data);
  });

  updateType();
  form.hidden = false;
})();
