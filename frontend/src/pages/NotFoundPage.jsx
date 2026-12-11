import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 ring-1 ring-indigo-500/30">
        <Compass className="h-7 w-7 text-indigo-300" />
      </span>
      <h1 className="mt-4 text-2xl font-bold text-white">Page not found</h1>
      <p className="mt-1.5 max-w-sm text-sm text-slate-400">
        That route does not exist in your workspace. Return to the dashboard and continue from there.
      </p>
      <Link to="/app/dashboard" className="btn btn-primary mt-5">Back to dashboard</Link>
    </div>
  );
}
