import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SearchForm from '../components/SearchForm';
import FilterPanel from '../components/FilterPanel';
import FlightCard from '../components/FlightCard';
import { DemoBanner, EmptyState, ErrorState, FlightSkeletons } from '../components/ui';
import { get, errMsg } from '../api/client';
import { estimateTotal, money, CABINS } from '../utils/format';

export default function Results() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [state, setState] = useState({ loading: true });
  const [out, setOut] = useState(null);
  const [ret, setRet] = useState(null);
  const query = params.toString();
  const round = Boolean(params.get('returnDate'));

  const load = useCallback(async () => {
    setState({ loading: true });
    try { const { data } = await get(`/flights/search?${query}`); setState({ data }); }
    catch (e) { setState({ error: errMsg(e), details: e.apiError?.details }); }
  }, [query]);
  useEffect(() => { load(); }, [load]);

  const pax = { adults: +params.get('adults') || 1, children: +params.get('children') || 0, infants: +params.get('infants') || 0 };
  const total = useMemo(() => (out ? estimateTotal(out.priceMinor, pax) + (ret ? estimateTotal(ret.priceMinor, pax) : 0) : 0), [out, ret]); // eslint-disable-line

  // changing the search clears any selection (offers belong to a specific search)
  useEffect(() => { setOut(null); setRet(null); }, [params.get('origin'), params.get('destination'), params.get('departDate'), params.get('returnDate'), params.get('cabin')]); // eslint-disable-line

  const proceed = () => {
    const p = new URLSearchParams({ out: out.offerId, adults: pax.adults, children: pax.children, infants: pax.infants });
    if (ret) p.set('ret', ret.offerId);
    nav(`/book?${p}`);
  };
  const ready = out && (!round || ret);
  const d = state.data;

  return (
    <div className="space-y-5 pb-24">
      <details className="card p-3"><summary className="cursor-pointer text-sm font-semibold">Modify search · {params.get('origin')} → {params.get('destination')} · {params.get('departDate')}{round && ` · return ${params.get('returnDate')}`} · {CABINS[params.get('cabin')] || 'Economy'}</summary>
        <div className="mt-3"><SearchForm initial={Object.fromEntries(params)} /></div></details>
      {d?.isDemo && <DemoBanner>Demo data from the “{d.provider}” provider — fares are fabricated and bookings are simulated.</DemoBanner>}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <FilterPanel params={params} setParams={setParams} facets={d?.facets} />
        <div className="space-y-6">
          {state.loading && <FlightSkeletons />}
          {state.error && <ErrorState message={state.details?.[0]?.message ? `${state.error}: ${state.details[0].message}` : state.error} onRetry={load} />}
          {d && [['Outbound', d.outbound, out, setOut], ...(d.return ? [['Return', d.return, ret, setRet]] : [])].map(([title, list, sel, setSel]) => (
            <section key={title} aria-label={`${title} flights`}>
              <h2 className="mb-3 text-lg font-bold">{title} <span className="text-sm font-normal text-slate-500">({list.length} flights)</span></h2>
              {list.length === 0 ? <EmptyState title="No flights match your filters" text="Try widening your price range, times or airlines." /> : (
                <div className="space-y-3">{list.map((o) => <FlightCard key={o.offerId} offer={o} selected={sel?.offerId === o.offerId} onSelect={setSel} />)}</div>
              )}
            </section>
          ))}
        </div>
      </div>
      {out && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white p-3 shadow-lg">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div><p className="text-xs text-slate-500">Estimated total for {pax.adults + pax.children + pax.infants} traveller(s)</p><p className="text-xl font-extrabold text-brand-700">{money(total)}</p></div>
            <button className="btn-primary" disabled={!ready} onClick={proceed}>{ready ? 'Continue to passenger details' : 'Select a return flight'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
