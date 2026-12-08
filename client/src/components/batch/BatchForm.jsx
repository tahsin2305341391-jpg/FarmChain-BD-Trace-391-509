
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert, Button, Input, Select, Textarea,
} from '../ui';
import { UNITS, todayIso } from '../../utils/format';

const EMPTY = {
  productId: '',
  quantity: '',
  unit: 'KG',
  harvestDate: '',
  originFarm: '',
  originLocation: '',
  notes: '',
};

function clientValidate(values, isEdit) {
  const errors = {};

  if (!isEdit && !values.productId) {
    errors.productId = 'Select a product.';
  }

  const qty = Number(values.quantity);

  if (!values.quantity || !Number.isFinite(qty) || qty <= 0) {
    errors.quantity = 'Enter a positive quantity.';
  } else if (!/^\d+(\.\d{1,2})?$/.test(String(values.quantity))) {
    errors.quantity = 'At most 2 decimal places.';
  }

  if (!values.harvestDate) {
    errors.harvestDate = 'Harvest date is required.';
  } else if (values.harvestDate > todayIso()) {
    errors.harvestDate = 'Harvest date cannot be in the future.';
  }

  if (!values.originFarm || values.originFarm.trim().length < 2) {
    errors.originFarm = 'Enter the farm name.';
  }

  if (!values.originLocation || values.originLocation.trim().length < 2) {
    errors.originLocation = 'Enter the origin location.';
  }

  return errors;
}

/**
 * Batch registration / correction form.
 * In edit mode the product cannot be changed.
 */
export default function BatchForm({
  products = [],
  initial,
  onSubmit,
  submitLabel = 'Register batch',
  isEdit = false,
  onCancel,
}) {
  const [values, setValues] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const submittingRef = useRef(false);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();

    // Prevent duplicate submissions.
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSaving(true);
    setFormError(null);

    const found = clientValidate(values, isEdit);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      submittingRef.current = false;
      setSaving(false);
      return;
    }

    try {
      const payload = {
        quantity: Number(values.quantity),
        unit: values.unit,
        harvestDate: values.harvestDate,
        originFarm: values.originFarm.trim(),
        originLocation: values.originLocation.trim(),
        notes: values.notes?.trim() || null,
      };

      if (!isEdit) {
        payload.productId = values.productId;
      }

      await onSubmit(payload);
    } catch (err) {
      setFormError(err.message || 'Something went wrong. Please try again.');

      if (err.errors) {
        setErrors(err.errors);
      }
    } finally {
      // Always release the submission lock.
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const activeProducts = products.filter((p) => p.isActive);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {formError && <Alert tone="error">{formError}</Alert>}

      {!isEdit && (
        activeProducts.length === 0 ? (
          <Alert tone="info" title="Add a product first">
            Batches are registered against products in your catalogue.{' '}
            <Link to="/app/products" className="font-semibold underline">
              Create a product
            </Link>{' '}
            (e.g. “Boro Rice”) and come back.
          </Alert>
        ) : (
          <Select
            label="Product"
            required
            value={values.productId}
            onChange={set('productId')}
            error={errors.productId}
            placeholder="Select a product from your catalogue"
            options={activeProducts.map((p) => ({
              value: p.id,
              label: `${p.name}${p.variety ? ` (${p.variety})` : ''} · ${p.category}`,
            }))}
          />
        )
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Quantity"
            required
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={values.quantity}
            onChange={set('quantity')}
            error={errors.quantity}
            placeholder="e.g. 1200"
          />
        </div>

        <Select
          label="Unit"
          required
          value={values.unit}
          onChange={set('unit')}
          error={errors.unit}
          options={UNITS}
        />
      </div>

      <Input
        label="Harvest date"
        required
        type="date"
        max={todayIso()}
        value={values.harvestDate}
        onChange={set('harvestDate')}
        error={errors.harvestDate}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label="Farm name"
          required
          value={values.originFarm}
          onChange={set('originFarm')}
          error={errors.originFarm}
          placeholder="e.g. Karim Agro Farm - Plot 4"
          maxLength={150}
        />

        <Input
          label="Origin location"
          required
          value={values.originLocation}
          onChange={set('originLocation')}
          error={errors.originLocation}
          placeholder="Upazila, District"
          maxLength={200}
        />
      </div>

      <Textarea
        label="Notes"
        value={values.notes || ''}
        onChange={set('notes')}
        error={errors.notes}
        placeholder="Farming method, grading, storage conditions…"
        maxLength={1000}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
        )}

        <Button
          type="submit"
          loading={saving}
          icon="check"
          disabled={saving || (!isEdit && activeProducts.length === 0)}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
