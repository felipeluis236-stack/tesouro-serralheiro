/* Checkout transparente + rastreamento (Pixel da Meta, Utmify). Configuração em config.js */
(function () {
  'use strict';
  var C = window.CFG || {};
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /* ---------- Imagens ---------- */
  (function () {
    var imgs = document.querySelectorAll('img[src^="IMG/"]');
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].src = C.IMG_BASE + '/' + imgs[i].getAttribute('src').slice(4) + (C.IMG_EXT || '');
    }
  })();

  /* ---------- UTMs (guarda a primeira origem da sessão) ---------- */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'sck'];
  var utms = (function () {
    var saved = {};
    try { saved = JSON.parse(store.get('utms') || '{}'); } catch (e) {}
    var q = new URLSearchParams(window.location.search);
    var found = false;
    UTM_KEYS.forEach(function (k) { if (q.get(k)) { saved[k] = q.get(k); found = true; } });
    if (found) store.set('utms', JSON.stringify(saved));
    return saved;
  })();

  /* ---------- Pixel da Meta ---------- */
  var hasPixel = !!C.META_PIXEL_ID;
  if (hasPixel) {
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', C.META_PIXEL_ID);
    fbq('track', 'PageView');
  }
  function track(name, params, opts) {
    if (!hasPixel || !window.fbq) return;
    try { opts ? fbq('track', name, params || {}, opts) : fbq('track', name, params || {}); } catch (e) {}
  }
  var evData = { value: C.PRICE, currency: C.CURRENCY || 'BRL', content_name: C.PRODUCT_NAME, content_type: 'product' };
  track('ViewContent', evData);

  /* ---------- Utmify ---------- */
  if (C.UTMIFY_PIXEL_ID) {
    window.pixelId = C.UTMIFY_PIXEL_ID;
    var up = document.createElement('script');
    up.async = true; up.defer = true;
    up.src = 'https://cdn.utmify.com.br/scripts/pixel/pixel.js';
    document.head.appendChild(up);
  }
  (function () {
    var us = document.createElement('script');
    us.src = 'https://cdn.utmify.com.br/scripts/utms/latest.js';
    us.setAttribute('data-utmify-prevent-xcod-sck', '');
    us.setAttribute('data-utmify-prevent-subids', '');
    us.async = true; us.defer = true;
    document.head.appendChild(us);
  })();

  /* ---------- Planos (Premium vem marcado) e InitiateCheckout ---------- */
  var PLANS = C.PLANS;
  var radios = document.querySelectorAll('input[name="plano"]');
  var buy = $('comprar');
  function plan() {
    var r = document.querySelector('input[name="plano"]:checked');
    return PLANS[r ? r.value : 'premium'];
  }
  function refresh() {
    buy.textContent = plan().button;
    $('nudge').hidden = plan() === PLANS.premium;
  }
  for (var n = 0; n < radios.length; n++) radios[n].addEventListener('change', refresh);
  // o navegador pode restaurar a escolha anterior ao voltar do checkout
  window.addEventListener('pageshow', function () {
    document.querySelector('input[value="premium"]').checked = true; refresh();
  });
  buy.addEventListener('click', function (e) {
    e.preventDefault();
    var pl = plan();
    track('InitiateCheckout', { value: pl.price, currency: evData.currency, content_name: pl.name, content_type: 'product' });
    var p = new URLSearchParams(utms);
    var f = new URLSearchParams(location.search).get('fbclid');
    if (f) p.set('fbclid', f);
    var q = p.toString();
    setTimeout(function () { location.href = pl.url + (q ? '?' + q : ''); }, 300);
  });

 /* ---------- Máscaras ---------- */
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function mask(el, fn) { el.addEventListener('input', function () { el.value = fn(el.value); }); }
  mask($('ck-phone'), function (v) {
    var d = digits(v).slice(0, 11);
    if (d.length > 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
    if (d.length > 2) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    return d;
  });
  mask($('ck-cpf'), function (v) {
    var d = digits(v).slice(0, 11);
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  });
  mask($('ck-cardnum'), function (v) { return digits(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '); });
  mask($('ck-exp'), function (v) { var d = digits(v).slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
  mask($('ck-cvv'), function (v) { return digits(v).slice(0, 4); });

  function validCpf(v) {
    var c = digits(v);
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0;
      for (var i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== Number(c[t])) return false;
    }
    return true;
  }
  function luhn(n) {
    var s = 0, alt = false;
    for (var i = n.length - 1; i >= 0; i--) {
      var d = Number(n[i]);
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      s += d; alt = !alt;
    }
    return n.length >= 13 && s % 10 === 0;
  }

  /* ---------- Estado ---------- */
  var method = 'pix';
  var busy = false;
  var fingerprint = store.get('fp') || (function () { var f = uuid(); store.set('fp', f); return f; })();
  var sdk = null;

  var form = $('ck-form'), btn = $('ck-submit'), errBox = $('ck-err');
  function showErr(msg) { errBox.textContent = msg; errBox.hidden = !msg; }
  function setBusy(b, label) {
    busy = b; btn.disabled = b;
    btn.textContent = b ? (label || 'PROCESSANDO...') : (method === 'pix' ? 'PAGAR COM PIX' : 'PAGAR COM CARTÃO');
  }

  /* ---------- Abas Pix / Cartão ---------- */
  var tabs = document.querySelectorAll('.ck .tab');
  function setMethod(m) {
    method = m;
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-m') === m);
    $('ck-card').hidden = m !== 'credit_card';
    setBusy(false); showErr('');
  }
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', function (e) { setMethod(e.currentTarget.getAttribute('data-m')); });
  }

  /* ---------- SDK da Cakto (cartão) ---------- */
  if (C.CAKTO_SDK_CLIENT_ID) {
    var s = document.createElement('script');
    s.src = 'https://cakto-sdk.pages.dev/cakto-sdk.min.js';
    s.async = true;
    s.onload = function () {
      try {
        sdk = new window.Cakto.CaktoSDK({ client_id: C.CAKTO_SDK_CLIENT_ID });
        sdk.initAntifraud();
      } catch (e) { sdk = null; hideCard(); }
    };
    s.onerror = function () { hideCard(); };
    document.head.appendChild(s);
  } else {
    hideCard();
  }
  function hideCard() {
    var t = $('ck-tab-card');
    if (t) t.hidden = true;
    document.querySelector('.ck .tabs').style.gridTemplateColumns = '1fr';
    if (method === 'credit_card') setMethod('pix');
  }

  /* ---------- Envio ---------- */
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    showErr('');

    var d = {
      name: $('ck-name').value.trim(),
      email: $('ck-email').value.trim(),
      phone: digits($('ck-phone').value),
      cpf: digits($('ck-cpf').value)
    };
    if (d.name.length < 5 || d.name.indexOf(' ') < 0) return showErr('Informe seu nome completo.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return showErr('Confira o e-mail.');
    if (d.phone.length < 10) return showErr('Informe o WhatsApp com DDD.');
    if (!validCpf(d.cpf)) return showErr('CPF inválido.');

    var card = null;
    if (method === 'credit_card') {
      card = {
        holderName: $('ck-holder').value.trim() || d.name,
        cardNumber: digits($('ck-cardnum').value),
        cvv: digits($('ck-cvv').value),
        expMonth: '', expYear: ''
      };
      var ex = digits($('ck-exp').value);
      card.expMonth = ex.slice(0, 2); card.expYear = '20' + ex.slice(2, 4);
      if (!luhn(card.cardNumber)) return showErr('Número do cartão inválido.');
      if (ex.length !== 4 || Number(card.expMonth) < 1 || Number(card.expMonth) > 12) return showErr('Validade inválida.');
      if (card.cvv.length < 3) return showErr('CVV inválido.');
      if (!sdk) return showErr('Cartão indisponível no momento. Use o Pix.');
    }

    track('AddPaymentInfo', evData);
    setBusy(true);

    var body = {
      method: method, name: d.name, email: d.email, phone: d.phone, cpf: d.cpf,
      attemptId: uuid(), fingerprint: fingerprint, utms: utms
    };

    var prep = Promise.resolve();
    if (card) {
      prep = sdk.createToken(card).then(function (r) {
        body.cardToken = r.cardToken;
        return sdk.completeAntifraudProfile();
      }).then(function () {
        body.antifraudRef = sdk.getAntifraudReference();
      }).then(function () {
        // apaga os dados sensíveis da tela e da memória o quanto antes
        card = null;
        $('ck-cardnum').value = ''; $('ck-cvv').value = ''; $('ck-exp').value = '';
      });
    }

    prep.then(function () {
      return fetch('/api/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { j._http = r.status; return j; });
    }).then(function (j) {
      if (!j.ok) { setBusy(false); return showErr(j.message || 'Não foi possível processar. Tente novamente.'); }
      if (method === 'pix') return showPix(j);
      return afterCard(j);
    }).catch(function (e) {
      setBusy(false);
      var msg = 'Não foi possível validar o cartão. Confira os dados ou use o Pix.';
      if (e && e.status === 422) msg = 'Número do cartão inválido.';
      showErr(msg);
    });
  });

  /* ---------- Cartão: resultado ---------- */
  function afterCard(j) {
    if (j.status === 'paid') return success(j.orderId);
    if (j.status === 'declined' || j.status === 'refused') {
      setBusy(false);
      return showErr('Pagamento recusado pelo banco. Tente outro cartão ou pague com Pix.');
    }
    setBusy(true, 'CONFIRMANDO...');
    poll(j.orderId, function (st) {
      if (st === 'paid') success(j.orderId);
      else { setBusy(false); showErr('Pagamento não aprovado. Tente outro cartão ou pague com Pix.'); }
    }, 60000);
  }

  /* ---------- Pix ---------- */
  function showPix(j) {
    if (!j.pix || !j.pix.qrCode) { setBusy(false); return showErr('Não foi possível gerar o Pix. Tente novamente.'); }
    form.hidden = true;
    $('ck-pix').hidden = false;
    $('ck-code').textContent = j.pix.qrCode;
    drawQr(j.pix.qrCode);
    $('ck-copy').onclick = function () { copy(j.pix.qrCode); };
    $('ck-pix').scrollIntoView({ behavior: 'smooth', block: 'center' });
    poll(j.orderId, function (st) {
      if (st === 'paid') success(j.orderId);
      else { $('ck-wait').textContent = 'O Pix expirou. Recarregue a página para gerar um novo.'; }
    }, 30 * 60 * 1000);
  }
  function copy(text) {
    var done = function () { $('ck-copy').textContent = 'CÓDIGO COPIADO ✓'; setTimeout(function () { $('ck-copy').textContent = 'COPIAR CÓDIGO PIX'; }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var r = document.createRange(); r.selectNodeContents($('ck-code'));
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      try { document.execCommand('copy'); done(); } catch (e) {}
    }
  }
  function drawQr(text) {
    var el = $('ck-qr');
    var load = window.qrcode ? Promise.resolve() : new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
      s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
    load.then(function () {
      var q = window.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), m = 2, size = n + m * 2, path = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) path += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
      var ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
      svg.setAttribute('shape-rendering', 'crispEdges');
      var bg = document.createElementNS(ns, 'rect'); bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', '#fff');
      var p = document.createElementNS(ns, 'path'); p.setAttribute('d', path); p.setAttribute('fill', '#000');
      svg.appendChild(bg); svg.appendChild(p);
      el.textContent = ''; el.appendChild(svg);
    }).catch(function () { el.hidden = true; });
  }

  /* ---------- Consulta do status ---------- */
  function poll(orderId, cb, maxMs) {
    var start = Date.now(), final = { paid: 1, refused: 1, declined: 1, canceled: 1, blocked: 1, acquirer_error: 1, refunded: 1, chargedback: 1 };
    (function tick() {
      fetch('/api/status?id=' + encodeURIComponent(orderId), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.ok && final[j.status]) return cb(j.status);
          next();
        }).catch(next);
      function next() {
        if (Date.now() - start > maxMs) return cb('expired');
        setTimeout(tick, 4000);
      }
    })();
  }

  /* ---------- Sucesso ---------- */
  function success(orderId) {
    form.hidden = true; $('ck-pix').hidden = true; $('ck-ok').hidden = false;
    $('ck-ok').scrollIntoView({ behavior: 'smooth', block: 'center' });
    var key = 'purchase_' + orderId;
    if (!store.get(key)) {
      store.set(key, '1');
      track('Purchase', evData, { eventID: orderId });
    }
  }
})();
