import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Button, Icon, Input, Logo, Photo,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function AuthShell({ title, subtitle, children, footer, photo = 'hero' }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <Photo name={photo} eager overlay="left" className="hidden lg:block">
        <div className="flex h-full flex-col justify-between p-10 xl:p-14">
          <Link to="/" className="self-start"><Logo light /></Link>
          <div className="max-w-md">
            <p className="eyebrow text-leaf-300">Farm-to-table traceability</p>
            <h2 className="mt-4 text-4xl font-extrabold leading-tight text-white">Every hand-over, recorded and verifiable.</h2>
            <p className="mt-4 text-brand-50/85">Register harvests, accept custody transfers and give consumers a product history they can check.</p>
            <ul className="mt-8 space-y-3 text-sm text-white/90">
              {['Dashboards for farmers, distributors and retailers', 'Custody moves only when the recipient accepts', 'SHA-256 hash-linked custody records'].map((t) => (
                <li key={t} className="flex items-center gap-3"><Icon name="checkCircle" className="h-5 w-5 shrink-0 text-leaf-400" /> {t}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/60">Daffodil International University · Software Engineering Project</p>
        </div>
      </Photo>
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:invisible"><Logo /></Link>
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-800"><Icon name="arrowLeft" className="h-4 w-4" /> Back to home</Link>
        </div>
        <div className="flex flex-1 items-center">
          <div className="mx-auto w-full max-w-md py-10 animate-fade-up">
            <h1 className="text-3xl font-extrabold">{title}</h1>
            <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <div className="mt-8 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">{footer}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [notice, setNotice] = useState(location.state?.notice || null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!values.email || !values.password) { setError('Enter your email and password.'); return; }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const user = await login(values.email.trim(), values.password);
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}!`);
      const from = location.state?.from;
      navigate(from && from.startsWith('/app') ? from : '/app', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Log in"
      subtitle="Access your FarmChain Trace dashboard."
      footer={<>New to FarmChain Trace? <Link to="/register" className="font-semibold text-brand-700 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        {notice && <Alert tone="info">{notice}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Email address" type="email" autoComplete="email" value={values.email} onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))} required />
        <Input label="Password" type="password" autoComplete="current-password" value={values.password} onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))} required />
        <Button type="submit" className="w-full" loading={loading} icon="login">Log in</Button>
      </form>
      <div className="mt-6 flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4 text-sm text-slate-600">
        <Icon name="scan" className="h-5 w-5 shrink-0 text-brand-700" />
        <p>Shopping? You don&apos;t need an account. <Link to="/scan" className="font-semibold text-brand-700 hover:underline">Scan a product</Link> to view its history.</p>
      </div>
    </AuthShell>
  );
}

const ROLE_OPTIONS = [
  { value: 'FARMER', title: 'Farmer', text: 'Register harvest batches', icon: 'sprout' },
  { value: 'DISTRIBUTOR', title: 'Distributor', text: 'Move batches to retailers', icon: 'truck' },
  { value: 'RETAILER', title: 'Retailer', text: 'Sell & issue QR codes', icon: 'store' },
];

function validateRegistration(v) {
  const e = {};
  if (v.fullName.trim().length < 2) e.fullName = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address.';
  if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) e.password = 'At least 8 characters, with letters and numbers.';
  if (v.confirm !== v.password) e.confirm = 'Passwords do not match.';
  if (v.phone && !/^\+?[0-9\s-]{7,20}$/.test(v.phone.trim())) e.phone = 'Enter a valid phone number.';
  return e;
}

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    role: 'FARMER', fullName: '', email: '', password: '', confirm: '', organizationName: '', phone: '', location: '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    const found = validateRegistration(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      const { confirm, ...payload } = values; // eslint-disable-line no-unused-vars
      const result = await register({
        ...payload,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        organizationName: payload.organizationName.trim() || null,
        phone: payload.phone.trim() || null,
        location: payload.location.trim() || null,
      });
      if (result.loggedIn) {
        toast.success('Account created. Welcome to FarmChain Trace!');
        navigate('/app', { replace: true });
      } else {
        navigate('/login', { replace: true, state: { notice: result.message } });
      }
    } catch (err) {
      setError(err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      photo="vegetableFarm"
      title="Create your account"
      subtitle="Join the FarmChain Trace supply chain network."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset>
          <legend className="label">I am a…</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROLE_OPTIONS.map((r) => (
              <label key={r.value} className={`cursor-pointer rounded-xl border p-3 text-center transition focus-within:ring-2 focus-within:ring-brand-500 ${values.role === r.value ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
                <input type="radio" name="role" value={r.value} checked={values.role === r.value} onChange={set('role')} className="sr-only" />
                <Icon name={r.icon} className={`mx-auto h-6 w-6 ${values.role === r.value ? 'text-brand-700' : 'text-slate-400'}`} />
                <span className="mt-1.5 block text-sm font-bold text-slate-800">{r.title}</span>
                <span className="hidden text-[11px] text-slate-500 sm:block">{r.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Input label="Full name" required autoComplete="name" value={values.fullName} onChange={set('fullName')} error={errors.fullName} maxLength={100} />
        <Input label="Email address" required type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Password" required type="password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} hint="8+ characters, letters and numbers" />
          <Input label="Confirm password" required type="password" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} error={errors.confirm} />
        </div>
        <Input label={values.role === 'FARMER' ? 'Farm name' : 'Organization name'} value={values.organizationName} onChange={set('organizationName')} error={errors.organizationName} maxLength={150} hint="Shown to supply chain partners and on public trace pages" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Phone" type="tel" autoComplete="tel" value={values.phone} onChange={set('phone')} error={errors.phone} hint="Private — never shown publicly" />
          <Input label="Location" value={values.location} onChange={set('location')} error={errors.location} placeholder="Upazila, District" maxLength={200} />
        </div>
        <Button type="submit" className="w-full" loading={loading} icon="check">Create account</Button>
      </form>
    </AuthShell>
  );
}
