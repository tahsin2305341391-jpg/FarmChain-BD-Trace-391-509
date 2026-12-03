import { useState } from 'react';
import {
  Alert, AsyncContent, Badge, Button, Card, DefinitionList, Input, PageHeader, StatusBadge,
} from '../../components/ui';
import { profileApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ACCOUNT_STATUS, ROLE_LABEL, formatDateTime } from '../../utils/format';

function ProfileForm({ profile, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState({
    fullName: profile.fullName || '', organizationName: profile.organizationName || '', phone: profile.phone || '', location: profile.location || '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (f) => (e) => { setValues((v) => ({ ...v, [f]: e.target.value })); setErrors((er) => ({ ...er, [f]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    if (values.fullName.trim().length < 2) { setErrors({ fullName: 'Enter your full name.' }); return; }
    setSaving(true);
    setError(null);
    try {
      const { data, message } = await profileApi.update({
        fullName: values.fullName.trim(),
        organizationName: values.organizationName.trim() || null,
        phone: values.phone.trim() || null,
        location: values.location.trim() || null,
      });
      toast.success(message);
      onSaved(data);
    } catch (err) {
      setError(err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error && <Alert>{error}</Alert>}
      <Input label="Full name" required value={values.fullName} onChange={set('fullName')} error={errors.fullName} maxLength={100} />
      <Input label="Organization / farm name" value={values.organizationName} onChange={set('organizationName')} error={errors.organizationName} maxLength={150} hint="Displayed to partners and on public trace pages" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Phone" type="tel" value={values.phone} onChange={set('phone')} error={errors.phone} hint="Private" />
        <Input label="Location" value={values.location} onChange={set('location')} error={errors.location} maxLength={200} />
      </div>
      <div className="flex justify-end"><Button type="submit" loading={saving} icon="check">Save changes</Button></div>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (f) => (e) => { setValues((v) => ({ ...v, [f]: e.target.value })); setErrors((er) => ({ ...er, [f]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!values.currentPassword) found.currentPassword = 'Enter your current password.';
    if (values.newPassword.length < 8 || !/[A-Za-z]/.test(values.newPassword) || !/\d/.test(values.newPassword)) found.newPassword = 'At least 8 characters with letters and numbers.';
    if (values.confirm !== values.newPassword) found.confirm = 'Passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setError(null);
    try {
      const { message } = await profileApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      toast.success(message);
      setValues({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setError(err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error && <Alert>{error}</Alert>}
      <Input label="Current password" type="password" autoComplete="current-password" value={values.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
      <Input label="New password" type="password" autoComplete="new-password" value={values.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
      <Input label="Confirm new password" type="password" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} error={errors.confirm} />
      <div className="flex justify-end"><Button type="submit" loading={saving} icon="lock">Change password</Button></div>
    </form>
  );
}

export default function ProfilePage() {
  const { updateUser } = useAuth();
  const { data, loading, error, reload, setData } = useAsync(() => profileApi.get(), []);
  return (
    <div>
      <PageHeader title="Profile" description="Manage your account details and password." />
      <AsyncContent loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Account" className="lg:col-span-1">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-100 font-display text-xl font-extrabold text-brand-800">{data.fullName.charAt(0)}</span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{data.fullName}</p>
                  <Badge tone="green">{ROLE_LABEL[data.role]}</Badge>
                </div>
              </div>
              <DefinitionList items={[
                ['Email', data.email],
                ['Status', <StatusBadge key="s" map={ACCOUNT_STATUS} value={data.status} />],
                ['Member since', formatDateTime(data.createdAt)],
                ['Last login', formatDateTime(data.lastLoginAt)],
              ]}
              />
            </Card>
            <div className="space-y-6 lg:col-span-2">
              <Card title="Profile details">
                <ProfileForm profile={data} onSaved={(p) => { setData(p); updateUser(p); }} />
              </Card>
              <Card title="Change password"><PasswordForm /></Card>
            </div>
          </div>
        )}
      </AsyncContent>
    </div>
  );
}
