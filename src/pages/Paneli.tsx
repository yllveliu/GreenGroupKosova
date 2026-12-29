import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, CircleCheck, CirclePause, LogOut, RefreshCw, WifiOff } from 'lucide-react';
import Shtyllat, { nr, paketime } from '../components/Shtyllat';

type TeDhenat = {
  tani: string;
  sot: number;
  para: { dita: string; dje: boolean; n: number; deriTani: number } | null;
  eFundit: string | null;
  teDyshimta: number;
  oret: { ora: number; n: number }[];
  ditet: { dita: string; n: number }[];
  pajisja: { kontakti: string; ne_pritje: number; bllokuar: boolean } | null;
};

const PER_KG = 4; // një paketim ka 250 g
const MIN = 60_000;
const SHPEJT = 4_000;
const NGADALE = 20 * MIN; // kur s'ka punë dhe askush s'e prek panelin, databaza pushon

const DITET = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];
const SE = ['të dielën', 'të hënën', 'të martën', 'të mërkurën', 'të enjten', 'të premten', 'të shtunën'];
const MUAJT = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
const ZONA = { timeZone: 'Europe/Belgrade' } as const;
/** 4 paketime -> 1, 30 -> 7,5 */
const kg = (n: number) => nr(Math.floor(n / PER_KG)) + ['', ',25', ',5', ',75'][n % PER_KG];
const ora = (d: string) => new Date(d).toLocaleTimeString('en-GB', { ...ZONA });
const dataKosoves = (d: string) => new Date(d).toLocaleDateString('en-CA', { ...ZONA });

function emriDites(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return { shkurt: `${d.getUTCDate()}.${d.getUTCMonth() + 1}`, gjate: `${DITET[d.getUTCDay()]}, ${d.getUTCDate()} ${MUAJT[d.getUTCMonth()]}` };
}

export default function Paneli() {
  const [te, setTe] = useState<TeDhenat | null>(null);
  const [gjendja, setGjendja] = useState<'ngarko' | 'hyrje' | 'panel'>('ngarko');
  const [paNet, setPaNet] = useState(false);
  const prekja = useRef(Date.now());

  const merr = useCallback(async (): Promise<number> => {
    try {
      const r = await fetch('/api/paneli', { cache: 'no-store' });
      if (r.status === 401) { setGjendja('hyrje'); return 0; }
      if (!r.ok) throw new Error(String(r.status));
      const d: TeDhenat = await r.json();
      setTe(d); setPaNet(false); setGjendja('panel');
      const pune = d.eFundit && Date.parse(d.tani) - Date.parse(d.eFundit) < 15 * MIN;
      return pune || Date.now() - prekja.current < 30 * MIN ? SHPEJT : NGADALE;
    } catch {
      setPaNet(true); setGjendja((g) => (g === 'ngarko' ? 'panel' : g));
      return 10_000;
    }
  }, []);

  useEffect(() => {
    document.title = 'Paneli i paketimeve | Green Group Kosova';
  }, []);

  // Rifreskimi: vetëm kur paneli është i hapur në ekran.
  useEffect(() => {
    if (gjendja === 'hyrje') return;
    let koha: ReturnType<typeof setTimeout>, mbyllur = false;
    const rrotullo = async () => {
      clearTimeout(koha);
      if (document.hidden) return;
      const prit = await merr();
      if (!mbyllur && prit) { clearTimeout(koha); koha = setTimeout(rrotullo, prit); }
    };
    const zgjo = () => {
      const fjeti = Date.now() - prekja.current > 30 * MIN;
      prekja.current = Date.now();
      if (fjeti) rrotullo();
    };
    const dukja = () => { if (!document.hidden) { prekja.current = Date.now(); rrotullo(); } };
    rrotullo();
    document.addEventListener('visibilitychange', dukja);
    window.addEventListener('pointerdown', zgjo);
    return () => { mbyllur = true; clearTimeout(koha); document.removeEventListener('visibilitychange', dukja); window.removeEventListener('pointerdown', zgjo); };
  }, [gjendja === 'hyrje', merr]);

  const dil = async () => { await fetch('/api/hyrja', { method: 'DELETE' }).catch(() => {}); setTe(null); setGjendja('hyrje'); };

  if (gjendja === 'hyrje') return <Hyrja sukses={() => setGjendja('ngarko')} />;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <img src="/logo.webp" alt="" className="h-9 w-9" />
          <h1 className="flex-1 text-base text-slate-900">Paneli i paketimeve</h1>
          {te && (
            <button type="button" onClick={dil} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
              <LogOut className="h-4 w-4" aria-hidden /> Dil
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4 sm:py-6">
        {paNet && (
          <Njoftim ikona={WifiOff} titulli="Nuk po lidhem me serverin">
            {te ? `Këto janë numrat e orës ${ora(te.tani)}. Po provoj përsëri vetë.` : 'Kontrollo internetin. Po provoj përsëri vetë.'}
          </Njoftim>
        )}
        {te ? <Permbajtja te={te} /> : !paNet && <p className="py-20 text-center text-slate-600">Po ngarkohet…</p>}
      </main>
    </div>
  );
}

function Permbajtja({ te }: { te: TeDhenat }) {
  const tani = Date.parse(te.tani);
  const ndryshimi = te.para ? te.sot - te.para.deriTani : 0;
  const kur = te.para && (te.para.dje ? 'dje' : `${SE[new Date(`${te.para.dita}T12:00:00Z`).getUTCDay()]} (${emriDites(te.para.dita).shkurt})`);
  const kontakti = te.pajisja ? tani - Date.parse(te.pajisja.kontakti) : Infinity;
  const eFundit = te.eFundit ? tani - Date.parse(te.eFundit) : Infinity;
  const online = kontakti < 3 * MIN;
  const pushim = !online && kontakti < 70 * MIN && eFundit > 14 * MIN;

  const [Ikona, statusi] = !te.pajisja ? [WifiOff, 'Pajisja ende nuk është lidhur'] as const
    : te.pajisja.bllokuar ? [AlertTriangle, 'Sensori i mbuluar'] as const
    : online ? [CircleCheck, 'Pajisja online'] as const
    : pushim ? [CirclePause, 'Në pushim'] as const
    : [WifiOff, 'Pajisja jashtë linje'] as const;

  const oraTani = Number(new Date(tani).toLocaleString('en-GB', { ...ZONA, hour: '2-digit' }));
  const prej = Math.min(7, ...te.oret.map((x) => x.ora));
  const deri = Math.max(14, oraTani, ...te.oret.map((x) => x.ora));
  const oret = Array.from({ length: deri - prej + 1 }, (_, i) => {
    const o = prej + i;
    return { shkurt: `${o}`, gjate: `Ora ${o}:00–${o + 1}:00`, n: te.oret.find((x) => x.ora === o)?.n ?? 0 };
  });
  const ditet = te.ditet.map((d, i) => ({ ...emriDites(d.dita), ...(i === te.ditet.length - 1 && { shkurt: 'Sot' }), n: d.n }));
  const mePune = te.ditet.slice(0, -1).filter((d) => d.n > 0);
  const gjithsej = te.ditet.reduce((s, d) => s + d.n, 0);

  return (
    <>
      <section className="rounded-2xl bg-primary-900 p-5 text-white sm:p-7">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-primary-100">{emriDites(dataKosoves(te.tani)).gjate}</span>
          <span className="flex items-center gap-1.5 font-medium"><Ikona className="h-4 w-4" aria-hidden /> {statusi}</span>
        </div>
        <p className="mt-6 font-display text-7xl font-semibold tracking-tight sm:text-8xl">{nr(te.sot)}</p>
        <p className="mt-1 text-lg">{paketime(te.sot)} sot, {kg(te.sot)} kg</p>
        <p className="mt-5 border-t border-white/20 pt-4 text-primary-100">
          {kur && (ndryshimi === 0 ? `Njësoj si ${kur} në këtë orë.` : `${nr(Math.abs(ndryshimi))} ${ndryshimi > 0 ? 'më shumë' : 'më pak'} se ${kur} në këtë orë.`)}
          {te.eFundit && <> Paketimi i fundit: <span className="font-medium text-white tabular-nums">{dataKosoves(te.eFundit) === dataKosoves(te.tani) ? ora(te.eFundit) : emriDites(dataKosoves(te.eFundit)).gjate}</span>.</>}
        </p>
      </section>

      {te.pajisja?.bllokuar && (
        <Njoftim ikona={AlertTriangle} titulli="Diçka rri para sensorit">
          Shiko shiritin. Paketimi që ka ngecur numërohet vetëm një herë, kur të largohet.
        </Njoftim>
      )}
      {te.pajisja && !online && !pushim && (
        <Njoftim ikona={WifiOff} titulli={`Pajisja nuk ka lajmëruar që nga ora ${ora(te.pajisja.kontakti)}`}>
          Nëse ka rrymë, vazhdon të numërojë dhe numrat vijnë kur të kthehet interneti. Kontrollo adapterin dhe Wi-Fi-në.
        </Njoftim>
      )}
      {te.teDyshimta > 0 && (
        <Njoftim ikona={AlertTriangle} titulli={te.teDyshimta === 1 ? 'Një kalim zgjati më shumë se zakonisht' : `${nr(te.teDyshimta)} kalime zgjatën më shumë se zakonisht`}>
          Mund të jenë dy paketime ngjitur, ose shiriti u ndal. Secili kalim është numëruar si një paketim.
        </Njoftim>
      )}

      <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        <Shifra emri={!te.para || te.para.dje ? 'Dje' : emriDites(te.para.dita).gjate.replace(/ \S+$/, '') + `.${te.para.dita.slice(5, 7)}`} vlera={nr(te.para?.n ?? 0)} />
        <Shifra emri="Mesatarja në ditë pune" vlera={mePune.length ? nr(Math.round(mePune.reduce((s, d) => s + d.n, 0) / mePune.length)) : '–'} />
        <Shifra emri="Në 30 ditë" vlera={nr(gjithsej)} />
      </dl>

      <Shtyllat titulli="Sot sipas orëve" kolona="Ora" te={oret} shenimet={oret.map((_, i) => i).filter((i) => oret.length <= 12 || i % 2 === 0)} />
      <Shtyllat titulli="30 ditët e fundit" kolona="Dita" te={ditet} shenimet={[1, 8, 15, 22, 29]} />

      <p className="flex items-center justify-center gap-2 pb-4 text-sm text-slate-500">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Rifreskohet vetë. Hera e fundit: <span className="tabular-nums">{ora(te.tani)}</span>
      </p>
    </>
  );
}

function Shifra({ emri, vlera }: { emri: string; vlera: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 p-4">
      <dt className="text-sm text-slate-600">{emri}</dt>
      <dd className="font-display text-xl font-semibold text-slate-900 sm:text-2xl">{vlera}</dd>
    </div>
  );
}

function Njoftim({ ikona: Ikona, titulli, children }: { ikona: typeof WifiOff; titulli: string; children: React.ReactNode }) {
  return (
    <div role="status" className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800">
      <Ikona className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
      <div><p className="font-semibold">{titulli}</p><p className="mt-0.5">{children}</p></div>
    </div>
  );
}

function Hyrja({ sukses }: { sukses: () => void }) {
  const [gabim, setGabim] = useState('');
  const [prit, setPrit] = useState(false);

  const hyr = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fjalekalimi = new FormData(e.currentTarget).get('fjalekalimi');
    setPrit(true); setGabim('');
    try {
      const r = await fetch('/api/hyrja', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fjalekalimi }) });
      if (r.ok) return sukses();
      setGabim((await r.json().catch(() => null))?.gabim ?? 'Provo përsëri.');
    } catch {
      setGabim('Nuk ka lidhje me serverin. Kontrollo internetin.');
    }
    setPrit(false);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <form onSubmit={hyr} className="w-full max-w-sm">
        <img src="/logo.webp" alt="Green Group Kosova" className="h-14 w-14" />
        <h1 className="mt-5 text-2xl text-slate-900">Paneli i paketimeve</h1>
        <label htmlFor="fjalekalimi" className="mt-6 block text-sm font-medium text-slate-700">Fjalëkalimi</label>
        <input id="fjalekalimi" name="fjalekalimi" type="password" autoComplete="current-password" required autoFocus
          aria-invalid={!!gabim} aria-describedby="gabimi"
          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none focus:border-primary-700 focus:ring-2 focus:ring-primary-200" />
        <p id="gabimi" role="alert" className="mt-2 min-h-5 text-sm text-red-700">{gabim}</p>
        <button disabled={prit} className="mt-2 w-full rounded-xl bg-primary-700 px-4 py-3 font-medium text-white hover:bg-primary-800 disabled:opacity-60">
          {prit ? 'Po hyj…' : 'Hyr'}
        </button>
      </form>
    </main>
  );
}
