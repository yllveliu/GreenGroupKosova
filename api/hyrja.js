// Hyrja dhe dalja nga paneli.
import { db } from '../server/db.js';
import { cookieDalje, cookieHyrje, fjalekalimiSakte, json, mbro } from '../server/siguria.js';

const TENTIME = 8;

export const POST = mbro(async (request) => {
  const ip = (request.headers.get('x-forwarded-for') ?? 'lokal').split(',')[0].trim().slice(0, 60);
  const sql = await db();
  await sql`delete from hyrjet_gabim where koha < now() - interval '15 minutes'`;
  const [{ n }] = await sql`select count(*)::int as n from hyrjet_gabim where ip = ${ip}`;
  if (n >= TENTIME) return json({ gabim: 'Shumë tentime. Provo pas 15 minutash.' }, 429);

  const { fjalekalimi } = await request.json().catch(() => ({}));
  if (typeof fjalekalimi !== 'string' || !fjalekalimiSakte(fjalekalimi)) {
    await sql`insert into hyrjet_gabim (ip) values (${ip})`;
    return json({ gabim: 'Fjalëkalimi nuk është i saktë.' }, 401);
  }
  await sql`delete from hyrjet_gabim where ip = ${ip}`;
  return json({ ok: true }, 200, { 'set-cookie': cookieHyrje() });
});

export const DELETE = mbro(async () => json({ ok: true }, 200, { 'set-cookie': cookieDalje() }));
