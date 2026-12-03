import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AsyncContent, Card, Icon, PageHeader, Photo,
} from '../../components/ui';
import BatchForm from '../../components/batch/BatchForm';
import { batchApi, productApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function NewBatchPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { data, loading, error, reload } = useAsync(() => productApi.list({ active: 'true', limit: 100 }), []);

  const submit = async (payload) => {
    const { data: batch, message } = await batchApi.create(payload);
    toast.success(message);
    navigate(`/app/batches/${batch.id}`);
  };

  return (
    <div>
      <PageHeader
        back={{ to: '/app/batches', label: 'Back to batches' }}
        title="Register a product batch"
        description="Record a harvest. A unique batch code, a public trace code and the first hash-linked custody event are created automatically."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Batch details">
          <AsyncContent loading={loading} error={error} onRetry={reload}>
            {data && (
              <BatchForm
                products={data.items}
                initial={{
                  productId: params.get('product') || '',
                  originFarm: user.organizationName || '',
                  originLocation: user.location || '',
                }}
                onSubmit={submit}
              />
            )}
          </AsyncContent>
        </Card>
        <div className="space-y-6">
        <Photo name="riceHarvest" sizes="30vw" className="hidden aspect-[16/10] rounded-2xl lg:block" />
        <Card title="What happens next?">
          <ol className="space-y-4 text-sm text-slate-600">
            {[
              ['sprout', 'The batch is saved with you as its first custodian.'],
              ['hash', 'A genesis custody event is hashed with SHA-256 and becomes the start of the chain.'],
              ['send', 'Send a transfer request to a distributor when the batch is ready to leave the farm.'],
              ['qr', 'Once it reaches a retailer, consumers can trace it with a QR code.'],
            ].map(([icon, text]) => (
              <li key={text} className="flex gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon name={icon} className="h-4 w-4" /></span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </Card>
        </div>
      </div>
    </div>
  );
}
