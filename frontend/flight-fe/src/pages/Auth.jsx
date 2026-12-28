import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { post, errMsg } from '../api/client';
import { Field, Spinner } from '../components/ui';

const Shell = ({ title, children, footer }) => (
  <div className="mx-auto max-w-md"><div className="card space-y-4 p-6"><h1 className="text-2xl font-bold">{title}</h1>{children}</div><p className="mt-4 text-center text-sm text-slate-600">{footer}</p></div>
);
const pw = z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const Submit = ({ busy, children }) => <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}{children}</button>;

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email: z.string().email('Valid email required'), password: z.string().min(1, 'Required') })) });
  const submit = async (v) => {
    setBusy(true);
    try { await login(v); nav(loc.state?.from || '/', { replace: true }); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Log in" footer={<>New here? <Link className="font-semibold text-brand-700" to="/register">Create an account</Link></>}>
      <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
        <Field label="Email" htmlFor="e" error={errors.email?.message}><input id="e" type="email" autoComplete="email" className="input" {...register('email')} /></Field>
        <Field label="Password" htmlFor="p" error={errors.password?.message}><input id="p" type="password" autoComplete="current-password" className="input" {...register('password')} /></Field>
        <Submit busy={busy}>Log in</Submit>
        <Link to="/forgot-password" className="block text-center text-sm text-brand-700">Forgot password?</Link>
      </form>
    </Shell>
  );
}

export function Register() {
  const { register: signup } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ name: z.string().trim().min(2, 'Enter your name'), email: z.string().email('Valid email required'), password: pw })) });
  const submit = async (v) => {
    setBusy(true);
    try { await signup(v); toast.success('Account created. Check your email to verify it.'); nav('/'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Create account" footer={<>Already registered? <Link className="font-semibold text-brand-700" to="/login">Log in</Link></>}>
      <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
        <Field label="Full name" htmlFor="n" error={errors.name?.message}><input id="n" autoComplete="name" className="input" {...register('name')} /></Field>
        <Field label="Email" htmlFor="e" error={errors.email?.message}><input id="e" type="email" autoComplete="email" className="input" {...register('email')} /></Field>
        <Field label="Password" htmlFor="p" error={errors.password?.message}><input id="p" type="password" autoComplete="new-password" className="input" {...register('password')} /></Field>
        <Submit busy={busy}>Sign up</Submit>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const { refresh } = useAuth();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const token = params.get('token');
    if (!token) return setState({ error: 'Missing verification token' });
    post('/auth/verify-email', { token }).then(() => { setState({ ok: true }); refresh(); }).catch((e) => setState({ error: errMsg(e) }));
    return undefined;
  }, []); // eslint-disable-line
  return (
    <Shell title="Email verification" footer={<Link className="font-semibold text-brand-700" to="/">Back to home</Link>}>
      {state.loading && <Spinner />}
      {state.ok && <p className="text-green-700" role="status">Your email is verified. You can now book flights.</p>}
      {state.error && <p className="text-red-600" role="alert">{state.error}</p>}
    </Shell>
  );
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email: z.string().email('Valid email required') })) });
  const submit = async (v) => { setBusy(true); try { await post('/auth/forgot-password', v); setSent(true); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  return (
    <Shell title="Forgot password" footer={<Link className="font-semibold text-brand-700" to="/login">Back to log in</Link>}>
      {sent ? <p role="status">If that email is registered, a reset link is on its way (valid for 1 hour).</p> : (
        <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
          <Field label="Email" htmlFor="e" error={errors.email?.message}><input id="e" type="email" className="input" {...register('email')} /></Field>
          <Submit busy={busy}>Send reset link</Submit>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ password: pw, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })) });
  const submit = async (v) => {
    setBusy(true);
    try { await post('/auth/reset-password', { token: params.get('token'), password: v.password }); toast.success('Password updated. Please log in.'); nav('/login'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Choose a new password" footer={null}>
      <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
        <Field label="New password" htmlFor="p" error={errors.password?.message}><input id="p" type="password" autoComplete="new-password" className="input" {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="c" error={errors.confirm?.message}><input id="c" type="password" autoComplete="new-password" className="input" {...register('confirm')} /></Field>
        <Submit busy={busy}>Update password</Submit>
      </form>
    </Shell>
  );
}
