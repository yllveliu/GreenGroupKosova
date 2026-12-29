// Lidhja me databazën dhe krijimi i tabelave.
import postgres from 'postgres';

let sql;
let gati;

export async function db() {
  if (!sql) {
    if (!process.env.DATABASE_URL) throw new Error('Mungon DATABASE_URL');
    // prepare:false duhet për adresën "pooled" të Neon.
    sql = postgres(process.env.DATABASE_URL, { max: 3, idle_timeout: 20, connect_timeout: 15, prepare: false, onnotice: () => {} });
  }
  // Tabelat krijohen vetë herën e parë, prandaj s'ka nevojë për asnjë hap me dorë.
  gati ??= krijo(sql).catch((e) => { gati = undefined; throw e; });
  await gati;
  return sql;
}

async function krijo(sql) {
  // Dy kërkesa të para njëkohësisht nuk duhet të përplasen gjatë krijimit.
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(250250)`;
    await t`
      create table if not exists paketat (
        pajisja     text        not null,
        epoka       text        not null,  -- ndryshon vetëm nëse fshihet memoria e ESP32
        nr          bigint      not null,  -- numri rendor që ia jep ESP32
        koha        timestamptz not null,
        koha_sakte  boolean     not null,  -- false: ora nuk dihej, u mor koha e arritjes
        zgjatja_ms  integer     not null,  -- sa kohë e mbuloi sensorin
        primary key (pajisja, epoka, nr)   -- e njëjta paketë nuk hyn dy herë
      )`;
    await t`create index if not exists paketat_koha on paketat (koha)`;
    await t`
      create table if not exists pajisjet (
        pajisja     text primary key,
        kontakti    timestamptz not null,
        ne_pritje   integer not null default 0,
        bllokuar    boolean not null default false,
        rssi        integer,
        versioni    text
      )`;
    await t`
      create table if not exists hyrjet_gabim (
        ip    text        not null,
        koha  timestamptz not null default now()
      )`;
  });
}
