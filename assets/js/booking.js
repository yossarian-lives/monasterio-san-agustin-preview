/* Book page: pick dates and guests, then hand off to the hotel's Paxer booking engine
   (the form submits as a GET to monasteriosanagustin.com-book.direct with the dates filled in). */
(function () {
  var form = document.querySelector('[data-paxer]');
  if (!form) return;
  var cfg = JSON.parse(document.getElementById('booking-config').textContent);
  var t = cfg.t;
  var q = new URLSearchParams(location.search);
  var inEl = form.querySelector('[name=checkin]'), outEl = form.querySelector('[name=checkout]');
  var adEl = form.querySelector('[name=totalAdults]'), err = form.querySelector('[data-error]');

  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function parse(s) { return new Date(s + 'T00:00:00'); }

  var today = new Date();
  inEl.min = iso(today);
  var defIn = new Date(today); defIn.setDate(defIn.getDate() + 14);
  inEl.value = q.get('in') || iso(defIn);
  var defOut = parse(inEl.value); defOut.setDate(defOut.getDate() + 2);
  outEl.value = q.get('out') || iso(defOut);
  if (q.get('adults')) adEl.value = String(Math.min(4, Math.max(1, parseInt(q.get('adults'), 10) || 2)));

  function syncOut() {
    var d = parse(inEl.value); d.setDate(d.getDate() + 1); outEl.min = iso(d);
    if (outEl.value <= inEl.value) { d.setDate(d.getDate() + 1); outEl.value = iso(d); }
  }
  syncOut();
  inEl.addEventListener('change', syncOut);

  form.addEventListener('submit', function (e) {
    var n = Math.round((parse(outEl.value) - parse(inEl.value)) / 86400000);
    var msg = '';
    if (!inEl.value || !outEl.value || !(n >= 1)) msg = t.err_dates;
    else if (inEl.value < iso(new Date())) msg = t.err_past;
    else if (n > cfg.maxNights) msg = t.err_long;
    err.textContent = msg;
    if (msg) e.preventDefault();
  });
})();
