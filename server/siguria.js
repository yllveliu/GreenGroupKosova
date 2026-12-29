// Nënshkrimi i ESP32 dhe hyrja me fjalëkalim në panel.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const EMRI = 'gg_paneli';
const DITE = 30;

const hmac = (celesi, teksti) => createHmac('sha256', celesi).update(teksti).digest('hex');

function njejte(a, b) {
  const h = (x) => createHash('sha256').update(String(x)).digest();
  return timingSafeEqual(h(a), h(b));
}

function env(emri) {
  const v = process.env[emri];
  if (!v) throw new Error(`Mungon ${emri}`);
  return v;
}

/** ESP32 nuk e dërgon kurrë çelësin, vetëm nënshkrimin e mesazhit. */
export const nenshkrimiSakte = (trupi, nenshkrimi) =>
  njejte(hmac(env('PAJISJA_CELESI'), trupi), nenshkrimi ?? '');

export const fjalekalimiSakte = (f) => njejte(env('PANELI_FJALEKALIMI'), f ?? '');

// Sesioni varet edhe nga fjalëkalimi: kur ndërrohet ai, dalin të gjithë.
const celesiSesionit = () => env('PANELI_SEKRETI') + env('PANELI_FJALEKALIMI');

export function cookieHyrje() {
  const skadon = Date.now() + DITE * 86400e3;
  return `${EMRI}=${skadon}.${hmac(celesiSesionit(), String(skadon))}; Path=/api; Max-Age=${DITE * 86400}; HttpOnly; Secure; SameSite=Strict`;
}

export const cookieDalje = () => `${EMRI}=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

export function iKycur(request) {
  const c = (request.headers.get('cookie') ?? '').split(/;\s*/).find((x) => x.startsWith(EMRI + '='));
  if (!c) return false;
  const [skadon, n] = c.slice(EMRI.length + 1).split('.');
  return Number(skadon) > Date.now() && njejte(hmac(celesiSesionit(), skadon), n ?? '');
}

export const json = (te, status = 200, headers = {}) =>
  Response.json(te, { status, headers: { 'cache-control': 'no-store', ...headers } });

/** Gabimet shkojnë në log, jo te shfletuesi. */
export const mbro = (f) => async (request) => {
  try {
    return await f(request);
  } catch (e) {
    console.error(e);
    return json({ gabim: 'Gabim në server' }, 500);
  }
};
