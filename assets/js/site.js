(function () {
  var doc = document, body = doc.body;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header: transparent over heroes, solid after scrolling
  var header = doc.querySelector('.site-header');
  var hasHero = doc.querySelector('.hero, .page-hero');
  function onScroll() {
    if (header) header.classList.toggle('is-solid', !hasHero || window.scrollY > 60);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Full-screen menu
  var menuBtn = doc.querySelector('.menu-btn');
  var menu = doc.getElementById('site-menu');
  var closeBtn = doc.querySelector('.menu-close');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) closeBtn.focus(); else menuBtn.focus();
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () { setMenu(true); });
    closeBtn.addEventListener('click', function () { setMenu(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && body.classList.contains('menu-open')) setMenu(false);
    });
    menu.querySelectorAll('ol a').forEach(function (a) {
      a.addEventListener('mouseenter', function () {
        menu.querySelectorAll('.menu-media img').forEach(function (img) {
          img.classList.toggle('is-on', img.dataset.for === a.dataset.img);
        });
      });
    });
  }

  // Reveal on scroll
  var items = doc.querySelectorAll('.reveal, .reveal-img');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // Gentle parallax on interlude images
  var par = doc.querySelectorAll('[data-parallax]');
  if (par.length && !reduce) {
    var ticking = false;
    function move() {
      par.forEach(function (img) {
        var r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
        img.style.transform = 'translate3d(0,' + (p * -8).toFixed(2) + '%,0)';
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
    move();
  }

  // Horizontal "worlds" scroller
  var track = doc.querySelector('[data-track]');
  if (track) {
    doc.querySelectorAll('[data-scroll]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = track.querySelector('.world');
        var step = card ? card.getBoundingClientRect().width + 24 : 400;
        track.scrollBy({ left: step * Number(b.dataset.scroll), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
  }

  // Home booking bar: sensible default dates
  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  var bar = doc.querySelector('[data-bookbar]');
  if (bar) {
    var inEl = bar.querySelector('[name=in]'), outEl = bar.querySelector('[name=out]');
    var today = new Date();
    inEl.min = iso(today);
    if (!inEl.value) { var a = new Date(today); a.setDate(a.getDate() + 14); inEl.value = iso(a); }
    function syncOut() {
      var d = new Date(inEl.value + 'T00:00:00'); d.setDate(d.getDate() + 1);
      outEl.min = iso(d);
      if (!outEl.value || outEl.value <= inEl.value) { d.setDate(d.getDate() + 1); outEl.value = iso(d); }
    }
    syncOut();
    inEl.addEventListener('change', syncOut);
  }

  // Event enquiry form -> WhatsApp message (no backend needed)
  var form = doc.querySelector('[data-wa-form]');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var lines = [form.dataset.intro];
      form.querySelectorAll('[data-label]').forEach(function (f) {
        if (f.value.trim()) lines.push(f.dataset.label + ': ' + f.value.trim());
      });
      window.open('https://wa.me/' + form.dataset.phone + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }
})();
