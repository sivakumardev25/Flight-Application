import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { get, post, errMsg } from '../api/client';
import FlightCard from '../components/FlightCard';
import { DemoBanner, ErrorState, FlightSkeletons, Spinner } from '../components/ui';
import { money, dateTime } from '../utils/format';

const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = resolve; s.onerror = () => reject(new Error('Could not load Razorpay checkout'));
  document.body.appendChild(s);
  return undefined;
});

export default function Checkout() {
  const { bookingId } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState(null);

  useEffect(() => {
    get(`/bookings/${bookingId}`).then((r) => {
      if (!['PENDING_PAYMENT', 'PAYMENT_FAILED'].includes(r.data.booking.status)) nav(`/bookings/${bookingId}/result`, { replace: true });
      else setData(r.data);
    }).catch((e) => setError(errMsg(e)));
  }, [bookingId, nav]);

  const done = () => nav(`/bookings/${bookingId}/result`);

  const pay = async () => {
    setBusy(true);
    try {
      const { data: o } = await post('/payments/create-order', { bookingId });
      setMode(o.mode);
      if (o.mode === 'demo') {
        await post('/payments/demo-pay', { orderId: o.orderId });
        return done();
      }
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amountMinor, currency: o.currency, name: 'SkyWay Flights', description: `Booking ${o.reference}`,
        prefill: { email: data.booking.contact.email, contact: data.booking.contact.phone },
        theme: { color: '#1d4ed8' },
        // The callback is NOT proof of payment: the server verifies the signature and decides.
        handler: async (resp) => {
          try { await post('/payments/verify', resp); } catch (e) { toast.error(errMsg(e)); }
          done();
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rz.on('payment.failed', () => nav(`/bookings/${bookingId}/failed`));
      rz.open();
      return undefined;
    } catch (e) {
      toast.error(errMsg(e));
      if (['BOOKING_EXPIRED', 'NOT_PAYABLE'].includes(e.apiError?.code)) done();
      setBusy(false);
      return undefined;
    }
  };

  if (error) return <ErrorState message={error} />;
  if (!data) return <FlightSkeletons n={2} />;
  const { booking: b } = data;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Review &amp; pay</h1>
      <DemoBanner>{mode === 'test' ? 'Razorpay TEST mode — use Razorpay test cards; no real money moves.' : 'Demo payment gateway — no real payment is taken and no real ticket is issued.'}</DemoBanner>
      {b.offers.map((o) => <FlightCard key={o.offerId} offer={o.snapshot} selected onSelect={() => {}} perPax={`${o.role} · per adult`} />)}
      <section className="card p-4 text-sm">
        <h2 className="mb-2 font-bold">Passengers</h2>
        <ul className="list-inside list-decimal">{b.passengers.map((p, i) => <li key={i}>{p.title} {p.firstName} {p.lastName} <span className="text-slate-500">({p.type})</span></li>)}</ul>
        <h2 className="mb-1 mt-4 font-bold">Fare rules</h2>
        {b.offers.map((o) => <p key={o.role} className="text-slate-600"><b className="capitalize">{o.role}:</b> {o.snapshot.fareConditions.notes.join('; ')}</p>)}
      </section>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="text-xs text-slate-500">Total (incl. taxes) · ref {b.reference}</p><p className="text-2xl font-extrabold text-brand-700">{money(b.totalMinor, b.currency)}</p><p className="text-xs text-slate-500">Pay before {dateTime(b.expiresAt)}</p></div>
        <button className="btn-primary" onClick={pay} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Pay now</button>
      </section>
      <p className="text-xs text-slate-500">Your ticket is only confirmed after payment is verified and the airline system returns a booking reference.</p>
    </div>
  );
}
