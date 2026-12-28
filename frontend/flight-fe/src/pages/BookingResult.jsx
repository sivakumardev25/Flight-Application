import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle, Download } from 'lucide-react';
import { get, errMsg } from '../api/client';
import { DemoBanner, ErrorState, Spinner } from '../components/ui';
import { downloadItinerary } from '../utils/pdf';
import { money } from '../utils/format';

// Shows the TRUE state of the booking (never assumes success from the payment callback).
export default function BookingResult({ failed = false }) {
  const { bookingId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const { data: d } = await get(`/bookings/${bookingId}`);
        if (stop) return;
        setData(d);
        if (['PAID', 'TICKETING'].includes(d.booking.status)) setTimeout(tick, 2500);
      } catch (e) { if (!stop) setError(errMsg(e)); }
    };
    tick();
    return () => { stop = true; };
  }, [bookingId]);

  if (error) return <ErrorState message={error} />;
  if (!data) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;
  const { booking: b, payment, refunds } = data;
  const s = b.status;

  const view = failed || s === 'PAYMENT_FAILED' || s === 'PENDING_PAYMENT'
    ? { icon: <XCircle className="h-12 w-12 text-red-500" />, title: 'Payment not completed', text: 'No money was taken for a confirmed ticket. You can try the payment again.', action: <Link className="btn-primary" to={`/checkout/${b._id}`}>Retry payment</Link> }
    : ['PAID', 'TICKETING'].includes(s)
    ? { icon: <Clock className="h-12 w-12 text-blue-500" />, title: 'Payment received — issuing your ticket', text: 'This normally takes a few seconds. This page updates automatically.' }
    : s === 'CONFIRMED' || s === 'COMPLETED'
    ? { icon: <CheckCircle2 className="h-12 w-12 text-green-600" />, title: 'Booking confirmed', text: `Airline reference (PNR): ${b.pnr}. A confirmation email has been sent to ${b.contact.email}.` }
    : ['TICKETING_FAILED', 'REFUND_PENDING', 'REFUNDED'].includes(s)
    ? { icon: <XCircle className="h-12 w-12 text-orange-500" />, title: 'We could not issue your ticket', text: s === 'REFUNDED' ? `Your payment of ${money(b.totalMinor)} has been refunded in full.` : 'Your payment was received but the airline booking failed. A full refund has been started.' }
    : { icon: <XCircle className="h-12 w-12 text-slate-400" />, title: `Booking ${s.replace(/_/g, ' ').toLowerCase()}`, text: 'Open the booking for details.' };

  return (
    <div className="mx-auto max-w-xl space-y-4 text-center">
      <div className="card flex flex-col items-center gap-3 p-8">
        {view.icon}
        <h1 className="text-2xl font-bold">{view.title}</h1>
        <p className="text-sm text-slate-600">{view.text}</p>
        {b.isDemo && s === 'CONFIRMED' && <DemoBanner>Demo booking: no real airline ticket exists for this reservation.</DemoBanner>}
        <p className="text-xs text-slate-500">Reference {b.reference}{payment && ` · ${payment.mode === 'live' ? 'Live' : payment.mode === 'test' ? 'Test' : 'Demo'} payment`}{refunds?.length ? ` · Refund ${refunds[0].status}` : ''}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {view.action}
          {['CONFIRMED', 'COMPLETED'].includes(s) && <button className="btn-secondary" onClick={() => downloadItinerary(data)}><Download className="h-4 w-4" /> Download itinerary</button>}
          <Link className="btn-secondary" to={`/bookings/${b._id}`}>View booking</Link>
        </div>
      </div>
    </div>
  );
}
