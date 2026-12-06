/* On-site booking flow: dates → room → guest details → Mercado Pago payment.
   Prices shown here are for display only; /api/checkout recomputes the total server-side. */
(function () {
  var root = document.querySelector('[data-booking]');
  if (!root) return;
  var cfg = JSON.parse(document.getElementById('booking-config').textContent);
  var t = cfg.t, lang = cfg.lang;
  var fmt = new Intl.NumberFormat(({ es: 'es-CO', de: 'de-DE' })[lang] || 'en-US', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  var dateFmt = new Intl.DateTimeFormat(({ es: 'es-CO', de: 'de-DE' })[lang] || 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  var $ = function (s, el) { return (el || root).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };

  var state = { step: 1, checkin: '', checkout: '', adults: 2, children: 0, room: null };
  var q = new URLSearchParams(location.search);

  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function parse(s) { return new Date(s + 'T00:00:00'); }
  function nights() {
    if (!state.checkin || !state.checkout) return 0;
    return Math.round((parse(state.checkout) - parse(state.checkin)) / 86400000);
  }
  function room() { return cfg.rooms.filter(function (r) { return r.id === state.room; })[0] || null; }
  function guests() { return state.adults + state.children; }
  function nightsWord(n) { return n === 1 ? t.night : t.nights; }

  // ---- Step 1: dates & guests
  var inEl = $('#b-in'), outEl = $('#b-out'), adEl = $('#b-ad'), chEl = $('#b-ch');
  var today = new Date();
  inEl.min = iso(today);
  var defIn = new Date(today); defIn.setDate(defIn.getDate() + 14);
  inEl.value = q.get('in') || iso(defIn);
  var defOut = parse(inEl.value); defOut.setDate(defOut.getDate() + 2);
  outEl.value = q.get('out') || iso(defOut);
  if (q.get('adults')) adEl.value = String(Math.min(4, Math.max(1, parseInt(q.get('adults'), 10) || 2)));
  if (q.get('room') && cfg.rooms.some(function (r) { return r.id === q.get('room'); })) state.room = q.get('room');

  function readStep1() {
    state.checkin = inEl.value; state.checkout = outEl.value;
    state.adults = parseInt(adEl.value, 10); state.children = parseInt(chEl.value, 10);
  }
  inEl.addEventListener('change', function () {
    var d = parse(inEl.value); d.setDate(d.getDate() + 1); outEl.min = iso(d);
    if (outEl.value <= inEl.value) { d.setDate(d.getDate() + 1); outEl.value = iso(d); }
    readStep1(); renderSummary();
  });
  [outEl, adEl, chEl].forEach(function (el) { el.addEventListener('change', function () { readStep1(); renderSummary(); }); });

  function validate1() {
    readStep1();
    if (!state.checkin || !state.checkout || nights() < 1) return t.err_dates;
    if (state.checkin < iso(new Date())) return t.err_past;
    if (nights() > cfg.maxNights) return t.err_long;
    return '';
  }

  // ---- Step 2: rooms
  function renderRooms() {
    var n = nights();
    $('[data-choices]').innerHTML = cfg.rooms.map(function (r) {
      var fits = guests() <= r.max;
      var sel = state.room === r.id;
      return '<div class="choice' + (sel ? ' is-selected' : '') + (fits ? '' : ' is-disabled') + '">' +
        '<img src="' + cfg.base + '/assets/img/' + r.img + '.jpg" alt="" loading="lazy">' +
        '<div><h3>' + esc(r.name) + '</h3><p>' + esc(r.beds) + ' · ' + esc(t.capacity.replace('{n}', r.max)) + '</p>' +
        '<p style="margin-top:8px">' + esc(r.text) + '</p></div>' +
        '<div class="choice-price"><strong>' + fmt.format(r.price * n) + '</strong>' +
        '<span>' + n + ' ' + nightsWord(n) + ' · ' + fmt.format(r.price) + ' / ' + t.night + '</span>' +
        (fits
          ? '<button type="button" class="btn ' + (sel ? 'btn--dark' : 'btn--outline') + '" data-room="' + r.id + '" aria-pressed="' + sel + '">' + (sel ? t.selected : t.select) + '</button>'
          : '<span>' + esc(t.too_many.replace('{n}', guests())) + '</span>') +
        '</div></div>';
    }).join('');
    $$('[data-room]').forEach(function (b) {
      b.addEventListener('click', function () { state.room = b.dataset.room; renderRooms(); renderSummary(); showError(2, ''); });
    });
  }
  function validate2() {
    var r = room();
    if (!r || guests() > r.max) return t.err_room;
    return '';
  }

  // ---- Step 3: guest
  var guestForm = $('[data-guest]');
  function guest() {
    var f = guestForm.elements;
    return {
      first: f.first.value.trim(), last: f.last.value.trim(), email: f.email.value.trim(),
      phone: f.phone.value.trim(), country: f.country.value.trim(), arrival: f.arrival.value.trim(),
      requests: f.requests.value.trim()
    };
  }
  function validate3() {
    var g = guest();
    if (!g.first || !g.last || !g.email || !g.phone || !g.country) return t.err_fields;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(g.email)) return t.err_email;
    if (!guestForm.elements.terms.checked) return t.err_terms;
    return '';
  }

  // ---- Navigation
  var validators = { 1: validate1, 2: validate2, 3: validate3 };
  function showError(step, msg) { var el = $('[data-error="' + step + '"]'); if (el) el.textContent = msg; }
  function go(step) {
    state.step = step;
    $$('[data-step]').forEach(function (s) { s.hidden = Number(s.dataset.step) !== step; });
    $$('[data-steps] li').forEach(function (li, i) {
      li.classList.toggle('is-active', i + 1 === step);
      li.classList.toggle('is-done', i + 1 < step);
    });
    if (step === 2) renderRooms();
    if (step === 4) $('[data-pay]').textContent = t.pay.replace('{total}', fmt.format(room().price * nights()));
    var h = $('[data-step="' + step + '"] h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollBy(0, -100);
    renderSummary();
  }
  $$('[data-next]').forEach(function (b) {
    b.addEventListener('click', function () {
      var step = Number(b.dataset.next);
      var err = validators[step]();
      showError(step, err);
      if (!err) go(step + 1);
    });
  });
  $$('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { go(Number(b.dataset.back) - 1); });
  });

  // ---- Summary
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function renderSummary() {
    var r = room(), n = nights();
    var el = $('[data-summary]');
    if (!state.checkin || n < 1) { return; }
    var rows = [
      [t.sum_dates, dateFmt.format(parse(state.checkin)) + ' → ' + dateFmt.format(parse(state.checkout))],
      [t.sum_nights, String(n)],
      [t.sum_guests, String(guests())]
    ];
    if (r) rows.unshift([t.sum_room, r.name]);
    el.innerHTML = '<h2>' + esc(t.sum_h) + '</h2>' +
      (r ? '<img class="summary-img" src="' + cfg.base + '/assets/img/' + r.img + '.jpg" alt="">' : '') +
      '<dl>' + rows.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') +
      (r ? '<div class="total"><dt>' + esc(t.total) + '</dt><dd>' + fmt.format(r.price * n) + '</dd></div>' : '') + '</dl>' +
      '<p class="small">' + esc(r ? t.taxes : t.sum_empty) + '</p>';
  }

  // ---- Payment
  function waText() {
    var r = room(), g = guest(), n = nights();
    return [t.wa_intro,
      t.sum_room + ': ' + r.name,
      t.sum_dates + ': ' + state.checkin + ' → ' + state.checkout + ' (' + n + ' ' + nightsWord(n) + ')',
      t.sum_guests + ': ' + state.adults + ' + ' + state.children,
      t.total + ': ' + fmt.format(r.price * n),
      g.first + ' ' + g.last + ' · ' + g.email + ' · ' + g.phone + ' · ' + g.country,
      g.arrival ? t.arrival + ': ' + g.arrival : '',
      g.requests ? g.requests : ''].filter(Boolean).join('\n');
  }
  var payBtn = $('[data-pay]');
  payBtn.addEventListener('click', function () {
    var err = validate1() || validate2() || validate3();
    if (err) { showError(4, err); return; }
    showError(4, '');
    var label = payBtn.textContent;
    payBtn.disabled = true; payBtn.textContent = t.paying;
    fetch(cfg.base + '/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lang: lang, room: state.room, checkin: state.checkin, checkout: state.checkout,
        adults: state.adults, children: state.children, guest: guest(), terms: true
      })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) { return { status: res.status, data: data }; });
    }).then(function (r) {
      if (r.status === 200 && r.data.url && /^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.[a-z]{2})?\//.test(r.data.url)) {
        window.location.href = r.data.url;
        return;
      }
      payBtn.disabled = false; payBtn.textContent = label;
      if (r.status === 503 || r.status === 404 || r.status === 405 || r.status === 501) showDemo();
      else showError(4, t.err_server);
    }).catch(function () {
      payBtn.disabled = false; payBtn.textContent = label;
      showDemo();
    });
  });
  function showDemo() {
    var box = $('[data-demo]');
    box.hidden = false;
    $('[data-demo-wa]').href = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(waText());
  }

  readStep1();
  if (state.room && q.get('in')) { go(2); } else {
    $$('[data-steps] li').forEach(function (li, i) { li.classList.toggle('is-active', i === 0); });
    renderSummary();
  }
})();
