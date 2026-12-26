/* GET /api/status?id=<uuid do pedido> -> devolve só o status (usado para detectar o Pix pago). */
const { caktoFetch } = require('./_cakto');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = String((req.query && req.query.id) || '');
  if (!UUID.test(id)) return res.status(400).json({ ok: false });

  try {
    const r = await caktoFetch('/orders/' + id + '/', { method: 'GET' });
    if (r.status === 404) return res.status(404).json({ ok: false });
    if (!r.ok) {
      console.error('cakto order error', r.status);
      return res.status(502).json({ ok: false });
    }
    const d = await r.json();
    return res.status(200).json({ ok: true, status: d.status, paid: d.status === 'paid' });
  } catch (e) {
    console.error('status exception', e && e.code ? e.code : 'erro');
    return res.status(500).json({ ok: false });
  }
};
