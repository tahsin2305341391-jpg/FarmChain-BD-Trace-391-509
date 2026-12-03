import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert, AsyncContent, Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Pagination, SearchInput, Select, Textarea,
} from '../../components/ui';
import { productApi } from '../../api/services';
import { useAsync, useDebounce } from '../../hooks/useAsync';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, formatDate } from '../../utils/format';

const EMPTY = { name: '', category: '', variety: '', description: '' };

function ProductModal({ open, onClose, product, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(product ? { name: product.name, category: product.category, variety: product.variety || '', description: product.description || '' } : EMPTY);
      setErrors({});
      setError(null);
    }
  }, [open, product]);

  const set = (f) => (e) => { setValues((v) => ({ ...v, [f]: e.target.value })); setErrors((er) => ({ ...er, [f]: undefined })); };

  const submit = async (e) => {
    e?.preventDefault();
    const found = {};
    if (values.name.trim().length < 2) found.name = 'Enter a product name.';
    if (values.category.trim().length < 2) found.category = 'Select a category.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setError(null);
    const payload = {
      name: values.name.trim(), category: values.category.trim(), variety: values.variety.trim() || null, description: values.description.trim() || null,
    };
    try {
      const { message } = product ? await productApi.update(product.id, payload) : await productApi.create(payload);
      toast.success(message);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.status === 409 ? 'You already have a product with this name and variety.' : err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={product ? 'Edit product' : 'Add product'}
      description="Products are the items you grow. Each harvest is registered as a batch of a product."
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button icon="check" loading={saving} onClick={submit}>{product ? 'Save changes' : 'Add product'}</Button>
        </>
      )}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input label="Product name" required value={values.name} onChange={set('name')} error={errors.name} placeholder="e.g. Boro Rice" maxLength={120} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" required value={values.category} onChange={set('category')} error={errors.category} placeholder="Select category" options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <Input label="Variety" value={values.variety} onChange={set('variety')} placeholder="e.g. BRRI dhan28" maxLength={80} />
        </div>
        <Textarea label="Description" value={values.description} onChange={set('description')} maxLength={1000} />
        {product && <p className="text-xs text-slate-500">Existing batches keep the product details recorded at registration time.</p>}
      </form>
    </Modal>
  );
}

export default function ProductsPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);
  const query = useDebounce(q);
  const { data, loading, error, reload } = useAsync(() => productApi.list({ q: query, page, limit: 12 }), [query, page]);

  const toggle = async () => {
    setBusy(true);
    try {
      const { message } = await productApi.setStatus(toggling.id, !toggling.isActive);
      toast.success(message);
      setToggling(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My products"
        description="Your catalogue of agricultural products. Register harvest batches against these products."
        actions={<Button icon="plus" onClick={() => setEditing('new')}>Add product</Button>}
      />
      <Card bodyClassName="">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search products…" />
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
                {data.items.map((p) => (
                  <div key={p.id} className={`rounded-2xl border p-5 ${p.isActive ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold">{p.name}</h3>
                        <p className="text-sm text-slate-500">{p.category}{p.variety ? ` · ${p.variety}` : ''}</p>
                      </div>
                      {p.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Inactive</Badge>}
                    </div>
                    {p.description && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{p.description}</p>}
                    <p className="mt-3 text-xs text-slate-500">{p.batchCount} batch(es) · added {formatDate(p.createdAt)}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {p.isActive && <Link to={`/app/batches/new?product=${p.id}`} className="btn-primary btn-sm">Register batch</Link>}
                      <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(p)}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => setToggling(p)}>{p.isActive ? 'Deactivate' : 'Activate'}</Button>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : (
            <EmptyState icon="tag" title={q ? 'No matching products' : 'No products yet'} description="Add the crops or goods you produce, for example “Boro Rice” or “Potato”." action={!q && <Button icon="plus" onClick={() => setEditing('new')}>Add your first product</Button>} />
          ))}
        </AsyncContent>
      </Card>
      <ProductModal open={Boolean(editing)} product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        onConfirm={toggle}
        loading={busy}
        title={toggling?.isActive ? 'Deactivate product?' : 'Activate product?'}
        message={toggling?.isActive
          ? 'Inactive products cannot be used for new batches. Existing batches and their history are not affected.'
          : 'The product will be available again for new batch registrations.'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        tone={toggling?.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}
