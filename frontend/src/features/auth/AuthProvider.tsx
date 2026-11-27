import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '../../../../backend/modules/auth/types.ts';
import * as authApi from '../../api/auth.ts';

type AuthState = {
  /** undefined while the first check is running; null when logged out. */
  user: User | null | undefined;
  login: typeof authApi.login;
  register: typeof authApi.register;
  logout: () => Promise<void>;
  rename: typeof authApi.rename;
};

const AuthContext = createContext<AuthState | null>(null);

/** Loads who is logged in (from the session cookie) and shares it with the whole app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    authApi.fetchCurrentUser().then(setUser);
    // Tabs share one session cookie, so logging in (or out) in another tab changes who this tab acts as. Check again
    // whenever the tab comes back into view or its window gets focus; a different user is sent to their own home page
    // instead of every request failing with "You do not have access to this".
    const recheck = () => {
      if (document.visibilityState !== 'visible') return;
      // The name is compared too, so a rename in another tab reaches this tab's top bar.
      authApi.fetchCurrentUser().then((now) => setUser((before) => (before?.id === now?.id && before?.name === now?.name ? before : now)));
    };
    document.addEventListener('visibilitychange', recheck);
    addEventListener('focus', recheck);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      removeEventListener('focus', recheck);
    };
  }, []);

  const state: AuthState = {
    user,
    login: async (email, password) => {
      const loggedIn = await authApi.login(email, password);
      setUser(loggedIn);
      return loggedIn;
    },
    register: async (input) => {
      const registered = await authApi.register(input);
      setUser(registered);
      return registered;
    },
    rename: async (name) => {
      const renamed = await authApi.rename(name);
      setUser(renamed);
      return renamed;
    },
    logout: async () => {
      await authApi.logout();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

/** The current user and the login/register/logout/rename actions. */
export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth must be used inside <AuthProvider>');
  return state;
}
