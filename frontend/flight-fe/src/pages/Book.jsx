import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { get, post, errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FlightCard from '../components/FlightCard';
import { DemoBanner, ErrorState, Field, FlightSkeletons, Spinner } from '../components/ui';
import { estimateTotal, money } from '../utils/format';

const nameRx = /^[\p{L}][\p{L} .'-]*$/u;
const pSchema = z.object({
  type: z.enum(['adult', 'child', 'infant']), title: z.enum(['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Master']),
  firstName: z.string().trim().min(1, 'Required').regex(nameRx, 'Letters only'), lastName: z.string().trim().min(1, 'Required').regex(nameRx, 'Letters only'),
  dob: z.string().min(1, 'Required'), gender: z.enum(['M', 'F', 'X']),
});
const schema = z.object({ passengers: z.array(pSchema), email: z.string().email('Valid email required'), phone: z.string().regex(/^\+?[0-9 ]{8,15}$/, 'Valid phone required') });

export default function Book() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { user, verificationRequired } = useAuth();
  const ids = { out: params.get('out'), ret: params.get('ret') };
  const pax = { adults: +params.get('adults') || 1, children: +params.get('children') || 0, infants: +params.get('infants') || 0 };
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState([]);
  const [busy, setBusy] = useState(false);
  const idemKey = useRef(crypto.randomUUID());

  const defaults = useMemo(() => ({
    passengers: [
      ...Array.from({ length: pax.adults }, () => ({ type: 'adult', title: 'Mr', firstName: '', lastName: '', dob: '', gender: 'M' })),
      ...Array.from({ length: pax.children }, () => ({ type: 'child', title: 'Master', firstName: '', lastName: '', dob: '', gender: 'M' })),
      ...Array.from({ length: pax.infants }, () => ({ type: 'infant', title: 'Master', firstName: '', lastName: '', dob: '', gender: 'M' })),
    ],
    email: user?.email || '', phone: user?.phone || '',
  }), []); // eslint-disable-line
  const { register, handleSubmit, setValue, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: defaults });

  const loadOffers = async () => {
    setOffers(null); setError(null);
    try {
      const list = await Promise.all([ids.out, ids.ret].filter(Boolean).map((id) => get(`/flights/offers/${id}`).then((r) => r.data)));
      setOffers(list);
    } catch (e) { setError(errMsg(e)); }
  };
  useEffect(() => { loadOffers(); get('/users/passengers').then((r) => setSaved(r.data)).catch(() => {}); }, []); // eslint-disable-line

  const total = offers ? offers.reduce((s, o) => s + estimateTotal(o.priceMinor, pax), 0) : 0;

  const fill = (i, id) => {
    const p = saved.find((s) => s._id === id);
    if (!p) return;
    ['title', 'firstName', 'lastName', 'dob', 'gender'].forEach((k) => setValue(`passengers.${i}.${k}`, p[k], { shouldValidate: true }));
  };

  const submit = async (v) => {
    setBusy(true);
    try {
      const { data } = await post('/bookings', { outboundOfferId: ids.out, returnOfferId: ids.ret || undefined, passengers: v.passengers, contact: { email: v.email, phone: v.phone } }, { 'Idempotency-Key': idemKey.current });
      nav(`/checkout/${data.booking._id}`);
    } catch (e) {
      const c = e.apiError?.code;
      if (c === 'PRICE_CHANGED') { toast(`Fare changed: now ${money(e.apiError.details.newPriceMinor)} per adult. Please review.`, { icon: '⚠️', duration: 6000 }); idemKey.current = crypto.randomUUID(); loadOffers(); }
      else if (c === 'OFFER_EXPIRED') setError('This fare has expired. Please search again.');
      else toast.error(errMsg(e));
    } finally { setBusy(false); }
  };

  if (error) return <ErrorState message={error} onRetry={() => nav(-1)} />;
  if (!offers) return <FlightSkeletons n={2} />;

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-6 lg:grid-cols-[1fr_320px]" noValidate>
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Passenger details</h1>
        <DemoBanner>Demo booking — names are not sent to any airline. Use any realistic test details.</DemoBanner>
        {verificationRequired && !user.emailVerified && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">Please verify your email before booking — check your inbox.</div>}
        {offers.map((o, i) => <FlightCard key={o.offerId} offer={o} selected onSelect={() => {}} perPax={i ? 'return · per adult' : 'outbound · per adult'} />)}
        {defaults.passengers.map((p, i) => (
          <fieldset key={i} className="card space-y-3 p-4">
            <legend className="px-1 text-sm font-bold capitalize">Passenger {i + 1} · {p.type}</legend>
            <input type="hidden" {...register(`passengers.${i}.type`)} />
            {saved.length > 0 && <select className="input" aria-label="Fill from saved passenger" defaultValue="" onChange={(e) => fill(i, e.target.value)}><option value="">Fill from a saved passenger…</option>{saved.map((s) => <option key={s._id} value={s._id}>{s.firstName} {s.lastName}</option>)}</select>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" htmlFor={`t${i}`}><select id={`t${i}`} className="input" {...register(`passengers.${i}.title`)}>{['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Master'].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Gender" htmlFor={`g${i}`}><select id={`g${i}`} className="input" {...register(`passengers.${i}.gender`)}><option value="M">Male</option><option value="F">Female</option><option value="X">Other</option></select></Field>
              <Field label="First name" htmlFor={`f${i}`} error={errors.passengers?.[i]?.firstName?.message}><input id={`f${i}`} className="input" autoComplete="given-name" {...register(`passengers.${i}.firstName`)} /></Field>
              <Field label="Last name" htmlFor={`l${i}`} error={errors.passengers?.[i]?.lastName?.message}><input id={`l${i}`} className="input" autoComplete="family-name" {...register(`passengers.${i}.lastName`)} /></Field>
              <Field label="Date of birth" htmlFor={`d${i}`} error={errors.passengers?.[i]?.dob?.message}><input id={`d${i}`} type="date" max={new Date().toISOString().slice(0, 10)} className="input" {...register(`passengers.${i}.dob`)} /></Field>
            </div>
          </fieldset>
        ))}
        <fieldset className="card grid gap-3 p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-bold">Contact for confirmation</legend>
          <Field label="Email" htmlFor="ce" error={errors.email?.message}><input id="ce" type="email" className="input" {...register('email')} /></Field>
          <Field label="Phone" htmlFor="cp" error={errors.phone?.message}><input id="cp" type="tel" className="input" placeholder="+91 98765 43210" {...register('phone')} /></Field>
        </fieldset>
        <p className="text-xs text-slate-500">Seat selection is not yet implemented — seats are assigned at check-in (demo).</p>
      </div>
      <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-20" aria-label="Price summary">
        <h2 className="font-bold">Price summary</h2>
        {offers.map((o, i) => <div key={o.offerId} className="flex justify-between text-sm"><span>{i ? 'Return' : 'Outbound'} (fare incl. taxes)</span><span>{money(estimateTotal(o.priceMinor, pax))}</span></div>)}
        <p className="text-xs text-slate-500">{pax.adults} adult · {pax.children} child (75%) · {pax.infants} infant (10%)</p>
        <div className="flex justify-between border-t pt-3 text-lg font-extrabold"><span>Total</span><span>{money(total)}</span></div>
        <p className="text-xs text-slate-500">The price is re-checked with the airline system before your booking is created.</p>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Continue to payment</button>
      </aside>
    </form>
  );
}
