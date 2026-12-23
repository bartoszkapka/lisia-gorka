/* =========================================================
   Lisia Górka — main.js
   - Loads content from /content/site.json
   - Renders dynamic sections in 4 languages (PL/DE/EN/CS)
   - Handles header scroll, sticky submenu scroll-spy, mobile nav, language switcher
   ========================================================= */

(function () {
  'use strict';

  const CONTENT_URL = '/content/site.json';
  const LANGS = ['pl', 'de', 'en', 'cs'];
  const LS_LANG_KEY = 'lg_lang';

  // -----------------------------------------------------
  // Helpers
  // -----------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let currentLang = detectInitialLang();
  let cachedData = null;

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem(LS_LANG_KEY);
      if (saved && LANGS.includes(saved)) return saved;
    } catch (e) {}
    // Default to Polish (primary audience). Other languages must be chosen explicitly.
    return 'pl';
  }

  // Pick translation for a field. Accepts string OR {pl, de, en, cs}.
  function t(value) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object') {
      return value[currentLang] || value.pl || value.en || Object.values(value)[0] || '';
    }
    return String(value);
  }

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) el.textContent = value;
  };
  const setHTML = (id, value) => {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) el.innerHTML = value;
  };
  const setAttr = (id, attr, value) => {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) el.setAttribute(attr, value);
  };
  // Per-language list: {pl: [...], de: [...]}. Falls back to Polish.
  const tList = (value) => {
    if (Array.isArray(value)) return value;
    if (!value) return [];
    return value[currentLang] || value.pl || [];
  };
  const numLabel = (n) => String(n + 1).padStart(2, '0');

  // -----------------------------------------------------
  // Content loading
  // -----------------------------------------------------
  async function loadContent() {
    try {
      const res = await fetch(`${CONTENT_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn('[Lisia Górka] Could not load site.json — using baked HTML.', err);
      return null;
    }
  }

  // Winter photo from 15 November to 14 March, summer photo otherwise.
  // Keep in step with the inline script next to #hero-image in index.html.
  function isWinter(date = new Date()) {
    const day = (date.getMonth() + 1) * 100 + date.getDate();
    return day >= 1115 || day < 315;
  }

  // -----------------------------------------------------
  // Hero rendering
  // -----------------------------------------------------
  function renderHero(hero) {
    if (!hero) return;
    const photo = isWinter() ? (hero.image_winter || hero.image) : hero.image;
    const heroImg = document.getElementById('hero-image');
    if (photo && heroImg && heroImg.getAttribute('src') !== photo) heroImg.src = photo;
    setAttr('hero-image', 'alt', t(hero.image_alt));
    setText('hero-eyebrow', t(hero.eyebrow));
    setText('hero-subline', t(hero.subline));

    const headline = t(hero.headline);
    if (headline) {
      const h1 = document.getElementById('hero-headline');
      if (h1) h1.textContent = headline;
    }

    const stats = document.getElementById('hero-stats');
    if (stats && hero.stats) stats.innerHTML = statsHtml(hero.stats);

    if (hero.cta_primary) {
      const label = t(hero.cta_primary.label);
      const url = hero.cta_primary.url;
      const btn = document.getElementById('hero-cta-primary');
      if (btn) {
        btn.innerHTML = `${escapeHtml(label)} <span class="arrow" aria-hidden="true">→</span>`;
        btn.href = url;
        const external = /^https?:\/\//.test(url) && !url.includes(location.host);
        if (external) { btn.target = '_blank'; btn.rel = 'noopener'; }
        else { btn.removeAttribute('target'); btn.removeAttribute('rel'); }
      }
      const navBtn = document.getElementById('nav-cta-book');
      if (navBtn) { navBtn.textContent = label; navBtn.href = url; }
    }

    if (hero.cta_secondary) {
      const label = t(hero.cta_secondary.label);
      const btn = document.getElementById('hero-cta-secondary');
      if (btn) { btn.textContent = label; btn.href = hero.cta_secondary.url; }
    }
  }

  // -----------------------------------------------------
  // Sections rendering
  // -----------------------------------------------------
  function renderSections(sections) {
    const container = document.getElementById('sections');
    if (!container || !sections) return;

    const submenuInner = document.getElementById('submenu-inner');
    if (submenuInner) submenuInner.innerHTML = '';
    container.innerHTML = '';

    sections.forEach((sec, i) => {
      const sectionEl = document.createElement('section');
      sectionEl.id = sec.id;
      sectionEl.className = 'section';

      const layout = LAYOUTS[sec.image_position] ? sec.image_position : 'right';
      sectionEl.classList.add(`section-${layout}`);
      if (layout === 'left') sectionEl.classList.add('image-left');
      if (layout === 'grid') sectionEl.classList.add('section-grid-features');

      const title = t(sec.title);
      const eyebrow = t(sec.eyebrow) || numLabel(i);
      const inner = `<div class="container">${LAYOUTS[layout](sec, {
        head: `<div class="eyebrow">${escapeHtml(eyebrow)}</div><h2>${escapeHtml(title)}</h2>`,
        content: t(sec.content),
        items: sec.items || [],
        title
      })}</div>`;

      sectionEl.innerHTML = inner;
      container.appendChild(sectionEl);

      if (submenuInner) {
        const a = document.createElement('a');
        a.href = `#${sec.id}`;
        a.dataset.section = sec.id;
        a.innerHTML = `<span class="submenu-num">${numLabel(i)}</span>${escapeHtml(title)}`;
        submenuInner.appendChild(a);
      }
    });

    initRevealObserver();
    initScrollSpy();
    initGallery(container);
  }

  // -----------------------------------------------------
  // Section layouts (key = image_position in site.json)
  // -----------------------------------------------------
  const ICONS = {
    sauna: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 1.5 2C10.5 8 10.5 5.5 12 3z"/><path d="M5 21h14"/>',
    tub: '<path d="M3 12h18v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M8 9c-1.5-2 1.5-3 0-5M12 9c-1.5-2 1.5-3 0-5M16 9c-1.5-2 1.5-3 0-5"/>',
    bike: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 9h6l3.5 7.5M9 9l3.5 7.5L15 9M7.5 6.5H10M15 9l-1-3h2.5"/>',
    play: '<path d="M4 21V5h6v16M4 9h6M4 13h6M4 17h6M10 7c5 0 4 12 10 12"/>',
    grill: '<path d="M4 10h16a8 8 0 0 1-16 0zM9 17l-2 4M15 17l2 4M9 7c-1-1.5 1-2 0-4M14 7c-1-1.5 1-2 0-4"/>',
    tree: '<path d="M12 21v-9M12 16l3-2"/><path d="M12 3a5 5 0 0 0-5 5 4 4 0 0 0 1 8h8a4 4 0 0 0 1-8 5 5 0 0 0-5-5z"/>',
    roof: '<path d="M2 11 12 4l10 7zM5 11v10M19 11v10M8 16h8M12 16v5"/>',
    deck: '<path d="M3 15h18M3 19h18M5 15V8M12 15V8M19 15V8M5 11h14"/>',
    house: '<path d="M3 11 12 4l9 7M5 9.5V20h14V9.5M10 20v-6h4v6"/>',
    door: '<path d="M6 21V3h12v18M3 21h18M14.5 12v1"/>',
    bed: '<path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3H3"/><circle cx="7" cy="7.5" r="1.5"/>',
    star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    area: '<path d="M4 9V4h5M20 15v5h-5M4 4l16 16"/>',
    bath: '<path d="M4 21V7a4 4 0 0 1 8 0M8 10a4 4 0 0 1 8 0zM9 14v1M12 14v1M15 14v1M9 18v1M12 18v1M15 18v1"/>',
    air: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    dishes: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M7.5 5.5h2"/><circle cx="12" cy="14.5" r="3.5"/>',
    coffee: '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 6V3M12.5 6V3"/>',
    wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.7 12.5a9.3 9.3 0 0 1 12.6 0M8.9 16a4.6 4.6 0 0 1 6.2 0M12 19.5v.01"/>',
    forest: '<path d="M9 3 4 10h2.5L3 16h12l-3.5-6H14zM9 16v5M16 6l1-1.5 4 5.5h-2l3 6h-4M18 16v5"/>',
    wave: '<path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
    lighthouse: '<path d="M9.5 9 8 21h8L14.5 9M8 9h8M10 9V5h4v4M10 5l2-2 2 2M8.8 15h6.4M5 21h14M18 6l3-1M18 8l3 1M6 6 3 5M6 8 3 9"/>',
    projector: '<rect x="2" y="8" width="20" height="10" rx="2"/><circle cx="15.5" cy="13" r="2.5"/><path d="M6 12h3M6 18v2M18 18v2"/>'
  };

  const icon = (name) => ICONS[name]
    ? `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg></span>`
    : '';

  const img = (src, alt) => src
    ? `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" loading="lazy">`
    : '';

  const splitLine = (line) => line.split('|').map(part => part.trim());

  // Each entry is "36 | sleeping places" or "36 | sleeping places | bed" (last part = icon)
  function statsHtml(stats) {
    return tList(stats).map(line => {
      const [value, label = '', iconName] = splitLine(line);
      return `<li>${icon(iconName)}<div><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div></li>`;
    }).join('');
  }

  // Each entry is "Wi-Fi" or "Wi-Fi | wifi" (last part = icon)
  function factsHtml(facts) {
    return tList(facts).map(line => {
      const [label, iconName] = splitLine(line);
      return `<li>${icon(iconName)}<span>${escapeHtml(label)}</span></li>`;
    }).join('');
  }

  const iconList = (items) => `<ul class="icon-list">${items.map(item => `
    <li>${icon(item.icon)}<div><h3>${escapeHtml(t(item.title))}</h3><p>${escapeHtml(t(item.text))}</p></div></li>`).join('')}</ul>`;

  function textAndImage(sec, { head, content, title }) {
    return `
      <div class="section-grid">
        <div class="section-content reveal">${head}${content}</div>
        <div class="section-image reveal">${img(sec.image, t(sec.image_alt) || title)}</div>
      </div>`;
  }

  const LAYOUTS = {
    right: textAndImage,
    left: textAndImage,

    grid: (sec, { head, content }) => `
      <div class="section-grid">
        <div class="section-content reveal">${head}${content}</div>
      </div>`,

    map: (sec, { head, content, title }) => `
      <div class="section-grid">
        <div class="section-content reveal">${head}${content}</div>
        <div class="map-frame reveal">
          <iframe src="${escapeAttr(getMapEmbed())}" loading="lazy"
            referrerpolicy="no-referrer-when-downgrade" title="${escapeAttr(title)}"></iframe>
        </div>
      </div>`,

    // Heading beside text, wide photo below
    wide: (sec, { head, content, title }) => `
      <div class="split-head reveal"><div>${head}</div><div class="rich">${content}</div></div>
      <div class="wide-image reveal">${img(sec.image, t(sec.image_alt) || title)}</div>`,

    // Tinted panel with photo cards and a row of short facts
    cards: (sec, { head, content, items }) => `
      <div class="panel panel-tint">
        <div class="split-head"><div>${head}</div><div class="rich">${content}</div></div>
        <div class="photo-cards">${items.map(item => `
          <article>
            <div class="photo">${img(item.image, t(item.title))}</div>
            <h3>${escapeHtml(t(item.title))}</h3>
            <p>${escapeHtml(t(item.text))}</p>
          </article>`).join('')}
        </div>
        <ul class="facts">${factsHtml(sec.facts)}</ul>
      </div>`,

    // Icon list beside a tall photo
    features: (sec, { head, content, items, title }) => `
      <div class="features">
        <div class="reveal">${head}<div class="rich">${content}</div>${iconList(items)}</div>
        <div class="tall-image reveal">${img(sec.image, t(sec.image_alt) || title)}</div>
      </div>`,

    // Dark panel for groups and celebrations
    event: (sec, { head, content, items, title }) => `
      <div class="panel panel-night">
        <div class="split-head">
          <div>${head}<ul class="stats">${statsHtml(sec.stats)}</ul></div>
          <div class="rich">${content}${sec.cta ? `
            <div class="event-cta">
              <a class="btn btn-primary" href="${escapeAttr(sec.cta.url)}">${escapeHtml(t(sec.cta.label))} <span class="arrow" aria-hidden="true">→</span></a>
              ${phoneLink('btn btn-ghost-light')}
            </div>` : ''}
          </div>
        </div>
        <div class="event-photos">
          ${img(sec.image, t(sec.image_alt) || title)}
          ${img(sec.image2, t(sec.image2_alt) || title)}
        </div>
        ${iconList(items)}
      </div>`,

    // Text and distances beside a photo
    places: (sec, { head, content, items, title }) => `
      <div class="features features-flip">
        <div class="reveal">${head}<div class="rich">${content}</div>
          <dl class="distances">${items.map(item => `
            <div><dt>${icon(item.icon)}${escapeHtml(t(item.title))}</dt><dd>${escapeHtml(t(item.text))}</dd></div>`).join('')}
          </dl>
        </div>
        <div class="tall-image reveal">${img(sec.image, t(sec.image_alt) || title)}</div>
      </div>`,

    gallery: (sec, { head, content, items }) => `
      <div class="section-head reveal">${head}<div class="rich">${content}</div></div>
      <div class="gallery">${items.map((item, i) => `
        <button type="button" data-photo="${i}">${img(item.image, t(item.title))}</button>`).join('')}
      </div>`,

    faq: (sec, { head, content, items }) => `
      <div class="faq">
        <div class="section-head">${head}<div class="rich">${content}</div></div>
        <div>${items.map(item => `
          <details><summary>${escapeHtml(t(item.title))}</summary><p>${escapeHtml(t(item.text))}</p></details>`).join('')}
        </div>
      </div>`
  };

  function phoneLink(className) {
    const c = __cachedContact;
    if (!c || !c.phone) return '';
    return `<a class="${className}" href="tel:${escapeAttr(c.phone.replace(/\s+/g, ''))}">${escapeHtml(c.phone_label || c.phone)}</a>`;
  }

  // -----------------------------------------------------
  // Gallery lightbox
  // -----------------------------------------------------
  function initGallery(root) {
    const dialog = document.getElementById('lightbox');
    const photos = $$('[data-photo]', root);
    if (!dialog || !photos.length) return;

    const big = $('img', dialog);
    const caption = $('p', dialog);
    let index = 0;
    const show = (i) => {
      index = (i + photos.length) % photos.length;
      const source = $('img', photos[index]);
      big.src = source.src;
      big.alt = source.alt;
      caption.textContent = source.alt;
    };

    photos.forEach((btn, i) => btn.addEventListener('click', () => { show(i); dialog.showModal(); }));
    // Assigned (not added) because sections re-render on language change
    $('[data-prev]', dialog).onclick = () => show(index - 1);
    $('[data-next]', dialog).onclick = () => show(index + 1);
    dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
    dialog.onkeydown = (e) => {
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    };
  }

  // -----------------------------------------------------
  // Closing banner
  // -----------------------------------------------------
  function renderClosing(closing) {
    const el = document.getElementById('closing');
    if (!el || !closing) return;
    setAttr('closing-image', 'src', closing.image);
    setText('closing-title', t(closing.title));
    setText('closing-text', t(closing.text));
    const phone = document.getElementById('closing-phone');
    if (phone) phone.innerHTML = phoneLink('btn btn-ghost-light');
    el.hidden = false;
  }

  // Sections render after load, so the browser cannot jump to /#imprezy by itself
  function scrollToHash() {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
  }

  // -----------------------------------------------------
  // Contact rendering
  // -----------------------------------------------------
  function renderContact(contact) {
    if (!contact) return;

    // Address (might be array OR {lang: [array]} OR array of {lang: ...})
    let addressArray = [];
    if (Array.isArray(contact.address_lines)) {
      // Could be plain array of strings, or array of {pl: "..", de: ".."}
      addressArray = contact.address_lines.map(line => t(line));
    } else if (typeof contact.address_lines === 'object' && contact.address_lines) {
      // {pl: [...], de: [...], ...}
      const langArr = contact.address_lines[currentLang]
        || contact.address_lines.pl
        || Object.values(contact.address_lines)[0]
        || [];
      addressArray = Array.isArray(langArr) ? langArr : [String(langArr)];
    }

    if (addressArray.length) {
      setHTML('contact-address', addressArray.map(escapeHtml).join('<br>'));
      setText('footer-address', addressArray.join(', '));
    }

    if (contact.phone) {
      const phoneHref = `tel:${contact.phone.replace(/\s+/g, '')}`;
      const label = contact.phone_label || contact.phone;
      const a = document.getElementById('contact-phone');
      if (a) { a.href = phoneHref; a.textContent = label; }
      const fp = document.getElementById('footer-phone');
      if (fp) { fp.href = phoneHref; fp.textContent = label; }
    }

    if (contact.email) {
      const a = document.getElementById('contact-email');
      if (a) { a.href = `mailto:${contact.email}`; a.textContent = contact.email; }
      const fe = document.getElementById('footer-email');
      if (fe) { fe.href = `mailto:${contact.email}`; fe.textContent = contact.email; }
    }

    if (contact.map_embed) {
      const mapWrap = document.getElementById('contact-map');
      if (mapWrap) {
        const iframe = mapWrap.querySelector('iframe');
        if (iframe) iframe.src = contact.map_embed;
      }
    }

    if (contact.map_link) {
      const lnk = document.getElementById('contact-map-link');
      if (lnk) lnk.href = contact.map_link;
    }

    setHTML('contact-directions', t(contact.directions));
  }

  // -----------------------------------------------------
  // UI strings (nav, footer labels, page hero text on subpages)
  // -----------------------------------------------------
  function renderUi(ui) {
    if (!ui) return;
    // Generic data-i18n: text content of element
    $$('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const val = t(ui[key]);
      if (val) el.textContent = val;
    });
    // data-i18n-html: innerHTML (for richer content)
    $$('[data-i18n-html]').forEach(el => {
      const key = el.dataset.i18nHtml;
      const val = t(ui[key]);
      if (val) el.innerHTML = val;
    });
    // data-i18n-attr="attr:key" e.g. data-i18n-attr="aria-label:nav_contact"
    $$('[data-i18n-attr]').forEach(el => {
      const spec = el.dataset.i18nAttr;
      const [attr, key] = spec.split(':');
      const val = t(ui[key]);
      if (attr && val) el.setAttribute(attr, val);
    });
  }

  // -----------------------------------------------------
  // Language switching
  // -----------------------------------------------------
  function initLangSwitcher() {
    $$('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
    });
    updateLangButtons();
  }

  function setLanguage(lang) {
    if (!LANGS.includes(lang) || lang === currentLang) return;
    currentLang = lang;
    try { localStorage.setItem(LS_LANG_KEY, lang); } catch (e) {}
    document.documentElement.lang = lang;
    updateLangButtons();
    if (cachedData) applyAll(cachedData);
  }

  function updateLangButtons() {
    $$('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
      btn.setAttribute('aria-pressed', btn.dataset.lang === currentLang ? 'true' : 'false');
    });
  }

  // -----------------------------------------------------
  // Apply all (used on initial render + lang switch)
  // -----------------------------------------------------
  function applyAll(data) {
    __cachedContact = data.contact;
    if (data.hero) renderHero(data.hero);
    if (data.sections) renderSections(data.sections);
    if (data.closing) renderClosing(data.closing);
    if (data.contact) renderContact(data.contact);
    if (data.ui) renderUi(data.ui);
  }

  // Helper: get map embed URL (for the homepage map section)
  let __cachedContact = null;
  function getMapEmbed() {
    return (__cachedContact && __cachedContact.map_embed) || '';
  }

  // -----------------------------------------------------
  // Header scroll
  // -----------------------------------------------------
  function initHeaderScroll() {
    const header = document.getElementById('site-header');
    if (!header) return;
    if (header.classList.contains('dark-bg')) return;
    const onScroll = () => {
      if (window.scrollY > 80) header.classList.add('scrolled');
      else header.classList.remove('scrolled');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // -----------------------------------------------------
  // Sticky submenu scroll-spy
  // -----------------------------------------------------
  let updateScrollSpy = null;

  function initScrollSpy() {
    const submenu = document.getElementById('submenu');
    const bar = document.getElementById('submenu-inner');
    if (!submenu || !bar) return;
    const links = $$('a', bar);
    const sections = links
      .map(a => document.getElementById(a.dataset.section))
      .filter(Boolean);
    if (!sections.length) return;

    let activeId = null;
    const setActive = (id) => {
      if (id === activeId) return;
      activeId = id;
      links.forEach(a => {
        const isActive = a.dataset.section === id;
        a.classList.toggle('active', isActive);
        // On narrow screens the bar overflows: bring the active link to its middle
        if (isActive) {
          bar.scrollTo({
            left: a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
          });
        }
      });
    };

    // Active = the last section that starts above a line one third down the screen
    updateScrollSpy = () => {
      const line = window.innerHeight / 3;
      const passed = sections.filter(s => s.getBoundingClientRect().top <= line);
      setActive((passed[passed.length - 1] || sections[0]).id);
    };
    updateScrollSpy();
  }

  // Bound once; sections (and updateScrollSpy) are rebuilt on every language change
  function bindScrollSpy() {
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (updateScrollSpy) updateScrollSpy();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  // -----------------------------------------------------
  // Mobile menu
  // -----------------------------------------------------
  function initMobileMenu() {
    const openBtn = document.getElementById('menu-open');
    const closeBtn = document.getElementById('menu-close');
    const nav = document.getElementById('header-nav');
    if (!openBtn || !nav) return;
    const open = () => {
      nav.classList.add('is-open');
      document.body.classList.add('menu-open');
    };
    const close = () => {
      nav.classList.remove('is-open');
      document.body.classList.remove('menu-open');
    };
    openBtn.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    $$('a', nav).forEach(a => a.addEventListener('click', close));
  }

  // -----------------------------------------------------
  // Reveal animation observer
  // -----------------------------------------------------
  function initRevealObserver() {
    const els = $$('.reveal');
    if (!els.length) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          obs.unobserve(e.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    els.forEach(el => obs.observe(el));
  }

  // -----------------------------------------------------
  // Footer year
  // -----------------------------------------------------
  function setYear() {
    const y = document.getElementById('footer-year');
    if (y) y.textContent = new Date().getFullYear();
  }

  // -----------------------------------------------------
  // Escapers
  // -----------------------------------------------------
  function escapeHtml(s) {
    if (s == null) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function escapeAttr(s) { return escapeHtml(s); }

  // -----------------------------------------------------
  // Init
  // -----------------------------------------------------
  async function init() {
    setYear();
    document.documentElement.lang = currentLang;
    initHeaderScroll();
    initMobileMenu();
    initLangSwitcher();
    initRevealObserver();
    bindScrollSpy();

    const data = await loadContent();
    if (!data) return;
    cachedData = data;
    applyAll(data);
    scrollToHash();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
