import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { del, get, patch, post, errMsg } from '../api/client';
import { ConfirmModal, EmptyState, Field } from '../components/ui';

const nameRx = /^[\p{L}][\p{L} .'-]*$/u;
const profileSchema = z.object({ name: z.string().trim().min(2), phone: z.string().regex(/^(\+?[0-9 ]{8,15})?$/, 'Invalid phone'), airports: z.string().regex(/^([A-Za-z]{3}(,\s*)?)*$/, 'Comma-separated 3-letter codes') });
const paxSchema = z.object({ title: z.enum(['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Master']), firstName: z.string().trim().min(1).regex(nameRx, 'Letters only'), lastName: z.string().trim().min(1).regex(nameRx, 'Letters only'), dob: z.string().min(1, 'Required'), gender: z.enum(['M', 'F', 'X']), type: z.enum(['adult', 'child', 'infant']) });

export default function Profile() {
  const { user, refresh, verificationRequired } = useAuth();
  const [list, setList] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const pf = useForm({ resolver: zodResolver(profileSchema), defaultValues: { name: user.name, phone: user.phone || '', airports: (user.preferredAirports || []).join(', ') } });
  const px = useForm({ resolver: zodResolver(paxSchema), defaultValues: { title: 'Mr', gender: 'M', type: 'adult', firstName: '', lastName: '', dob: '' } });
  const loadList = () => get('/users/passengers').then((r) => setList(r.data)).catch(() => {});
  useEffect(() => { loadList(); }, []);

  const saveProfile = async (v) => {
    try { await patch('/users/profile', { name: v.name, phone: v.phone, preferredAirports: v.airports ? v.airports.split(',').map((s) => s.trim()).filter(Boolean) : [] }); await refresh(); toast.success('Profile saved'); } catch (e) { toast.error(errMsg(e)); }
  };
  const addPax = async (v) => { try { await post('/users/passengers', v); px.reset(); loadList(); toast.success('Passenger saved'); } catch (e) { toast.error(errMsg(e)); } };
  const removePax = async (id) => { try { await del(`/users/passengers/${id}`); loadList(); } catch (e) { toast.error(errMsg(e)); } };
  const doConfirm = async () => {
    try {
      if (confirm.kind === 'delete') { await post('/users/deletion-request'); toast.success('Deletion request recorded'); await refresh(); }
      else await removePax(confirm.id);
    } catch (e) { toast.error(errMsg(e)); }
    setConfirm(null);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>
      {!user.emailVerified && (
        <div className="card flex flex-wrap items-center justify-between gap-2 border-amber-300 bg-amber-50 p-4 text-sm">
          <span>Your email is not verified{verificationRequired ? ' — you must verify it to book.' : '.'}</span>
          <button className="btn-secondary" onClick={() => post('/auth/resend-verification').then(() => toast.success('Verification email sent')).catch((e) => toast.error(errMsg(e)))}>Resend email</button>
        </div>
      )}
      <form onSubmit={pf.handleSubmit(saveProfile)} className="card grid gap-3 p-4 sm:grid-cols-2" noValidate>
        <h2 className="font-bold sm:col-span-2">Account</h2>
        <Field label="Name" htmlFor="pn" error={pf.formState.errors.name?.message}><input id="pn" className="input" {...pf.register('name')} /></Field>
        <Field label="Email"><input className="input bg-slate-100" value={user.email} disabled readOnly /></Field>
        <Field label="Phone" htmlFor="pp" error={pf.formState.errors.phone?.message}><input id="pp" className="input" {...pf.register('phone')} /></Field>
        <Field label="Preferred airports" htmlFor="pa" error={pf.formState.errors.airports?.message}><input id="pa" className="input uppercase" placeholder="DEL, BOM" {...pf.register('airports')} /></Field>
        <div className="sm:col-span-2"><button className="btn-primary">Save profile</button></div>
      </form>

      <section className="card space-y-3 p-4">
        <h2 className="font-bold">Saved passengers</h2>
        {list.length === 0 ? <EmptyState title="No saved passengers" text="Save travellers to fill bookings faster." /> : (
          <ul className="divide-y text-sm">{list.map((p) => <li key={p._id} className="flex items-center justify-between py-2"><span>{p.title} {p.firstName} {p.lastName} <span className="text-slate-500">· {p.type} · {p.dob}</span></span><button className="btn-secondary" aria-label={`Delete ${p.firstName} ${p.lastName}`} onClick={() => setConfirm({ kind: 'pax', id: p._id })}><Trash2 className="h-4 w-4" /></button></li>)}</ul>
        )}
        <form onSubmit={px.handleSubmit(addPax)} className="grid gap-3 border-t pt-3 sm:grid-cols-3" noValidate>
          <Field label="Title"><select className="input" {...px.register('title')}>{['Mr', 'Mrs', 'Ms', 'Miss', 'Mx', 'Master'].map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="First name" error={px.formState.errors.firstName?.message}><input className="input" {...px.register('firstName')} /></Field>
          <Field label="Last name" error={px.formState.errors.lastName?.message}><input className="input" {...px.register('lastName')} /></Field>
          <Field label="Date of birth" error={px.formState.errors.dob?.message}><input type="date" className="input" {...px.register('dob')} /></Field>
          <Field label="Gender"><select className="input" {...px.register('gender')}><option value="M">Male</option><option value="F">Female</option><option value="X">Other</option></select></Field>
          <Field label="Type"><select className="input" {...px.register('type')}><option value="adult">Adult</option><option value="child">Child</option><option value="infant">Infant</option></select></Field>
          <div className="sm:col-span-3"><button className="btn-secondary">Add passenger</button></div>
        </form>
      </section>

      <section className="card p-4 text-sm">
        <h2 className="mb-1 font-bold">Delete account</h2>
        <p className="mb-3 text-slate-600">{user.deletionRequestedAt ? 'A deletion request is pending review.' : 'Request deletion of your account and personal data. Existing bookings may be retained where legally required.'}</p>
        {!user.deletionRequestedAt && <button className="btn-danger" onClick={() => setConfirm({ kind: 'delete' })}>Request account deletion</button>}
      </section>

      <ConfirmModal open={Boolean(confirm)} danger title={confirm?.kind === 'delete' ? 'Request account deletion?' : 'Remove saved passenger?'} confirmLabel="Yes, continue" onConfirm={doConfirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
