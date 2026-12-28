import { useCallback, useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { get, patch, errMsg } from '../api/client';
import { DataTable, DemoBanner, ErrorState, FlightSkeletons, Pagination, StatusBadge } from '../components/ui';
import { dateTime, money } from '../utils/format';

const iso = (d) => d.toISOString().slice(0, 10);

function useList(url, extra = {}) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true });
  const key = JSON.stringify(extra);
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const r = await get(url, { page, limit: 15, ...extra }); setState({ rows: r.data, meta: r.meta }); } catch (e) { setState({ error: errMsg(e) }); }
  }, [url, page, key]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  return { ...state, page, setPage, reload: load };
}

function ListPage({ title, url, columns, filters, extra }) {
  const l = useList(url, extra);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">{title}</h1>{filters}
      {l.loading && !l.rows ? <FlightSkeletons n={4} /> : l.error ? <ErrorState message={l.error} onRetry={l.reload} /> : <><DataTable columns={columns} rows={l.rows} /><Pagination meta={l.meta} onPage={l.setPage} /></>}
    </div>
  );
}

function useAnalytics() {
  const [range, setRange] = useState({ from: iso(new Date(Date.now() - 29 * 86400000)), to: iso(new Date()) });
  const [state, setState] = useState({ loading: true });
  const load = useCallback(async () => {
    setState({ loading: true });
    try { setState({ data: (await get('/admin/analytics', range)).data }); } catch (e) { setState({ error: errMsg(e) }); }
  }, [range]);
  useEffect(() => { load(); }, [load]);
  return { range, setRange, load, ...state };
}

const RangePicker = ({ range, setRange }) => (
  <div className="flex flex-wrap items-end gap-3">
    <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
    <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
  </div>
);
const Stat = ({ label, value, hint }) => <div className="card p-4"><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 text-2xl font-extrabold">{value}</p>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div>;

function Dashboard() {
  const a = useAnalytics();
  const t = a.data?.totals;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-xl font-bold">Dashboard</h1><RangePicker range={a.range} setRange={a.setRange} /></div>
      {a.data?.note && <DemoBanner>{a.data.note}</DemoBanner>}
      {a.loading ? <FlightSkeletons n={2} /> : a.error ? <ErrorState message={a.error} onRetry={a.load} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total bookings" value={t.bookings} /><Stat label="Confirmed" value={t.confirmed} /><Stat label="Pending" value={t.pending} /><Stat label="Cancelled" value={t.cancelled} />
          <Stat label="Payment volume" value={money(t.paymentVolumeMinor)} hint={`${t.payments} payments`} /><Stat label="Refunds" value={money(t.refundTotalMinor)} hint={`${t.refunds} refunds`} />
          <Stat label="Registered users" value={t.users} hint={`${t.newUsers} new in range`} /><Stat label="Avg booking value" value={money(t.averageBookingValueMinor)} />
          <Stat label="Cancellation rate" value={`${(t.cancellationRate * 100).toFixed(1)}%`} />
        </div>
      )}
    </div>
  );
}

function Analytics() {
  const a = useAnalytics();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-xl font-bold">Analytics</h1><RangePicker range={a.range} setRange={a.setRange} /></div>
      {a.data?.note && <DemoBanner>{a.data.note}</DemoBanner>}
      {a.loading ? <FlightSkeletons n={3} /> : a.error ? <ErrorState message={a.error} onRetry={a.load} /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card p-4"><h2 className="mb-2 font-bold">Bookings by date</h2>
            <div className="h-64"><ResponsiveContainer><BarChart data={a.data.bookingsByDate}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} /><Tooltip /><Bar dataKey="bookings" fill="#2563eb" /></BarChart></ResponsiveContainer></div></section>
          <section className="card p-4"><h2 className="mb-2 font-bold">Revenue trend (captured payments)</h2>
            <div className="h-64"><ResponsiveContainer><LineChart data={a.data.revenueByDate.map((r) => ({ ...r, revenue: r.revenueMinor / 100 }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" fontSize={11} /><YAxis fontSize={11} /><Tooltip formatter={(v) => `₹${v.toLocaleString('en-IN')}`} /><Line dataKey="revenue" stroke="#16a34a" strokeWidth={2} /></LineChart></ResponsiveContainer></div></section>
          <section className="card p-4 lg:col-span-2"><h2 className="mb-2 font-bold">Popular routes</h2>
            <DataTable rows={a.data.popularRoutes.map((r, i) => ({ ...r, _id: i }))} empty="No confirmed bookings in range" columns={[{ header: 'Route', render: (r) => r.route?.replace('-', ' → ') }, { header: 'Bookings', key: 'bookings' }, { header: 'Revenue', render: (r) => money(r.revenueMinor) }]} /></section>
        </div>
      )}
    </div>
  );
}

function Bookings() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const l = useList('/admin/bookings', { status: status || undefined, q: q || undefined });
  const resolve = async (b, r, s) => {
    try { await patch(`/admin/bookings/${b._id}/requests/${r._id}`, { status: s }); toast.success(`Request ${s.toLowerCase()}`); l.reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const columns = [
    { header: 'Reference', key: 'reference' }, { header: 'Customer', render: (b) => <>{b.user?.name}<br /><span className="text-xs text-slate-500">{b.user?.email}</span></> },
    { header: 'Route', render: (b) => b.route?.replace('-', ' → ') }, { header: 'Total', render: (b) => money(b.totalMinor) }, { header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    { header: 'Created', render: (b) => dateTime(b.createdAt) },
    { header: 'Requests', render: (b) => b.requests.filter((r) => r.status === 'PENDING').map((r) => (
      <div key={r._id} className="mb-1 text-xs"><b className="capitalize">{r.type}</b>: {r.message || '—'}<div className="mt-1 flex gap-1"><button className="btn-primary px-2 py-1 text-xs" onClick={() => resolve(b, r, 'APPROVED')}>Approve</button><button className="btn-secondary px-2 py-1 text-xs" onClick={() => resolve(b, r, 'REJECTED')}>Reject</button></div></div>
    )) },
  ];
  const filters = (
    <div className="flex flex-wrap gap-2">
      <select aria-label="Filter by status" className="input w-52" value={status} onChange={(e) => { setStatus(e.target.value); l.setPage(1); }}><option value="">All statuses</option>{['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'CANCEL_REQUESTED', 'CHANGE_REQUESTED', 'REFUNDED', 'TICKETING_FAILED', 'PAYMENT_FAILED'].map((s) => <option key={s}>{s}</option>)}</select>
      <form onSubmit={(e) => { e.preventDefault(); setQ(e.target.ref.value.trim()); l.setPage(1); }} className="flex gap-2"><input name="ref" aria-label="Booking reference" placeholder="Reference" className="input w-40" /><button className="btn-secondary">Search</button></form>
    </div>
  );
  return (
    <div className="space-y-3"><h1 className="text-xl font-bold">Bookings</h1>{filters}
      {l.loading && !l.rows ? <FlightSkeletons n={4} /> : l.error ? <ErrorState message={l.error} onRetry={l.reload} /> : <><DataTable columns={columns} rows={l.rows} /><Pagination meta={l.meta} onPage={l.setPage} /></>}</div>
  );
}

function System() {
  const [h, setH] = useState(null);
  useEffect(() => { get('/admin/provider-health').then((r) => setH(r.data)).catch((e) => toast.error(errMsg(e))); }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Provider health</h1>
      {h && <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Flight provider" value={h.flights.provider} hint={`${h.flights.ok ? 'healthy' : 'DOWN'}${h.flights.latencyMs != null ? ` · ${h.flights.latencyMs}ms` : ''}${h.flights.isDemo ? ' · DEMO DATA' : ''}`} />
        <Stat label="Status provider" value={h.status.provider} hint={h.status.isDemo ? 'DEMO DATA' : 'live'} />
        <Stat label="Payments" value={h.payments.mode.toUpperCase()} hint={h.payments.mode === 'demo' ? 'No Razorpay keys configured' : ''} />
        <Stat label="Email" value={h.email.mode} />
      </div>}
      <ListPage title="Notification log" url="/admin/notifications" columns={[
        { header: 'When', render: (n) => dateTime(n.createdAt) }, { header: 'Type', key: 'type' }, { header: 'To', key: 'to' },
        { header: 'Status', render: (n) => <StatusBadge status={n.status === 'SENT' ? 'CAPTURED' : n.status === 'FAILED' ? 'FAILED' : 'CREATED'} /> }, { header: 'Demo', render: (n) => (n.isDemo ? 'yes (not sent)' : 'no') },
      ]} />
    </div>
  );
}

export default function Admin() {
  const tab = ({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-300'}`;
  return (
    <div className="space-y-5">
      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Admin">
        <NavLink end to="/admin" className={tab}>Dashboard</NavLink><NavLink to="/admin/analytics" className={tab}>Analytics</NavLink><NavLink to="/admin/bookings" className={tab}>Bookings</NavLink>
        <NavLink to="/admin/users" className={tab}>Users</NavLink><NavLink to="/admin/payments" className={tab}>Payments &amp; refunds</NavLink><NavLink to="/admin/audit" className={tab}>Audit logs</NavLink><NavLink to="/admin/system" className={tab}>System</NavLink>
      </nav>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="users" element={<ListPage title="Users" url="/admin/users" columns={[{ header: 'Name', key: 'name' }, { header: 'Email', key: 'email' }, { header: 'Role', key: 'role' }, { header: 'Verified', render: (u) => (u.emailVerified ? 'yes' : 'no') }, { header: 'Joined', render: (u) => dateTime(u.createdAt) }, { header: 'Deletion', render: (u) => (u.deletionRequestedAt ? 'requested' : '—') }]} />} />
        <Route path="payments" element={<ListPage title="Payments & refunds" url="/admin/payments" columns={[{ header: 'Booking', render: (p) => p.booking?.reference }, { header: 'Order', key: 'razorpayOrderId' }, { header: 'Amount', render: (p) => money(p.amountMinor) }, { header: 'Status', render: (p) => <StatusBadge status={p.status} /> }, { header: 'Mode', key: 'mode' }, { header: 'Refunded', render: (p) => (p.refunds.length ? `${money(p.refundedMinor)} (${p.refunds.map((r) => r.status).join(', ')})` : '—') }, { header: 'Date', render: (p) => dateTime(p.createdAt) }]} />} />
        <Route path="audit" element={<ListPage title="Audit logs" url="/admin/audit-logs" columns={[{ header: 'When', render: (a) => dateTime(a.createdAt) }, { header: 'Actor', render: (a) => a.actor?.email || '—' }, { header: 'Action', key: 'action' }, { header: 'Target', render: (a) => `${a.targetType || ''} ${a.targetId || ''}` }, { header: 'Summary', key: 'summary' }, { header: 'IP', key: 'ip' }]} />} />
        <Route path="system" element={<System />} />
      </Routes>
    </div>
  );
}
