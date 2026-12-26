/* POST /api/pay  -> cria a cobrança na Cakto (Pix ou cartão). */
const { caktoFetch } = require('./_cakto');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'sck'];

function validCpf(v) {
  const c = String(v || '').replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== Number(c[t])) return false;
  }
  return true;
}

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (xf) return String(xf).split(',')[0].trim();
  return req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || undefined;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });

const offerId = String(process.env.CAKTO_OFFER_ID || '').trim().replace(/_\d+$/, '');
  if (!offerId || !process.env.CAKTO_CLIENT_ID || !process.env.CAKTO_CLIENT_SECRET) {
    console.error('variáveis de ambiente da Cakto ausentes');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  const b = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const method = b.method === 'credit_card' ? 'credit_card' : b.method === 'pix' ? 'pix' : null;
  const name = String(b.name || '').trim();
  const email = String(b.email || '').trim().toLowerCase();
  const phoneDigits = String(b.phone || '').replace(/\D/g, '');
  const cpf = String(b.cpf || '').replace(/\D/g, '');
  const attemptId = String(b.attemptId || '');
  const fingerprint = String(b.fingerprint || '');

  const errors = [];
  if (!method) errors.push('Escolha a forma de pagamento.');
  if (name.length < 5 || !name.includes(' ')) errors.push('Informe seu nome completo.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) errors.push('E-mail inválido.');
  const local = phoneDigits.replace(/^55(?=\d{10,11}$)/, '');
  if (local.length < 10 || local.length > 11) errors.push('WhatsApp inválido (DDD + número).');
  if (!validCpf(cpf)) errors.push('CPF inválido.');
  if (!UUID.test(attemptId)) errors.push('Tentativa inválida, recarregue a página.');
  if (fingerprint.length < 8 || fingerprint.length > 255) errors.push('Sessão inválida, recarregue a página.');
  if (method === 'credit_card') {
    if (!b.cardToken || typeof b.cardToken !== 'string') errors.push('Cartão não validado.');
    if (!b.antifraudRef || typeof b.antifraudRef !== 'string') errors.push('Verificação antifraude ausente.');
  }
  if (errors.length) return res.status(400).json({ ok: false, error: 'validation', message: errors[0] });

  const metadata = {};
  const src = b.utms && typeof b.utms === 'object' ? b.utms : {};
  for (const k of UTM_KEYS) if (src[k]) metadata[k] = String(src[k]).slice(0, 255);

  const payload = {
    paymentMethod: method,
    customer: {
      name,
      email,
      phone: '55' + local,
      fingerprint,
      docType: 'cpf',
      docNumber: cpf,
      ip: clientIp(req),
    },
    items: [{ offerId, quantity: 1, offerType: 'main' }],
    metadata,
  };
  if (method === 'credit_card') {
    payload.card = { token: b.cardToken };
    payload.installments = 1;
    payload.antifraud_profiling_attempt_reference = b.antifraudRef;
  }

  try {
    const r = await caktoFetch('/payments/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': attemptId },
      body: JSON.stringify(payload),
    });
    const data = await r.json().catch(() => ({}));

    if (r.status === 201 || r.status === 200) {
      const out = { ok: true, orderId: data.id, status: data.status, method };
      if (method === 'pix' && data.pix) {
        out.pix = { qrCode: data.pix.qrCode, expirationDate: data.pix.expirationDate };
      }
      return res.status(200).json(out);
    }

    // Log sem dados pessoais: só status e nomes dos campos com erro
    console.error('cakto payment error', r.status, Object.keys(data || {}).join(','));
    if (r.status === 429) return res.status(429).json({ ok: false, error: 'rate', message: 'Muitas tentativas. Aguarde um minuto.' });
    if (r.status === 409) return res.status(409).json({ ok: false, error: 'duplicate', message: 'Pagamento já em andamento. Recarregue a página.' });
    return res.status(502).json({ ok: false, error: 'gateway', message: 'Não foi possível processar o pagamento. Confira os dados ou tente outra forma.' });
  } catch (e) {
    console.error('pay exception', e && e.code ? e.code : 'erro');
    return res.status(500).json({ ok: false, error: 'server', message: 'Erro temporário. Tente novamente.' });
  }
};

function safeJson(s) {
  try { return JSON.parse(s); } catch (e) { return {}; }
}
