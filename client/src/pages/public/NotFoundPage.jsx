import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui';

export default function NotFoundPage({ forbidden = false }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-16">
      <div className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon name={forbidden ? 'lock' : 'search'} className="h-8 w-8" />
        </span>
        <p className="mt-5 font-display text-5xl font-extrabold text-brand-700">{forbidden ? '403' : '404'}</p>
        <h1 className="mt-2 text-2xl font-extrabold">{forbidden ? 'Access denied' : 'Page not found'}</h1>
        <p className="mt-2 text-slate-500">
          {forbidden ? 'Your role does not have permission to open this page.' : 'The page you are looking for does not exist or has moved.'}
        </p>
        <Link to={forbidden ? '/app' : '/'} className="btn-primary mt-6">{forbidden ? 'Back to dashboard' : 'Go home'}</Link>
      </div>
    </div>
  );
}
