import { useState, type KeyboardEvent } from 'react';
import { cn } from '../lib/utils';

export type Shtylla = { shkurt: string; gjate: string; n: number };

type Props = { titulli: string; kolona: string; te: Shtylla[]; shenimet: number[] };

/** 1671 -> 1 671 (jo të gjithë shfletuesit e njohin formatin shqip). */
export const nr = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
export const paketime = (n: number) => (n === 1 ? 'paketim' : 'paketime');

/** Kufiri i sipërm i boshtit: numër i rrumbullakët që ndahet me dy. */
function maja(n: number) {
  if (n <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= n && x % 2 === 0)!;
}

/** Grafik me shtylla: prek një shtyllë për numrin, ose hape si tabelë. */
export default function Shtyllat({ titulli, kolona, te, shenimet }: Props) {
  const [prekur, setPrekur] = useState<number | null>(null); // mbetet pas prekjes
  const [siper, setSiper] = useState<number | null>(null);   // vetëm sa rri miu mbi të
  const zgjedhur = siper ?? prekur;
  const [tabele, setTabele] = useState(false);
  const max = maja(Math.max(...te.map((x) => x.n)));
  const z = zgjedhur !== null ? te[zgjedhur] : null;

  const tastet = (e: KeyboardEvent) => {
    const hapi = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Escape') setPrekur(null);
    if (!hapi) return;
    e.preventDefault();
    setPrekur((i) => Math.min(Math.max((i ?? (hapi > 0 ? -1 : te.length)) + hapi, 0), te.length - 1));
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg text-slate-900">{titulli}</h2>
        <button type="button" onClick={() => setTabele(!tabele)} className="shrink-0 py-1 text-sm font-medium text-primary-700 underline underline-offset-4">
          {tabele ? 'Shiko grafikun' : 'Shiko tabelën'}
        </button>
      </div>

      {tabele ? (
        <table className="mt-3 w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600">
              <th className="py-2 font-medium">{kolona}</th>
              <th className="py-2 text-right font-medium">Paketime</th>
            </tr>
          </thead>
          <tbody>
            {[...te].reverse().map((x) => (
              <tr key={x.gjate} className="border-b border-slate-100">
                <td className="py-2 text-slate-700">{x.gjate}</td>
                <td className="py-2 text-right font-medium text-slate-900">{nr(x.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <p className="mt-1 h-6 text-sm text-slate-600" aria-live="polite">
            {z ? <>{z.gjate}: <strong className="text-slate-900 tabular-nums">{nr(z.n)} {paketime(z.n)}</strong></> : 'Prek një shtyllë për ta parë numrin.'}
          </p>
          <div className="mt-3 flex gap-2">
            <div className="flex h-44 w-9 shrink-0 flex-col justify-between text-right text-xs text-slate-500 tabular-nums" aria-hidden>
              {[max, max / 2, 0].map((v) => <span key={v} className="-my-2">{nr(v)}</span>)}
            </div>
            <div
              className="relative h-44 min-w-0 flex-1 rounded outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary-700"
              role="group" tabIndex={0} aria-label={`${titulli}. Përdor shigjetat majtas dhe djathtas.`}
              onKeyDown={tastet} onMouseLeave={() => setSiper(null)}
            >
              {[0, 50, 100].map((v) => <div key={v} className="absolute inset-x-0 h-px bg-slate-200" style={{ top: `${v}%` }} />)}
              <div className="absolute inset-0 flex">
                {te.map((x, i) => (
                  <div key={x.gjate} className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
                    onMouseEnter={() => setSiper(i)} onClick={() => setPrekur(i)}>
                    <div
                      className={cn('w-full max-w-6 rounded-t transition-colors', zgjedhur === i ? 'bg-primary-900' : 'bg-primary-700')}
                      style={{ height: x.n ? `max(${(x.n / max) * 100}%, 2px)` : 0 }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="ml-11 mt-2 flex text-xs text-slate-500" aria-hidden>
            {te.map((x, i) => (
              <span key={x.gjate} className="relative h-4 min-w-0 flex-1">
                {shenimet.includes(i) && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{x.shkurt}</span>}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
