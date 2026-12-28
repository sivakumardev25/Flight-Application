import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errMsg } from '../api/client';
import FlightCard from '../components/FlightCard';
import { ConfirmModal, DemoBanner, ErrorState, FlightSkeletons, StatusBadge } from '../components/ui';
import { dateTime, money } from '../utils/format';
import { downloadItinerary } from '../utils/pdf';

export default function BookingDetails() {
  const { bookingId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // 'cancel' | 'change'
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => get(`/bookings/${bookingId}`).then((r) => setData(r.data)).catch((e) => setError(errMsg(e))), [bookingId]);
  useEffect(() => { load(); }, [load]);

  const act = async () => {
    setBusy(true);
    try {
      if (modal === 'cancel') {
        const { data: r } = await post(`/bookings/${bookingId}/cancel`, { reason: text || undefined });
        toast.success(r.mode === 'direct' ? `Cancelled. Refund of ${money(r.refundMinor)} initiated.` : 'Cancellation requested — awaiting processing.');
      } else {
        if (text.trim().length < 5) { toast.error('Please describe the change (min 5 characters)'); setBusy(false); return; }
        const { data: r } = await post(`/bookings/${bookingId}/change`, { message: text });
        toast.success(r.notice, { duration: 6000 });
      }
      setModal(null); setText(''); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  if (error) return <ErrorState message={error} />;
  if (!data) return <FlightSkeletons n={3} />;
  const { booking: b, payment, refunds } = data;
  const active = b.status === 'CONFIRMED';
  const ticketed = ['CONFIRMED', 'COMPLETED', 'CANCEL_REQUESTED', 'CHANGE_REQUESTED'].includes(b.status);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Booking {b.reference}</h1><p className="text-sm text-slate-500">Created {dateTime(b.createdAt)}</p></div>
        <StatusBadge status={b.status} />
      </div>
      {b.isDemo && <DemoBanner>Demo booking — no real airline ticket exists for this reservation.</DemoBanner>}
      {b.pnr && <p className="card p-4">Airline reference (PNR): <b className="text-lg tracking-widest">{b.pnr}</b></p>}
      {b.offers.map((o) => <div key={o.offerId}><h2 className="mb-2 font-bold capitalize">{o.role}</h2><FlightCard offer={o.snapshot} selected onSelect={() => {}} /></div>)}

      <section className="card p-4"><h2 className="mb-2 font-bold">Passengers</h2>
        <ul className="divide-y text-sm">{b.passengers.map((p, i) => { const t = b.tickets?.find((x) => x.passengerName === `${p.firstName} ${p.lastName}`); return <li key={i} className="flex justify-between py-2"><span>{p.title} {p.firstName} {p.lastName} <span className="text-slate-500">({p.type})</span></span>{t && <span className="font-mono text-xs">{t.ticketNumber}</span>}</li>; })}</ul>
      </section>

      <section className="card p-4 text-sm"><h2 className="mb-2 font-bold">Payment</h2>
        <p>Total: <b>{money(b.totalMinor, b.currency)}</b></p>
        {payment ? <p className="text-slate-600">Status <StatusBadge status={payment.status} /> · {payment.mode === 'live' ? 'Live' : payment.mode === 'test' ? 'TEST' : 'DEMO'} payment · Receipt {payment.receiptNo || '—'}{payment.capturedAt && ` · Paid ${dateTime(payment.capturedAt)}`}</p> : <p className="text-slate-500">No payment yet.</p>}
        {refunds.map((r) => <p key={r._id} className="mt-1 text-slate-600">Refund {money(r.amountMinor, r.currency)} <StatusBadge status={r.status} /> · {r.reason}</p>)}
        {b.status === 'PENDING_PAYMENT' && <Link to={`/checkout/${b._id}`} className="btn-primary mt-3">Complete payment</Link>}
      </section>

      {b.requests?.length > 0 && <section className="card p-4 text-sm"><h2 className="mb-2 font-bold">Requests</h2>
        {b.requests.map((r) => <p key={r._id} className="py-1"><b className="capitalize">{r.type} request</b> <StatusBadge status={r.status} /> — {r.message || 'no message'}{r.resolutionNote && ` (${r.resolutionNote})`}</p>)}
        <p className="mt-2 text-xs text-slate-500">A request is not a change to your reservation until it is approved.</p></section>}

      <div className="flex flex-wrap gap-2 print:hidden">
        {ticketed && <button className="btn-secondary" onClick={() => downloadItinerary(data)}><Download className="h-4 w-4" /> Itinerary PDF</button>}
        {ticketed && <button className="btn-secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</button>}
        {active && <button className="btn-secondary" onClick={() => setModal('change')}>Request change</button>}
        {active && <button className="btn-danger" onClick={() => setModal('cancel')}>Cancel booking</button>}
        <Link to="/refund-policy" className="btn-secondary">Cancellation rules</Link>
      </div>

      <ConfirmModal open={modal === 'cancel'} title="Cancel this booking?" danger confirmLabel="Cancel booking" busy={busy} onConfirm={act} onClose={() => setModal(null)}
        text={`Refund is based on the fare rule: ${b.offers[0].snapshot.fareConditions.notes[0]}. This cannot be undone.`}>
        <label className="label" htmlFor="why">Reason (optional)</label><textarea id="why" className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      </ConfirmModal>
      <ConfirmModal open={modal === 'change'} title="Request a change" confirmLabel="Send request" busy={busy} onConfirm={act} onClose={() => setModal(null)}
        text="Date and passenger changes are handled as a request. Your reservation stays as-is until the request is approved.">
        <label className="label" htmlFor="chg">What would you like to change?</label><textarea id="chg" className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      </ConfirmModal>
    </div>
  );
}
