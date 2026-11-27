import type { Role } from '../../backend/modules/auth/types.ts';
import { AppShell } from './components/layout/AppShell.tsx';
import { Spinner } from './components/ui/Spinner.tsx';
import { AuthProvider, useAuth } from './features/auth/AuthProvider.tsx';
import { HOME_PATH } from './features/auth/homePath.ts';
import { AdminData } from './pages/AdminData.tsx';
import { AdminOverview } from './pages/AdminOverview.tsx';
import { AdminUsers } from './pages/AdminUsers.tsx';
import { AllProposals } from './pages/AllProposals.tsx';
import { Brainstorm } from './pages/Brainstorm.tsx';
import { EvaluationResult } from './pages/EvaluationResult.tsx';
import { HowItWorks } from './pages/HowItWorks.tsx';
import { Profile } from './pages/Profile.tsx';
import { Landing } from './pages/Landing.tsx';
import { Login } from './pages/Login.tsx';
import { MyProposals } from './pages/MyProposals.tsx';
import { ProposalBuilder } from './pages/ProposalBuilder.tsx';
import { ProposalReview } from './pages/ProposalReview.tsx';
import { Register } from './pages/Register.tsx';
import { matchPath, navigate, Redirect, usePath } from './router.tsx';

/** The page for a path inside a role's area, or a redirect to that role's home. */
function rolePage(role: Role, path: string) {
  if (role === 'student') {
    if (path === '/student') return <MyProposals />;
    if (path === '/student/proposals/new') return <ProposalBuilder />;
    if (path === '/student/chat') return <Brainstorm />;
    const chat = matchPath('/student/chat/:id', path);
    if (chat) return <Brainstorm id={Number(chat.id)} />;
    const result = matchPath('/student/proposals/:id/evaluation', path);
    if (result) return <EvaluationResult key={result.id} id={Number(result.id)} />;
    const proposal = matchPath('/student/proposals/:id', path);
    // No key: going from "new" to the saved id must keep the page state (e.g. an evaluation error).
    if (proposal) return <ProposalBuilder id={Number(proposal.id)} />;
  }
  if (role === 'faculty') {
    if (path === '/faculty') return <AllProposals basePath="/faculty/proposals" />;
    const review = matchPath('/faculty/proposals/:id', path);
    if (review) return <ProposalReview key={review.id} id={Number(review.id)} backPath="/faculty" canReview />;
  }
  if (role === 'admin') {
    if (path === '/admin') return <AdminOverview />;
    if (path === '/admin/users') return <AdminUsers />;
    if (path === '/admin/data') return <AdminData />;
    if (path === '/admin/proposals') return <AllProposals basePath="/admin/proposals" backPath="/admin" />;
    const proposal = matchPath('/admin/proposals/:id', path);
    if (proposal) return <ProposalReview key={proposal.id} id={Number(proposal.id)} backPath="/admin/proposals" canReview={false} />;
  }
  return <Redirect to={HOME_PATH[role]} />;
}

const SECTION: Record<Role, string> = { student: 'Student Portal', faculty: 'Faculty Portal', admin: 'Admin Console' };

/** Where a notification about a proposal leads: the student's results (with the reviews), or the faculty review page. Admins get none. */
const NOTIFICATION_LINK: Partial<Record<Role, (id: number) => string>> = {
  student: (id) => `/student/proposals/${id}/evaluation`,
  faculty: (id) => `/faculty/proposals/${id}`,
};

/** Picks the page for the current URL and the logged-in user's role. */
function Routes() {
  const { user, logout } = useAuth();
  const path = usePath();

  if (user === undefined) {
    return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  }

  if (!user) {
    if (path === '/how-it-works') return <AppShell><HowItWorks /></AppShell>;
    if (path === '/login') return <Login />;
    if (path === '/register') return <Register />;
    if (path !== '/') return <Redirect to="/login" />;
    return <Landing />;
  }

  // Logged-in users only see their own role's pages, their profile and the public How it works page; anything else goes to their home.
  const home = HOME_PATH[user.role];
  if (path !== '/how-it-works' && path !== '/profile' && !path.startsWith(home)) return <Redirect to={home} />;

  return (
    <AppShell
      navbar={{
        section: SECTION[user.role],
        userName: user.name,
        userDetail: user.program ? `${user.role} | ${user.program}` : user.role,
        notificationLink: NOTIFICATION_LINK[user.role],
        onLogout: () => logout().then(() => navigate('/', { replace: true })),
      }}
    >
      {path === '/how-it-works' ? <HowItWorks /> : path === '/profile' ? <Profile /> : rolePage(user.role, path)}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}
