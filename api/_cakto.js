/* Utilidades da API da Cakto (somente servidor). O prefixo "_" impede que a Vercel exponha este arquivo como rota. */
const API = 'https://api.cakto.com.br/public_api';

let cache = { token: null, exp: 0 };

async function getToken(force) {
  const now = Date.now();
  if (!force && cache.token && now < cache.exp) return cache.token;

  const id = process.env.CAKTO_CLIENT_ID;
  const secret = process.env.CAKTO_CLIENT_SECRET;
  if (!id || !secret) throw Object.assign(new Error('config'), { code: 'config' });

  const r = await fetch(API + '/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret }).toString(),
  });
  if (!r.ok) {
    console.error('cakto token error', r.status);
    throw Object.assign(new Error('auth'), { code: 'auth' });
  }
  const j = await r.json();
  const ttl = Math.max(60, Number(j.expires_in || 3600) - 300) * 1000; // renova 5 min antes
  cache = { token: j.access_token, exp: now + ttl };
  return cache.token;
}

/* Chama a API; se o token expirou (401), renova uma vez e repete. */
async function caktoFetch(path, init) {
  let token = await getToken(false);
  const call = (t) =>
    fetch(API + path, {
      ...init,
      headers: { ...(init && init.headers), Authorization: 'Bearer ' + t },
    });
  let r = await call(token);
  if (r.status === 401) {
    token = await getToken(true);
    r = await call(token);
  }
  return r;
}

module.exports = { API, getToken, caktoFetch };
