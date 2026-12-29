import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { get, errMsg } from '../api/client';
import { DemoBanner, ErrorState, Field, Spinner, StatusBadge } from '../components/ui';
import { dateTime, todayStr } from '../utils/format';

const schema = z.object({ flightNumber: z.string().trim().regex(/^[A-Za-z0-9]{2}\d{1,4}$/, 'Format like 6E123'), date: z.string().min(1, 'Choose a date') });

export default function FlightStatus() {
  const [state, setState] = useState({});
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { flightNumber: '', date: todayStr() } });
  const submit = async (v) => {
    setState({ loading: true });
    try { setState({ data: (await get('/flights/status', v)).data }); } catch (e) { setState({ error: errMsg(e) }); }
  };
  const d = state.data;
  const row = (label, v) => <div className="flex justify-between border-b py-2 text-sm"><span className="text-slate-500">{label}</span><span className="font-medium">{v ? dateTime(v) : '—'}</span></div>;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Flight status</h1>
      <form onSubmit={handleSubmit(submit)} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
        <Field label="Flight number" htmlFor="fn" error={errors.flightNumber?.message}><input id="fn" className="input uppercase" placeholder="6E123" {...register('flightNumber')} /></Field>
        <Field label="Date" htmlFor="fd" error={errors.date?.message}><input id="fd" type="date" className="input" {...register('date')} /></Field>
        <button className="btn-primary" disabled={state.loading}>{state.loading ? <Spinner className="h-4 w-4" /> : 'Check'}</button>
      </form>
      {state.error && <ErrorState message={state.error} />}
      {d && (
        <div className="card p-4">
          {d.isDemo && <DemoBanner>{d.note}</DemoBanner>}
          <div className="my-3 flex items-center justify-between"><h2 className="text-lg font-bold">{d.flightNumber}</h2><StatusBadge status={d.state} /></div>
          {row('Scheduled departure', d.scheduledDeparture)}{row('Estimated departure', d.estimatedDeparture)}{row('Actual departure', d.actualDeparture)}
          {row('Scheduled arrival', d.scheduledArrival)}{row('Estimated arrival', d.estimatedArrival)}{row('Actual arrival', d.actualArrival)}
          <div className="flex justify-between border-b py-2 text-sm"><span className="text-slate-500">Terminal / Gate</span><span className="font-medium">{d.terminal || '—'} / {d.gate || '—'}</span></div>
          <p className="mt-3 text-xs text-slate-500">Source: {d.provider} · last updated {dateTime(d.fetchedAt)}. Status data is periodic and may not reflect the latest changes.</p>
        </div>
      )}
    </div>
  );
}
