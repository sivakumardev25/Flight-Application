import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, errMsg } from '../api/client';
import { EmptyState, ErrorState, FlightSkeletons, Pagination, StatusBadge } from '../components/ui';
import { dayLabel, money } from '../utils/format';

const CANCELLED = ['CANCELLED', 'REFUNDED', 'EXPIRED', 'TICKETING_FAILED', 'REFUND_PENDING', 'PAYMENT_FAILED'];
const tabOf = (b) => {
  if (CANCELLED.includes(b.status)) return 'cancelled';
  const dep = new Date(b.offers[0].snapshot.segments[0].departAt);
  return b.status === 'COMPLETED' || (b.status === 'CONFIRMED' && dep < new Date()) ? 'completed' : 'upcoming';
};

export default function MyBookings() {
  const [tab, setTab] = useState('upcoming');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const r = await get('/bookings', { page, limit: 20, q: q || undefined }); setState({ items: r.data, meta: r.meta }); }
    catch (e) { setState({ error: errMsg(e) }); }
  }, [page, q]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => (state.items || []).filter((b) => tabOf(b) === tab), [state.items, tab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My bookings</h1>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(e.target.ref.value.trim()); }} className="flex gap-2" role="search">
          <input name="ref" aria-label="Search by booking reference" placeholder="Booking reference" className="input w-48" />
          <button className="btn-secondary">Search</button>
          {q && <button type="button" className="btn-secondary" onClick={() => setQ('')}>Clear</button>}
        </form>
      </div>
      <div className="flex gap-2" role="tablist">
        {['upcoming', 'completed', 'cancelled'].map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize ${tab === t ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300'}`}>{t}</button>)}
      </div>
      {state.loading && <FlightSkeletons n={3} />}
      {state.error && <ErrorState message={state.error} onRetry={load} />}
      {!state.loading && !state.error && (shown.length === 0
        ? <EmptyState title={`No ${tab} bookings`} action={<Link to="/" className="btn-primary">Search flights</Link>} />
        : <div className="space-y-3">{shown.map((b) => {
          const seg = b.offers[0].snapshot.segments;
          return (
            <Link key={b._id} to={`/bookings/${b._id}`} className="card block p-4 hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-bold">{b.route.replace('-', ' → ')} <span className="font-normal text-slate-500">· {b.tripType === 'round' ? 'Round trip' : 'One way'}</span></p><p className="text-sm text-slate-500">{dayLabel(seg[0].departLocal)} · {b.passengers.length} traveller(s) · Ref {b.reference}</p></div>
                <div className="text-right"><StatusBadge status={b.status} /><p className="mt-1 font-bold">{money(b.totalMinor, b.currency)}</p></div>
              </div>
            </Link>
          );
        })}</div>)}
      <Pagination meta={state.meta} onPage={setPage} />
    </div>
  );
}
