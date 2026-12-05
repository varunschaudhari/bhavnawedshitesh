import { CONTENT } from './content.js';
import { CONFIG } from './config.js';
import { STOPS } from './stops.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const DEV_DIGITS = '०१२३४५६७८९';
export const localDigits = (s, lang) => (lang === 'mr' ? String(s).replace(/[0-9]/g, (d) => DEV_DIGITS[d]) : String(s));

const ICON = {
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
  route: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c4 0 4-6 7-6s3 6 7 6"/><circle cx="5" cy="19" r="1.6"/><path d="M19 4l-2.5 6h5z"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2a8.7 8.7 0 0 0-7.5 13.1L3.3 20.8l4.6-1.2A8.7 8.7 0 1 0 12 3.2z"/><path d="M8.9 8.2c.2-.5.5-.5.8-.5h.5c.2 0 .4 0 .6.5l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.2-.2.3 0 .6.4.7 1.6 2 3 2.5.3.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.2.4.4 0 .6-.3 1.3-.9 1.6-.6.3-1.6.5-3.6-.4-2.3-1-3.9-3.4-4.1-3.7-.2-.3-.9-1.3-.9-2.4 0-1.1.6-1.6.8-1.9z" class="fill"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4"/></svg>',
};

const mapsSearch = (ev) => ev.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.mapQuery)}`;
const mapsDirections = (ev) => ev.mapLink || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ev.mapQuery)}`;
const mapsEmbed = (ev) => `https://maps.google.com/maps?q=${encodeURIComponent(ev.mapQuery)}&z=15&output=embed`;

function calTimes(ev) {
  const s = new Date(ev.start);
  const e = new Date(s.getTime() + ev.durationMinutes * 60000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return { s, e, start: fmt(s), end: fmt(e) };
}

function calendarInfo(key, t) {
  const ev = CONFIG.events[key];
  const isHaldi = key === 'haldi';
  const title = isHaldi ? `${t.haldi.title} — ${t.hero.bride} ♥ ${t.hero.groom}` : `${t.muhurat.title} — ${t.hero.bride} ♥ ${t.hero.groom}`;
  const location = isHaldi ? `${t.haldi.place}, ${t.haldi.address}` : `${t.venue.name}, ${t.venue.address}`;
  const details = isHaldi ? `${t.haldi.day} · ${t.haldi.time}` : `${t.muhurat.tithi}\n${t.muhurat.day} · ${t.muhurat.time}`;
  return { ev, title, location, details };
}

function googleCalUrl(key, t) {
  const { ev, title, location, details } = calendarInfo(key, t);
  const { start, end } = calTimes(ev);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${start}/${end}`, details, location, ctz: 'Asia/Kolkata' });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

function downloadIcs(key, t) {
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const { ev, title, location, details } = calendarInfo(key, t);
  const { start, end } = calTimes(ev);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bhavnawedshitesh//invite//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${key}-${start}@bhavnawedshitesh`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${icsEsc(title)}`, `LOCATION:${icsEsc(location)}`, `DESCRIPTION:${icsEsc(details)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = key === 'haldi' ? 'bhavana-hitesh-haldi.ics' : 'bhavana-hitesh-wedding.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const head = (title) => `<header class="panel__head"><span class="orn" aria-hidden="true">❖</span><h2>${esc(title)}</h2><span class="orn" aria-hidden="true">❖</span></header>`;

const calButtons = (key, t) => `
  <div class="cal" role="group" aria-label="${esc(t.actions.calendar)}">
    <span class="cal__label">${ICON.calendar}${esc(t.actions.calendar)}</span>
    <a class="chip" href="${esc(googleCalUrl(key, t))}" target="_blank" rel="noopener">${esc(t.actions.google)}</a>
    <button class="chip" type="button" data-ics="${key}">${esc(t.actions.ics)}</button>
  </div>`;

// --rows lets CSS fill the two name columns top-to-bottom, evenly split.
const list = (items, cls = '') =>
  `<ul class="names ${cls}" style="--rows:${Math.ceil(items.length / 2)}">${items.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;

export function renderContent(lang, { guest }) {
  const t = CONTENT[lang];
  const sec = (i, inner, extra = '') => `<section class="stop ${extra}" id="${STOPS[i].id}" data-panel="${STOPS[i].panel}" data-stop="${i}">${inner}</section>`;
  const photos = CONFIG.photos || [];

  const hero = sec(
    0,
    `<div class="hero">
      <p class="hero__invocations">${t.invocations.map((x) => `<span>${esc(x)}</span>`).join('')}</p>
      <p class="hero__kicker">${esc(t.hero.kicker)}</p>
      <h1 class="hero__names"><span>${esc(t.hero.bride)}</span><span class="hero__heart" aria-label="weds">♥</span><span>${esc(t.hero.groom)}</span></h1>
      <p class="hero__date">${esc(t.hero.date)}</p>
      <p class="hero__place">${esc(t.hero.place)}</p>
      <a class="scroll-cue" href="#invite"><span>${esc(t.hero.scroll)}</span><i aria-hidden="true"></i></a>
    </div>`,
    'stop--hero'
  );

  const invite = sec(
    1,
    `<article class="panel">
      ${head(t.invite.title)}
      <p class="couplet">${t.invite.couplet.map(esc).join('<br>')}</p>
      <div class="divider" aria-hidden="true"><span>✿</span></div>
      <p class="salutation">${guest ? `${esc(t.invite.salutationPrefix)} <strong>${esc(guest)}</strong>` : esc(t.invite.salutationDefault)}</p>
      <p class="lead">${esc(t.invite.body)}</p>
    </article>`
  );

  const person = (p, label, who) => `
    <div class="person person--${who}">
      <p class="person__label">✣ ${esc(label)} ✣</p>
      <h3 class="person__name">${p.prefix ? `<small>${esc(p.prefix)}</small>` : ''}<span>${esc(p.name)}</span></h3>
      <p class="person__lines">${p.lines.map(esc).join('<br>')}</p>
    </div>`;

  const couple = sec(
    2,
    `<article class="panel panel--couple">
      <div class="couple">
        ${person(t.couple.bride, t.couple.brideLabel, 'bride')}
        <div class="couple__emblem" aria-hidden="true">
          <svg viewBox="0 0 64 64"><circle cx="24" cy="36" r="13"/><circle cx="40" cy="36" r="13"/><path d="M32 6l4 7h-8z" class="fill"/></svg>
        </div>
        ${person(t.couple.groom, t.couple.groomLabel, 'groom')}
      </div>
      <p class="couple__title"><span aria-hidden="true">✦</span> ${esc(t.couple.title)} <span aria-hidden="true">✦</span></p>
    </article>`
  );

  const haldi = sec(
    3,
    `<article class="panel panel--haldi">
      ${head(t.haldi.title)}
      <ul class="event">
        <li>${ICON.calendar}<span>${esc(t.haldi.day)}</span></li>
        <li>${ICON.clock}<span>${esc(t.haldi.time)}</span></li>
        <li>${ICON.pin}<span><strong>${esc(t.haldi.place)}</strong><br>${esc(t.haldi.address)}</span></li>
      </ul>
      <div class="actions">
        <a class="btn btn--gold" href="${esc(mapsDirections(CONFIG.events.haldi))}" target="_blank" rel="noopener">${ICON.route}${esc(t.actions.directions)}</a>
      </div>
      ${calButtons('haldi', t)}
    </article>`
  );

  const muhurat = sec(
    4,
    `<article class="panel panel--muhurat">
      ${head(t.muhurat.title)}
      <p class="tithi">${esc(t.muhurat.tithi)}</p>
      <p class="muhurat__day">${esc(t.muhurat.day)}</p>
      <p class="muhurat__time">${esc(t.muhurat.time)}</p>
      <p class="lead">${esc(t.muhurat.body)}</p>
      <div class="countdown" data-countdown>
        <p class="countdown__title">${esc(t.muhurat.countdownTitle)}</p>
        <div class="countdown__grid">
          ${t.muhurat.units.map((u, i) => `<div class="countdown__cell"><b data-cd="${i}">–</b><span>${esc(u)}</span></div>`).join('')}
        </div>
        <p class="countdown__done" hidden>${esc(t.muhurat.done)}</p>
      </div>
      ${calButtons('wedding', t)}
    </article>`
  );

  const venue = sec(
    5,
    `<article class="panel panel--venue">
      ${head(t.venue.title)}
      <p class="venue__name">${esc(t.venue.name)}</p>
      <p class="venue__address">${ICON.pin}<span>${esc(t.venue.address)}</span></p>
      <p class="venue__when">${ICON.clock}<span>${esc(t.venue.when)}</span></p>
      <div class="map">
        <iframe title="${esc(t.venue.name)}" src="${esc(mapsEmbed(CONFIG.events.wedding))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      </div>
      <div class="actions">
        <a class="btn btn--gold" href="${esc(mapsDirections(CONFIG.events.wedding))}" target="_blank" rel="noopener">${ICON.route}${esc(t.actions.directions)}</a>
        <a class="btn btn--ghost" href="${esc(mapsSearch(CONFIG.events.wedding))}" target="_blank" rel="noopener">${ICON.pin}Google Maps</a>
      </div>
    </article>`
  );

  const frames = photos.length
    ? photos.map((src, i) => `<button class="frame" type="button" data-photo="${i}" aria-label="${esc(t.gallery.open)} ${localDigits(i + 1, lang)}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async"></button>`).join('')
    : Array.from({ length: 6 }, (_, i) => `<div class="frame frame--empty" aria-hidden="true"><span class="frame__motif">${['❁', '✿', '❀', '✾', '❃', '✽'][i]}</span><span class="frame__soon">${esc(t.gallery.soon)}</span></div>`).join('');

  const gallery = sec(
    6,
    `<article class="panel panel--gallery">
      ${head(t.gallery.title)}
      <p class="sub">${esc(t.gallery.sub)}</p>
      <div class="frames">${frames}</div>
    </article>`
  );

  const F = t.family;
  const group = (title, items, cls) => `<div class="fam ${cls || ''}"><h3>❖ ${esc(title)} ❖</h3>${list(items)}</div>`;
  const family = sec(
    7,
    `<article class="panel panel--family">
      ${head(F.title)}
      <blockquote class="verse">${t.muhurat.verse.map((l) => esc(l).replace(/ ([।॥])/g, '&nbsp;$1')).join('<br>')}</blockquote>
      <div class="fam-grid">
        ${group(F.memory, F.lists.memory, 'fam--memory')}
        ${group(F.inviters, F.lists.inviters, 'fam--inviters')}
        ${group(F.prerak, F.lists.prerak)}
        ${group(F.managers, F.lists.managers)}
        ${group(F.humble, F.lists.humble)}
        <div class="fam fam--kids"><h3>❖ ${esc(F.kids)} ❖</h3><p>${esc(F.kidsLine)}</p></div>
      </div>
    </article>`
  );

  const R = t.rsvp;
  const rsvp = sec(
    8,
    `<article class="panel panel--rsvp">
      ${head(R.title)}
      <p class="sub">${esc(R.sub)}</p>
      <form class="rsvp" data-rsvp novalidate>
        <label class="field">
          <span>${esc(R.name)}</span>
          <input name="name" type="text" autocomplete="name" maxlength="80" value="${esc(guest || '')}" required>
        </label>
        <div class="field">
          <span id="guests-label">${esc(R.guests)}</span>
          <div class="stepper" role="group" aria-labelledby="guests-label">
            <button type="button" data-step="-1" aria-label="−">−</button>
            <input name="guests" type="number" inputmode="numeric" min="1" max="50" value="2" aria-labelledby="guests-label">
            <button type="button" data-step="1" aria-label="+">+</button>
          </div>
        </div>
        <fieldset class="field">
          <legend>${esc(R.events)}</legend>
          <label class="check"><input type="checkbox" name="haldi" checked><span>${esc(R.haldi)}</span></label>
          <label class="check"><input type="checkbox" name="wedding" checked><span>${esc(R.wedding)}</span></label>
        </fieldset>
        <label class="field">
          <span>${esc(R.note)}</span>
          <textarea name="note" rows="2" maxlength="400"></textarea>
        </label>
        <p class="form-error" data-form-error role="alert"></p>
        <button class="btn btn--whatsapp" type="submit">${ICON.whatsapp}${esc(R.send)}</button>
      </form>
      <button class="btn btn--ghost btn--share" type="button" data-share>${ICON.share}${esc(t.actions.share)}</button>
      <footer class="closing">
        <div class="divider" aria-hidden="true"><span>✿</span></div>
        <p class="closing__samast">${esc(t.footer.samast)}</p>
        <p class="closing__family">${esc(t.footer.family)}</p>
        <p class="closing__names">${esc(t.hero.bride)} <span>♥</span> ${esc(t.hero.groom)}</p>
      </footer>
    </article>`
  );

  return hero + invite + couple + haldi + muhurat + venue + gallery + family + rsvp;
}

export function renderDoors(lang, { guest }) {
  const t = CONTENT[lang];
  return `
    <p class="doors__invocation">${esc(t.invocations[1])}</p>
    <p class="doors__kicker">${esc(t.doors.kicker)}</p>
    <p class="doors__names"><span>${esc(t.hero.bride)}</span><i>♥</i><span>${esc(t.hero.groom)}</span></p>
    <p class="doors__date">${esc(t.hero.date)}</p>
    ${guest ? `<p class="doors__guest">${esc(t.doors.dear)} <strong>${esc(guest)}</strong>,</p>` : ''}
    <button class="btn btn--gold btn--open" type="button" data-open>${esc(t.doors.open)}</button>
    <p class="doors__hint">${esc(t.doors.hint)}</p>`;
}

export function renderDots(lang) {
  const t = CONTENT[lang];
  return STOPS.map((s, i) => `<a href="#${s.id}" data-dot="${i}" aria-label="${esc(t.nav[i])}"><span>${esc(t.nav[i])}</span></a>`).join('');
}

/** Wire up interactive bits inside the rendered content. Returns a cleanup function. */
export function bindContent(root, lang, { toast }) {
  const t = CONTENT[lang];

  // countdown
  const cd = root.querySelector('[data-countdown]');
  const target = new Date(CONFIG.events.wedding.start).getTime();
  const cells = cd ? [...cd.querySelectorAll('[data-cd]')] : [];
  const tick = () => {
    const ms = target - Date.now();
    if (ms <= 0) {
      cd.querySelector('.countdown__grid').hidden = true;
      cd.querySelector('.countdown__title').hidden = true;
      cd.querySelector('.countdown__done').hidden = false;
      return;
    }
    const s = Math.floor(ms / 1000);
    const vals = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
    vals.forEach((v, i) => {
      cells[i].textContent = localDigits(i === 0 ? v : String(v).padStart(2, '0'), lang);
    });
  };
  if (cd) tick();
  const timer = setInterval(() => cd && tick(), 1000);

  const onClick = async (e) => {
    const ics = e.target.closest('[data-ics]');
    if (ics) {
      downloadIcs(ics.dataset.ics, t);
      return;
    }
    const step = e.target.closest('[data-step]');
    if (step) {
      const input = root.querySelector('input[name="guests"]');
      const v = Math.min(50, Math.max(1, (parseInt(input.value, 10) || 1) + Number(step.dataset.step)));
      input.value = v;
      return;
    }
    if (e.target.closest('[data-share]')) {
      const url = CONFIG.siteUrl || location.href.split('#')[0];
      const data = { title: t.title, text: `${t.hero.bride} ♥ ${t.hero.groom} — ${t.hero.date}`, url };
      try {
        if (navigator.share) await navigator.share(data);
        else {
          await navigator.clipboard.writeText(url);
          toast(t.actions.copied);
        }
      } catch (err) {
        /* user cancelled */
      }
      return;
    }
    const photo = e.target.closest('[data-photo]');
    if (photo) openLightbox(CONFIG.photos, Number(photo.dataset.photo), { t, lang, returnFocus: photo });
  };

  const form = root.querySelector('[data-rsvp]');
  const onSubmit = (e) => {
    e.preventDefault();
    const R = t.rsvp;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const guests = Math.min(50, Math.max(1, parseInt(fd.get('guests'), 10) || 1));
    const events = [fd.get('haldi') ? R.haldi : null, fd.get('wedding') ? R.wedding : null].filter(Boolean);
    const note = String(fd.get('note') || '').trim();
    const err = form.querySelector('[data-form-error]');
    if (!name) {
      err.textContent = R.nameRequired;
      form.querySelector('input[name="name"]').focus();
      return;
    }
    if (!events.length) {
      err.textContent = R.eventRequired;
      return;
    }
    err.textContent = '';
    const msg = [
      R.msgHeader,
      '',
      `${R.msgName}: ${name}`,
      `${R.msgGuests}: ${localDigits(guests, lang)}`,
      `${R.msgEvents}: ${events.join(', ')}`,
      note ? `${R.msgNote}: ${note}` : null,
      '',
      R.msgFooter,
    ]
      .filter((x) => x !== null)
      .join('\n');
    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener');
  };

  root.addEventListener('click', onClick);
  form?.addEventListener('submit', onSubmit);

  return () => {
    clearInterval(timer);
    root.removeEventListener('click', onClick);
    form?.removeEventListener('submit', onSubmit);
  };
}

/** Full-screen photo viewer: arrows, swipe and ←/→ step through, Esc or the backdrop closes. */
function openLightbox(photos, start, { t, lang, returnFocus }) {
  const box = document.querySelector('[data-lightbox]');
  const img = box.querySelector('[data-lightbox-img]');
  const count = box.querySelector('[data-lightbox-count]');
  const closeBtn = box.querySelector('[data-lightbox-close]');
  const prevBtn = box.querySelector('[data-lightbox-prev]');
  const nextBtn = box.querySelector('[data-lightbox-next]');
  const many = photos.length > 1;
  closeBtn.setAttribute('aria-label', t.gallery.close);
  prevBtn.setAttribute('aria-label', t.gallery.prev);
  nextBtn.setAttribute('aria-label', t.gallery.next);
  prevBtn.hidden = nextBtn.hidden = count.hidden = !many;

  let i = 0;
  const show = (k) => {
    i = (k + photos.length) % photos.length;
    img.src = photos[i];
    count.textContent = `${localDigits(i + 1, lang)} / ${localDigits(photos.length, lang)}`;
  };

  const ac = new AbortController();
  const on = (el, type, fn, opts) => el.addEventListener(type, fn, { ...opts, signal: ac.signal });
  const close = () => {
    ac.abort();
    box.hidden = true;
    img.removeAttribute('src');
    document.body.classList.remove('is-locked');
    returnFocus?.focus({ preventScroll: true });
  };

  on(box, 'click', (e) => {
    if (e.target.closest('[data-lightbox-prev]')) show(i - 1);
    else if (e.target.closest('[data-lightbox-next]')) show(i + 1);
    else if (e.target === box || e.target.closest('[data-lightbox-close]')) close();
  });
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape') close();
    else if (many && e.key === 'ArrowLeft') show(i - 1);
    else if (many && e.key === 'ArrowRight') show(i + 1);
  });
  let x0 = null;
  on(box, 'touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
  on(box, 'touchend', (e) => {
    if (x0 === null || !many) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) show(dx < 0 ? i + 1 : i - 1);
  });

  show(start);
  box.hidden = false;
  document.body.classList.add('is-locked');
  closeBtn.focus({ preventScroll: true });
}
