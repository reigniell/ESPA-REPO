import { AuthLayout } from '../components/layout/AuthLayout.tsx';
import { Link, navigate } from '../router.tsx';

/** The public front page. */
export function Landing() {
  return (
    <AuthLayout>
      <div className="mx-auto max-w-4xl text-center">
        <h1 className="mb-4 text-7xl font-black uppercase tracking-tighter text-white drop-shadow-lg">ESPA</h1>
        <div className="mx-auto mb-6 h-1 w-24 bg-gradient-to-r from-green-400 to-green-600" aria-hidden />
        <p className="text-2xl font-bold uppercase tracking-wide text-green-200">Expert System for Proposal Assessment</p>
        <p className="mt-2 text-xl font-medium text-gray-300">College of Computer Studies · LSPU Sta. Cruz</p>
        <div className="mx-auto mt-10 grid max-w-2xl gap-6 md:grid-cols-2">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="h-16 rounded-lg bg-gradient-to-r from-green-400 to-green-600 text-lg font-bold uppercase tracking-widest text-brand transition-all hover:scale-105 hover:shadow-2xl"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="h-16 rounded-lg border-2 border-white text-lg font-bold uppercase tracking-widest text-white transition-all hover:bg-white hover:text-brand"
          >
            Create account
          </button>
        </div>
        <Link to="/how-it-works" className="mt-8 inline-block text-sm font-bold text-green-200 underline underline-offset-4 hover:text-white">
          How does ESPA score a paper?
        </Link>
      </div>
    </AuthLayout>
  );
}
