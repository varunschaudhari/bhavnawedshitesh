import { CONTENT } from './content.js';
import { CONFIG } from './config.js';
import { renderContent, renderDoors, renderDots, bindContent } from './ui.js';

const params = new URLSearchParams(location.search);
// Personalised links: ?to=Name  → "श्री. रा. रा. Name" on the invitation
const guest = (params.get('to') || params.get('guest') || '').trim().slice(0, 60);
// Dev aid for screenshots: ?shot=4 skips the doors and jumps to a stop
const shot = params.has('shot') ? parseFloat(params.get('shot')) : null;

const $ = (sel) => document.querySelector(sel);
const els = {
  canvas: $('#scene'),
  loader: $('#loader'),
  loaderBar: $('[data-loader-bar]'),
  loaderText: $('[data-loader-text]'),
  doors: $('#doors'),
  doorsContent: $('[data-doors-content]'),
  content: $('[data-content]'),
  dots: $('[data-dots]'),
  langToggle: $('[data-lang-toggle]'),
  musicBtn: $('[data-music-toggle]'),
  audio: $('[data-music]'),
  toast: $('[data-toast]'),
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;

let lang = pickLanguage();
let exp = null;
let unbind = null;
let sections = [];

function pickLanguage() {
  const p = params.get('lang');
  if (p === 'en' || p === 'mr') return p;
  try {
    const s = localStorage.getItem('bh-lang');
    if (s === 'en' || s === 'mr') return s;
  } catch (e) {
    /* storage unavailable */
  }
  return 'mr';
}

// ── Toast ────────────────────────────────────────────────────────
let toastTimer = 0;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2600);
}

// ── Language / rendering ─────────────────────────────────────────
function applyLanguage(next) {
  const form = els.content.querySelector('[data-rsvp]');
  const saved = form
    ? {
        name: form.elements.name.value,
        guests: form.elements.guests.value,
        haldi: form.elements.haldi.checked,
        wedding: form.elements.wedding.checked,
        note: form.elements.note.value,
      }
    : null;

  lang = next;
  const t = CONTENT[lang];
  document.documentElement.lang = t.htmlLang;
  document.title = t.title;
  els.langToggle.textContent = t.switchLabel;
  els.langToggle.lang = lang === 'mr' ? 'en' : 'mr';
  els.loaderText.textContent = t.loader;

  unbind?.();
  els.content.innerHTML = renderContent(lang, { guest });
  els.dots.innerHTML = renderDots(lang);
  unbind = bindContent(els.content, lang, { toast });

  if (saved) {
    const f = els.content.querySelector('[data-rsvp]').elements;
    f.name.value = saved.name;
    f.guests.value = saved.guests;
    f.haldi.checked = saved.haldi;
    f.wedding.checked = saved.wedding;
    f.note.value = saved.note;
  }
  if (!els.doors.hidden) els.doorsContent.innerHTML = renderDoors(lang, { guest });

  exp?.setLanguage(lang);
  try {
    localStorage.setItem('bh-lang', lang);
  } catch (e) {
    /* storage unavailable */
  }
  measure();
}

els.langToggle.addEventListener('click', () => {
  const y = window.scrollY;
  const f = progressFromScroll();
  applyLanguage(lang === 'mr' ? 'en' : 'mr');
  // keep the guest at the same section after re-render
  const i = Math.round(f);
  if (sections[i]) window.scrollTo({ top: Math.abs(f - i) < 0.05 ? sections[i].top : y, behavior: 'instant' });
});

// ── Scroll → camera progress ─────────────────────────────────────
function measure() {
  sections = [...els.content.querySelectorAll('.stop')].map((el) => {
    const r = el.getBoundingClientRect();
    return { el, top: r.top + window.scrollY, h: r.height };
  });
  onScroll();
}

/** Fade cards in once their section is at least partly on screen. */
function reveal() {
  const vh = window.innerHeight;
  const y = window.scrollY;
  for (const s of sections) {
    if (s.top < y + vh * 0.88 && s.top + s.h > y + vh * 0.12) s.el.classList.add('is-in');
  }
}

const smoothstep = (t) => t * t * (3 - 2 * t);

/**
 * Each section "holds" the camera at its stop while its content scrolls
 * through the viewport; the camera glides to the next stop during the
 * last viewport-height of scrolling between sections.
 */
function progressFromScroll() {
  if (!sections.length) return 0;
  const vh = window.innerHeight;
  const y = window.scrollY;
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const holdStart = s.top;
    const holdEnd = s.top + Math.max(0, s.h - vh);
    if (y < holdStart) {
      if (i === 0) return 0;
      const p = sections[i - 1];
      const prevEnd = p.top + Math.max(0, p.h - vh);
      const k = Math.min(1, Math.max(0, (y - prevEnd) / Math.max(1, holdStart - prevEnd)));
      return i - 1 + smoothstep(k);
    }
    if (y <= holdEnd) return i;
  }
  return sections.length - 1;
}

let activeDot = -1;
let frozen = false;
function onScroll() {
  if (frozen) return;
  reveal();
  const f = progressFromScroll();
  exp?.setProgress(f);
  const i = Math.round(f);
  if (i !== activeDot) {
    activeDot = i;
    els.dots.querySelectorAll('[data-dot]').forEach((d) => d.classList.toggle('is-active', Number(d.dataset.dot) === i));
  }
  document.body.classList.toggle('is-scrolled', window.scrollY > 40);
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', measure);
if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe(els.content);

// ── Music ────────────────────────────────────────────────────────
// Music is on by default. Browsers only allow sound after the visitor's
// first tap or key press, so we try straight away (some browsers allow it)
// and again on every tap until it plays: in practice, the tap that opens
// the doors. The button shows the visitor's choice, so it reads "on" from
// the start; tapping it turns the music off.
let musicWanted = !!CONFIG.music;
let fadeId = 0;

if (CONFIG.music) {
  els.audio.src = CONFIG.music;
  els.audio.preload = 'metadata';
  els.audio.addEventListener('loadedmetadata', () => {
    els.musicBtn.hidden = false;
  });
  els.audio.addEventListener('error', () => {
    musicWanted = false;
    els.musicBtn.hidden = true;
  });
}

function showMusicState() {
  els.musicBtn.setAttribute('aria-pressed', String(musicWanted));
  els.musicBtn.classList.toggle('is-on', musicWanted);
}

function playMusic() {
  if (!musicWanted || !els.audio.paused) return;
  els.audio.volume = 0;
  els.audio
    .play()
    .then(() => fadeVolume(0.6, 1800))
    .catch(() => {}); // not allowed yet: the next tap tries again
}

function setMusic(on) {
  musicWanted = on && !!CONFIG.music;
  showMusicState();
  if (musicWanted) {
    playMusic();
  } else {
    fadeId++;
    els.audio.pause();
  }
}

// A timer, not animation frames: frames can stall while the screen is
// still (e.g. on the doors), which would leave the music silent.
function fadeVolume(to, ms) {
  const id = ++fadeId;
  const from = els.audio.volume;
  const t0 = performance.now();
  const timer = setInterval(() => {
    if (id !== fadeId) return clearInterval(timer); // paused or restarted meanwhile
    const k = Math.min(1, (performance.now() - t0) / ms);
    els.audio.volume = from + (to - from) * k;
    if (k >= 1) clearInterval(timer);
  }, 50);
}

// Any tap, click or key press lets the browser play sound, so each one
// starts the music if it should be playing and isn't. This also resumes
// it after the phone interrupts it (e.g. a call). The music button is
// left out: tapping it means "turn it off".
const nudgeMusic = (e) => {
  if (e.target instanceof Element && e.target.closest('[data-music-toggle]')) return;
  playMusic();
};
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(type, nudgeMusic, { capture: true, passive: true });
}

els.musicBtn.addEventListener('click', () => setMusic(!musicWanted));
document.addEventListener('visibilitychange', () => {
  if (!musicWanted) return;
  if (document.hidden) {
    fadeId++;
    els.audio.pause();
  } else {
    playMusic();
  }
});

showMusicState();
playMusic();

// ── Loader & doors ───────────────────────────────────────────────
function setLoader(p) {
  els.loaderBar.style.transform = `scaleX(${p})`;
}

function hideLoader() {
  els.loader.classList.add('is-done');
  setTimeout(() => els.loader.remove(), 900);
}

function showDoors() {
  els.doorsContent.innerHTML = renderDoors(lang, { guest });
  els.doors.hidden = false;
  document.body.classList.add('is-locked');
  // Download the song while the guest reads the doors, so it starts
  // as soon as they tap.
  if (musicWanted) els.audio.preload = 'auto';
  els.doors.addEventListener('click', (e) => {
    if (!e.target.closest('[data-open]')) return;
    openDoors();
  });
  requestAnimationFrame(() => els.doors.querySelector('[data-open]')?.focus({ preventScroll: true }));
}

function openDoors() {
  if (els.doors.classList.contains('is-opening')) return;
  els.doors.classList.add('is-opening');
  playMusic();
  setTimeout(() => {
    document.body.classList.remove('is-locked');
    document.body.classList.add('is-open');
  }, 700);
  setTimeout(() => {
    els.doors.hidden = true;
    els.doors.classList.remove('is-opening');
  }, reducedMotion ? 400 : 2100);
}

function hasWebGL2() {
  try {
    return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot() {
  applyLanguage(lang);
  setLoader(0.12);

  const fonts = document.fonts
    ? Promise.race([Promise.all([document.fonts.load('600 64px "Laila"', 'भावना हितेश'), document.fonts.ready]), timeout(4000)])
    : Promise.resolve();

  if (hasWebGL2()) {
    try {
      const mod = await import('./scene/scene.js');
      setLoader(0.5);
      await fonts;
      setLoader(0.62);
      await nextFrame();
      exp = mod.createExperience(els.canvas, { lowPower, reducedMotion });
      exp.setLanguage(lang);
      setLoader(0.85);
      await nextFrame();
      measure();
      exp.jumpTo(shot ?? progressFromScroll());
      exp.warmup();
      exp.start();
      document.body.classList.add('has-webgl');
    } catch (err) {
      console.error('3D scene failed to start:', err);
      fallback();
    }
  } else {
    await fonts;
    fallback();
  }

  setLoader(1);
  await timeout(250);
  document.body.classList.remove('is-loading');
  hideLoader();

  if (shot !== null) {
    // Static preview of one stop (used for screenshots): shift the content
    // instead of scrolling so headless capture stays aligned.
    const i = Math.round(shot);
    measure();
    frozen = true;
    const pin = () => {
      const el = sections[i]?.el;
      if (el) els.content.style.transform = `translateY(${-el.offsetTop}px)`;
    };
    pin();
    setInterval(pin, 200);
    sections.forEach((s) => s.el.classList.add('is-in'));
    els.dots.querySelectorAll('[data-dot]').forEach((d) => d.classList.toggle('is-active', Number(d.dataset.dot) === i));
    exp?.jumpTo(shot);
    document.body.classList.add('is-open');
    return;
  }
  showDoors();
}

function fallback() {
  document.body.classList.add('no-webgl');
  setTimeout(() => toast(CONTENT[lang].noWebgl), 2500);
}

boot();
