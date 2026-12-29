// Të dhënat për panelin: sot, dje, sipas orëve dhe 30 ditët e fundit.
import { db } from '../server/db.js';
import { iKycur, json, mbro } from '../server/siguria.js';

const ZONA = 'Europe/Belgrade'; // ora e Kosovës

export const GET = mbro(async (request) => {
  if (!iKycur(request)) return json({ gabim: 'Duhet të kyçesh.' }, 401);
  const sql = await db();

  const [oret, ditet, [tani], pajisjet] = await Promise.all([
    sql`
      select extract(hour from koha at time zone ${ZONA})::int as ora, count(*)::int as n
      from paketat
      where koha >= date_trunc('day', now() at time zone ${ZONA}) at time zone ${ZONA}
        and koha < (date_trunc('day', now() at time zone ${ZONA}) + interval '1 day') at time zone ${ZONA}
      group by 1 order by 1`,
    sql`
      with d as (
        select g::date as dita from generate_series(
          (now() at time zone ${ZONA})::date - 29, (now() at time zone ${ZONA})::date, interval '1 day') g),
      p as (
        select (koha at time zone ${ZONA})::date as dita, count(*)::int as n
        from paketat
        where koha >= ((now() at time zone ${ZONA})::date - 29)::timestamp at time zone ${ZONA}
        group by 1)
      select to_char(d.dita, 'YYYY-MM-DD') as dita, coalesce(p.n, 0)::int as n
      from d left join p using (dita) order by d.dita`,
    sql`
      with sot as (
        select zgjatja_ms from paketat
        where koha >= date_trunc('day', now() at time zone ${ZONA}) at time zone ${ZONA}),
      m as (select percentile_cont(0.5) within group (order by zgjatja_ms) as mesi, count(*) as n from sot),
      para as (select (max(koha) at time zone ${ZONA})::date as dita from paketat
        where koha < date_trunc('day', now() at time zone ${ZONA}) at time zone ${ZONA})
      select
        now() as tani,
        (select max(koha) from paketat where koha <= now() + interval '5 minutes') as e_fundit,
        -- Dita e fundit me punë para sotit (të hënën krahasohet me të shtunën, jo me të dielën).
        (select to_char(dita, 'YYYY-MM-DD') from para) as para_dita,
        (select count(*)::int from paketat, para
          where koha >= dita::timestamp at time zone ${ZONA}
            and koha < (dita + (now() at time zone ${ZONA})::time) at time zone ${ZONA}) as para_deri_tani,
        -- Kalime dukshëm më të gjata se zakonisht: mund të jenë dy paketa ngjitur.
        (select count(*)::int from sot, m where m.n >= 20 and zgjatja_ms > 1.6 * m.mesi) as te_dyshimta`,
    sql`select pajisja, kontakti, ne_pritje, bllokuar, rssi from pajisjet order by kontakti desc limit 5`,
  ]);

  return json({
    tani: tani.tani,
    sot: ditet[29].n,
    // null derisa të ketë së paku një ditë të mëparshme
    para: tani.para_dita && {
      dita: tani.para_dita,
      dje: tani.para_dita === ditet[28].dita,
      n: ditet.find((d) => d.dita === tani.para_dita)?.n ?? 0,
      deriTani: tani.para_deri_tani,
    },
    eFundit: tani.e_fundit,
    teDyshimta: tani.te_dyshimta,
    oret,
    ditet,
    pajisja: pajisjet[0] ?? null,
  });
});
