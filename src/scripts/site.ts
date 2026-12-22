import './reveal';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- fullscreen menu ---------- */
function initMenu() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  const closeButton = document.querySelector<HTMLButtonElement>('[data-menu-close]');
  if (!toggle || !menu) return;

  // Alles ausserhalb des Menüs wird inert, damit Tastatur und Screenreader im
  // Overlay bleiben und nicht hinter dem offenen Menü weiterlaufen.
  const behind = () =>
    Array.from(document.querySelectorAll<HTMLElement>('body > :not(#site-menu):not(script):not(style)'));

  const setOpen = (open: boolean, restoreFocus = true) => {
    menu.dataset.open = String(open);
    menu.inert = !open;
    toggle.setAttribute('aria-expanded', String(open));
    behind().forEach((element) => {
      element.inert = open;
    });
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) closeButton?.focus();
    else if (restoreFocus) toggle.focus();
  };

  const focusable = () =>
    Array.from(menu.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
      (element) => element.getClientRects().length > 0,
    );

  toggle.addEventListener('click', () => setOpen(menu.dataset.open !== 'true'));
  closeButton?.addEventListener('click', () => setOpen(false));
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false, false)));

  menu.addEventListener('keydown', (event) => {
    if (menu.dataset.open !== 'true') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusable();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

/* ---------- read progress ---------- */
let progressBound = false;
function bindProgress() {
  if (progressBound) return;
  progressBound = true;
  const update = () => {
    const bar = document.querySelector<HTMLElement>('[data-progress]');
    if (!bar) return;
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    bar.style.width = `${max > 0 ? Math.min(100, (doc.scrollTop / max) * 100) : 0}%`;
  };
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  document.addEventListener('astro:page-load', update);
}

/* ---------- counters ---------- */
function initCounters() {
  const counters = document.querySelectorAll<HTMLElement>('[data-count]');
  if (!counters.length) return;

  const finish = (el: HTMLElement) => {
    el.textContent = el.dataset.count ?? el.textContent;
  };

  if (reduced.matches || !('IntersectionObserver' in window)) {
    counters.forEach(finish);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        observer.unobserve(el);
        const target = Number(el.dataset.count);
        if (!Number.isFinite(target)) return;
        const duration = 1300;
        let start: number | null = null;
        const step = (now: number) => {
          start ??= now;
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          el.textContent = String(Math.round(target * eased));
          if (progress < 1) requestAnimationFrame(step);
          else finish(el);
        };
        requestAnimationFrame(step);
        // Guarantee the exact value even if the tab was backgrounded.
        window.setTimeout(() => finish(el), duration + 500);
      }),
    { threshold: 0.5 },
  );
  counters.forEach((el) => observer.observe(el));
}

/* ---------- hovering dog portraits ---------- */
function initDogPreview() {
  const preview = document.querySelector<HTMLElement>('[data-dog-preview]');
  if (!preview || !window.matchMedia('(hover: hover)').matches) return;
  const image = preview.querySelector('img');
  if (!image) return;

  document.querySelectorAll<HTMLElement>('[data-preview]').forEach((row) => {
    row.addEventListener('mouseenter', () => {
      image.src = row.dataset.preview ?? '';
      preview.dataset.on = 'true';
    });
    row.addEventListener('mouseleave', () => {
      preview.dataset.on = 'false';
    });
    row.addEventListener('mousemove', (event) => {
      preview.style.left = `${event.clientX}px`;
      preview.style.top = `${event.clientY}px`;
    });
  });
}

/* ---------- sport results: hover & subtle parallax ---------- */
let sportScrollBound = false;
function initSportResults() {
  const section = document.querySelector<HTMLElement>('[data-sport-section]');
  if (!section) return;

  const rows = section.querySelectorAll<HTMLElement>('[data-sport-row]');
  const capText = section.querySelector<HTMLElement>('[data-sport-cap]');
  const capScore = section.querySelector<HTMLElement>('[data-sport-score]');
  const avifSource = section.querySelector<HTMLSourceElement>('.sport-home-frame source[type="image/avif"]');
  const frameImg = section.querySelector<HTMLImageElement>('.sport-home-frame img');
  interface SportImage { src?: string; webp?: string; avif?: string; alt?: string }
  const showImage = (image: SportImage) => {
    if (!frameImg || !image.src) return;
    if (avifSource && image.avif) avifSource.srcset = image.avif;
    if (image.webp) frameImg.srcset = image.webp;
    frameImg.src = image.src;
    if (image.alt !== undefined) frameImg.alt = image.alt;
  };
  const rowImages = (row: HTMLElement): SportImage[] => {
    try {
      const parsed: unknown = JSON.parse(row.dataset.images ?? '[]');
      return Array.isArray(parsed) ? (parsed as SportImage[]) : [];
    } catch {
      return [];
    }
  };
  let cycleTimer: number | undefined;
  rows.forEach((row) => {
    const images = rowImages(row);
    const activate = () => {
      rows.forEach((item) => item.classList.remove('is-active'));
      row.classList.add('is-active');
      if (capText && row.dataset.cap) capText.textContent = row.dataset.cap;
      if (capScore && row.dataset.score) capScore.textContent = row.dataset.score;
      window.clearInterval(cycleTimer);
      let index = 0;
      if (images[index]) showImage(images[index]);
      if (images.length > 1) {
        cycleTimer = window.setInterval(() => {
          index = (index + 1) % images.length;
          showImage(images[index]);
        }, 3500);
      }
    };
    row.addEventListener('mouseenter', activate);
    row.addEventListener('focusin', activate);
    row.addEventListener('click', activate);
  });

  if (sportScrollBound || reduced.matches) return;
  sportScrollBound = true;
  const updateParallax = () => {
    const target = document.querySelector<HTMLElement>('[data-sport-section]');
    const img = target?.querySelector<HTMLElement>('.sport-home-frame img');
    if (!target || !img) return;
    const rect = target.getBoundingClientRect();
    const offset = Math.max(-24, Math.min(24, rect.top * -0.04));
    img.style.setProperty('--sport-parallax', `${offset.toFixed(1)}px`);
  };
  updateParallax();
  window.addEventListener('scroll', updateParallax, { passive: true });
}

function init() {
  initMenu();
  bindProgress();
  initCounters();
  initDogPreview();
  initSportResults();
}

document.addEventListener('astro:page-load', init);
