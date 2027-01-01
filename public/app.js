/* Detail Lens v2 staging client. No personal data is collected; photos never leave the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var menu = null;
  var sid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  var state = { vehicle: 'car', size: null, tab: 'full', selected: null, condition: {}, answered: false };
  var SIZE_HINTS = { 'Coupe': '2-door', 'Sedan': '4-door car', 'Mini SUV/Crossover': 'compact SUV', 'Large SUV/Truck': 'full-size SUV, truck, van', 'Standard / Sport': 'sport, naked, cruiser', 'Touring / Bagger': 'hard bags, tourer, trike' };

  function track(event, extra) {
    var body = Object.assign({ event: event, sid: sid, vehicle: state.vehicle, size: state.size || undefined, tab: state.tab }, extra || {});
    try {
      var blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/events', blob))) {
        fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }

  function money(cents) { return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }); }
  function qualifier() { return menu && menu.source === 'square' ? 'Square price' : 'starting at'; }
  function pricePrefix() { return menu && menu.source === 'square' ? '' : 'Starting at '; }

  function priceFor(svc) {
    if (svc.flat) return svc.prices['*'];
    if (!state.size) return undefined;
    return svc.prices[state.size];
  }
  function visibleServices(tab) {
    return menu.services.filter(function (s) { return s.tab === tab && s.vehicle === state.vehicle && priceFor(s) !== undefined; });
  }

  function loadMenu() {
    return fetch('/api/menu', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) { menu = m; });
  }

  // ---- start paths
  function start() {
    $('stepVehicle').hidden = false;
    renderSizes();
    $('stepVehicle').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('startBtn').addEventListener('click', start);

  var stream = null;
  $('cameraBtn').addEventListener('click', function () {
    // Camera only on tap, optional. Preview stays on the device.
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showCamErr('Camera is not available in this browser. Use "Browse service prices" instead.'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (s) {
      stream = s; $('cam').srcObject = s; $('cameraBox').hidden = false; $('camErr').hidden = true; start();
    }).catch(function () { showCamErr('Camera permission was not granted. You can still use "Browse service prices".'); start(); });
  });
  function showCamErr(msg) { $('camErr').textContent = msg; $('camErr').hidden = false; }
  $('camStop').addEventListener('click', function () { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; $('cameraBox').hidden = true; });

  // ---- vehicle
  Array.prototype.forEach.call(document.querySelectorAll('.segBtn'), function (b) {
    b.addEventListener('click', function () {
      state.vehicle = b.getAttribute('data-vehicle'); state.size = null; state.selected = null;
      Array.prototype.forEach.call(document.querySelectorAll('.segBtn'), function (x) { x.classList.toggle('on', x === b); });
      $('stepCondition').hidden = true; $('stepPrice').hidden = true;
      renderSizes();
    });
  });
  function renderSizes() {
    var box = $('sizeChoices'); box.innerHTML = '';
    var sizes = (menu && menu.sizes && menu.sizes[state.vehicle]) || [];
    sizes.forEach(function (sz) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'choice' + (state.size === sz ? ' on' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', state.size === sz ? 'true' : 'false');
      b.innerHTML = esc(sz) + (SIZE_HINTS[sz] ? '<small>' + esc(SIZE_HINTS[sz]) + '</small>' : '');
      b.addEventListener('click', function () {
        state.size = sz; state.selected = null;
        renderSizes();
        track('vehicle_selected');
        if (state.vehicle === 'moto') { $('stepCondition').hidden = true; showPrices(); }
        else { $('stepCondition').hidden = false; $('stepCondition').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
      box.appendChild(b);
    });
  }

  // ---- condition
  Array.prototype.forEach.call(document.querySelectorAll('.opts'), function (group) {
    var q = group.getAttribute('data-q');
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-v');
        state.condition[q] = (v === 'yes') ? true : (v === 'no') ? false : v;
        Array.prototype.forEach.call(group.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
      });
    });
  });
  // defaults for unanswered optional questions: assume none (never upgrades)
  function conditionPayload() {
    var c = state.condition;
    return { petHair: c.petHair || 'none', stains: c.stains || 'none', odor: !!c.odor, sand: !!c.sand, lastDetail: c.lastDetail || 'recent', scope: c.scope || 'full' };
  }
  var reco = null;
  $('seePrice').addEventListener('click', function () {
    state.answered = true;
    track('condition_answered');
    fetch('/api/recommend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(conditionPayload()) })
      .then(function (r) { return r.json(); }).then(function (r) { reco = r; state.tab = r.scope === 'interior' ? 'interior' : r.scope === 'exterior' ? 'exterior' : 'full'; showPrices(); })
      .catch(function () { reco = null; showPrices(); });
  });

  // ---- prices
  function showPrices() {
    $('stepPrice').hidden = false;
    if (state.vehicle === 'moto' && ['full', 'ceramic', 'more'].indexOf(state.tab) < 0) state.tab = 'full';
    renderTabs(); renderPackages();
    $('stepPrice').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderTabs() {
    var nav = $('tabs'); nav.innerHTML = '';
    (menu.tabs || []).forEach(function (t) {
      if (!menu.services.some(function (s) { return s.tab === t.id && s.vehicle === state.vehicle; })) return;
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = t.label;
      b.className = state.tab === t.id ? 'on' : ''; b.setAttribute('aria-selected', state.tab === t.id ? 'true' : 'false');
      b.addEventListener('click', function () { if (state.tab !== t.id) { state.tab = t.id; state.selected = null; track('tab_switched', { tab: t.id }); } renderTabs(); renderPackages(); });
      nav.appendChild(b);
    });
  }
  var TAB_NOTES = {
    tint: 'Window tint is waitlist-only right now. Join the waitlist and we will confirm installer availability, film options and written pricing before scheduling. No date is held.',
    ppf: 'Paint protection film is quote only. A binding quote needs your year, make, model and 3 daylight paint photos.',
    correction: 'Paint correction needs exactly 3 close-up photos of the defects before a binding quote.',
    ceramic: 'Ceramic coating prices below are our Square prices for your size. Jay confirms the exact quote after reviewing your vehicle.'
  };
  function renderPackages() {
    $('tabNote').textContent = TAB_NOTES[state.tab] || '';
    var list = $('packages'); list.innerHTML = '';
    var recoBox = $('reco'); recoBox.hidden = true;
    var svcs = visibleServices(state.tab);
    var recoKey = reco && state.vehicle === 'car' ? reco.serviceKey : null;
    if (reco && state.vehicle === 'car' && ['full', 'interior', 'exterior'].indexOf(state.tab) >= 0) {
      var rs = svcs.filter(function (s) { return s.key === recoKey; })[0];
      if (rs) { recoBox.hidden = false; recoBox.innerHTML = '<strong>Recommended for you: ' + esc(rs.name) + '</strong><br>' + esc((reco.reasons || []).join(' ')); }
    }
    if (!svcs.length) { list.innerHTML = '<p class="note">No Square price is available for this combination right now.</p>'; }
    svcs.forEach(function (s) {
      var p = priceFor(s);
      var b = document.createElement('button'); b.type = 'button';
      var isReco = recoKey && s.key === recoKey;
      b.className = 'pkg' + (state.selected === s.key ? ' on' : '') + (isReco ? ' recommended' : '');
      b.innerHTML = '<span class="name">' + esc(s.name) + (isReco ? '<span class="tag">Recommended</span>' : '') + '</span><span class="price">' + pricePrefix() + money(p) + '<small>' + esc(qualifier()) + '</small></span>';
      b.addEventListener('click', function () { state.selected = s.key; renderPackages(); renderDetail(s); track('price_shown', { service: s.key, tier: s.tier || undefined }); });
      list.appendChild(b);
    });
    var sel = svcs.filter(function (s) { return s.key === state.selected; })[0];
    if (sel) renderDetail(sel); else { $('detail').hidden = true; }
    if (menu.stale) $('tabNote').textContent = ($('tabNote').textContent ? $('tabNote').textContent + ' ' : '') + 'Prices shown are starting prices from our latest saved price list.';
  }

  function renderDetail(s) {
    var d = $('detail'); d.hidden = false;
    var p = priceFor(s);
    var html = '<h3>' + esc(s.name) + '</h3><div class="big">' + pricePrefix() + money(p) + '<small>' + esc(qualifier()) + (s.flat ? '' : ' · ' + esc(state.size)) + '</small></div>';
    if (s.included && s.included.length) html += '<ul>' + s.included.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
    if (s.tier === 'silver' && (s.scope === 'full' || s.scope === 'exterior')) html += '<p class="note">Clay bar treatment is included in Gold and Platinum.</p>';
    if (s.jayReview) html += '<div class="review"><strong>Jay will review and send your exact quote.</strong></div>';
    if (s.interiorPhotos) html += photoBlock('interior', 1, 6, 'Add interior photos so Jay can confirm your exact quote. Gold Interior and above need interior photos before a binding quote.');
    if (s.defectPhotos) html += photoBlock('defect', s.defectPhotos, s.defectPhotos, 'Add exactly ' + s.defectPhotos + ' close-up photos of the paint defects.');
    if (s.scope === 'ppf') html += photoBlock('ppf', 1, 3, 'Add up to 3 daylight photos of the paint for your quote.');
    html += '<div class="cta">';
    if (s.mode === 'book' && s.bookUrl) {
      html += '<a class="btn gold" id="bookBtn" target="_blank" rel="noopener" href="' + esc(s.bookUrl) + '">Book this</a><p class="note">Opens Shine My Ride 757\'s Square booking page for ' + esc(s.name) + '. You pick the time there; nothing is confirmed until booking is complete.' + (s.jayReview ? ' For this service, Jay reviews and confirms your exact quote.' : '') + '</p>';
    } else if (s.mode === 'waitlist') {
      html += '<button class="btn gold" id="waitBtn" type="button">Join waitlist</button><div id="waitInfo" class="note" hidden>To join the window tint waitlist, text your vehicle year, make, model, ZIP code and requested windows to Jay at <a href="tel:+17576899821">(757) 689-9821</a>. Nothing is booked or held from this page.</div>';
    } else {
      html += '<button class="btn gold" id="quoteBtn" type="button">Request a quote</button><div id="quoteInfo" class="note" hidden>For a quote, text your year, make, model and photos to Jay at <a href="tel:+17576899821">(757) 689-9821</a>. Jay will review and send your exact quote.</div>';
    }
    html += '</div>';
    d.innerHTML = html;
    var book = $('bookBtn'); if (book) book.addEventListener('click', function () { track('book_clicked', { service: s.key, tier: s.tier || undefined }); });
    var wb = $('waitBtn'); if (wb) wb.addEventListener('click', function () { $('waitInfo').hidden = false; track('waitlist_clicked', { service: s.key }); });
    var qb = $('quoteBtn'); if (qb) qb.addEventListener('click', function () { $('quoteInfo').hidden = false; track('quote_requested', { service: s.key }); });
    wirePhotos();
    d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function photoBlock(kind, min, max, text) {
    return '<div class="photos" data-kind="' + kind + '" data-min="' + min + '" data-max="' + max + '"><div>' + esc(text) + '</div>' +
      '<div class="cta"><label class="btn ghost" style="text-align:center">Take or choose photos<input type="file" accept="image/*" ' + (max > 1 ? 'multiple' : '') + ' class="photoInput"></label></div>' +
      '<div class="thumbs"></div><div class="photoStatus note"></div><div class="stagingNote">Staging: not sent. Photos stay on this device only.</div></div>';
  }
  function wirePhotos() {
    Array.prototype.forEach.call(document.querySelectorAll('.photos'), function (box) {
      var input = box.querySelector('.photoInput');
      var max = Number(box.getAttribute('data-max')); var min = Number(box.getAttribute('data-min')); var kind = box.getAttribute('data-kind');
      var started = false;
      input.addEventListener('change', function () {
        if (!started) { started = true; track('photos_started', { service: state.selected || undefined }); }
        var files = Array.prototype.slice.call(input.files || []);
        var thumbs = box.querySelector('.thumbs'); thumbs.innerHTML = '';
        var use = files.slice(0, max);
        use.forEach(function (f) { var img = document.createElement('img'); img.alt = 'Preview'; img.src = URL.createObjectURL(f); thumbs.appendChild(img); });
        var st = box.querySelector('.photoStatus');
        if (kind === 'defect') st.textContent = use.length === 3 ? '3 of 3 close-up photos added.' : use.length + ' of 3 close-up photos added. Exactly 3 are needed.';
        else st.textContent = use.length + ' photo' + (use.length === 1 ? '' : 's') + ' added (preview only).';
        if (files.length > max) st.textContent += ' Only the first ' + max + ' are used.';
        // Staging: never uploaded. The server endpoint /api/photos is a disabled stub.
      });
    });
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  loadMenu().then(function () { track('opened'); }).catch(function () { showCamErr('Prices could not be loaded. Please call (757) 689-9821.'); });
})();
