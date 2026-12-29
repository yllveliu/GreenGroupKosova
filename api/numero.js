// ESP32 -> databaza. Çdo paketë ka numrin e vet rendor, prandaj edhe nëse
// ESP32 e dërgon të njëjtin mesazh dy herë, paketa numërohet vetëm një herë.
import { db } from '../server/db.js';
import { json, mbro, nenshkrimiSakte } from '../server/siguria.js';

const MAX = 200;
const RUAJ_DITE = 400;
const int = (x, max) => (Number.isFinite(x) ? Math.min(Math.max(Math.trunc(x), 0), max) : 0);

export const POST = mbro(async (request) => {
  const trupi = await request.text();
  if (trupi.length > 20000) return json({ gabim: 'Mesazh shumë i madh' }, 413);
  if (!nenshkrimiSakte(trupi, request.headers.get('x-nenshkrimi'))) return json({ gabim: 'Nënshkrim i gabuar' }, 401);

  let m;
  try { m = JSON.parse(trupi); } catch { return json({ gabim: 'JSON i pavlefshëm' }, 400); }
  const pajisja = String(m?.pajisja ?? '').slice(0, 40);
  const epoka = String(m?.epoka ?? '').slice(0, 40);
  if (!pajisja || !epoka || !Array.isArray(m.paketat) || m.paketat.length > MAX) return json({ gabim: 'Mesazh i pavlefshëm' }, 400);

  const tani = Date.now();
  const rreshtat = m.paketat
    .filter((p) => Array.isArray(p) && Number.isSafeInteger(p[0]) && p[0] > 0)
    .map(([nr, koha, zgjatja]) => {
      const ms = Number(koha) * 1000;
      const sakte = ms > tani - 60 * 86400e3 && ms < tani + 5 * 60e3;
      return { pajisja, epoka, nr, koha: new Date(sakte ? ms : tani), koha_sakte: sakte, zgjatja_ms: int(zgjatja, 2147483647) };
    });

  const sql = await db();
  const teReja = await sql.begin(async (t) => {
    // Provat me PROVA 1 fshihen vetë kur nis puna me sensorin e vërtetë.
    if (pajisja !== 'prova') {
      await t`delete from paketat where pajisja = 'prova'`;
      await t`delete from pajisjet where pajisja = 'prova'`;
    }
    const r = rreshtat.length
      ? await t`insert into paketat ${t(rreshtat)} on conflict do nothing returning nr`
      : [];
    await t`
      insert into pajisjet (pajisja, kontakti, ne_pritje, bllokuar, rssi, versioni)
      values (${pajisja}, now(), ${int(m.ne_pritje, 1e9)}, ${m.bllokuar === true}, ${Number.isInteger(m.rssi) ? m.rssi : null}, ${String(m.versioni ?? '').slice(0, 20)})
      on conflict (pajisja) do update set kontakti = excluded.kontakti, ne_pritje = excluded.ne_pritje,
        bllokuar = excluded.bllokuar, rssi = excluded.rssi, versioni = excluded.versioni`;
    // Pastrimi i vjetërsirave bëhet rrallë, bashkë me dërgesat.
    if (r.some((x) => Number(x.nr) % 1000 === 0)) {
      await t`delete from paketat where koha < now() - make_interval(days => ${RUAJ_DITE})`;
    }
    return r.length;
  });

  return json({ ok: true, teReja });
});
