import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Profile, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string, role: UserRole, departmentId: string | null) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const validRoles: UserRole[] = ['employee', 'analyst', 'manager', 'admin'];

function normalizeRole(value: unknown, fallback: UserRole): UserRole {
  return typeof value === 'string' && validRoles.includes(value as UserRole)
    ? (value as UserRole)
    : fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (error) {
      console.error('Profile load error:', error);
      return null;
    }

    const profileData = data as Profile | null;
    setProfile(profileData);
    return profileData;
  }, []);

  const syncProfileFromAuth = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setProfile(null);
      return;
    }

    const existingProfile = await loadProfile(authUser.id);
    const metadata = (authUser.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      typeof metadata.full_name === 'string' && metadata.full_name.trim()
        ? metadata.full_name.trim()
        : existingProfile?.full_name ?? authUser.email ?? '';
    const role = normalizeRole(metadata.role, existingProfile?.role ?? 'employee');
    const departmentId =
      typeof metadata.department_id === 'string' && metadata.department_id.trim()
        ? metadata.department_id
        : existingProfile?.department_id ?? null;

    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: authUser.id,
          email: authUser.email ?? existingProfile?.email ?? '',
          full_name: fullName || existingProfile?.full_name || authUser.email || '',
          role,
          department_id: departmentId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('Profile sync error:', error);
      if (!existingProfile) {
        setProfile(null);
      }
      return;
    }

    setProfile((data as Profile | null) ?? existingProfile);
  }, [loadProfile]);

  useEffect(() => {
    const initializeAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        await syncProfileFromAuth(session.user);
      } else {
        setProfile(null);
      }

      setLoading(false);
    };

    void initializeAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setLoading(false);
        return;
      }

      if (session?.user) {
        void syncProfileFromAuth(session.user).finally(() => setLoading(false));
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [syncProfileFromAuth]);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data.user) {
      setSession(data.session);
      setUser(data.user);
      await syncProfileFromAuth(data.user);
      setLoading(false);
    }
    return { error: error?.message ?? null };
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    departmentId: string | null
  ) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role,
          department_id: departmentId ?? '',
        },
      },
    });
    if (error) {
      const friendlyMessage = error.message.includes('Database error saving new user')
        ? 'Signup is being blocked by the database profile setup. Please apply the Supabase profile migration and try again.'
        : error.message;
      return { error: friendlyMessage };
    }

    let targetUserId = data.user?.id ?? data.session?.user?.id ?? null;

    if (!targetUserId) {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (!userError) {
        targetUserId = userData.user?.id ?? null;
      }
    }

    if (!targetUserId) {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (!signInError) {
        const { data: userData } = await supabase.auth.getUser();
        targetUserId = userData.user?.id ?? signInData.user?.id ?? null;
        if (signInData.user) {
          setSession(signInData.session);
          setUser(signInData.user);
        }
      }
    }

    if (targetUserId) {
      const { data: userData } = await supabase.auth.getUser();
      const authUser = userData.user ?? data.user ?? null;
      if (authUser) {
        await syncProfileFromAuth(authUser);
      }
    }

    // if (targetUserId) {
    //   const { error: profileError } = await supabase
    //     .from('profiles')
    //     .upsert(
    //       {
    //         id: targetUserId,
    //         email,
    //         full_name: fullName,
    //         role,
    //         department_id: departmentId,
    //         updated_at: new Date().toISOString(),
    //       },
    //       { onConflict: 'id' }
    //     );

    //   if (profileError) {
    //     console.error('Profile upsert error:', profileError);
    //     const friendlyMessage = profileError.message.includes('row-level security')
    //       ? 'Profile creation is blocked by Supabase Row Level Security. Apply the profile migration and try again.'
    //       : profileError.message;
    //     return { error: friendlyMessage };
    //   }
    // }

    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setUser(null);
    setSession(null);
  };

  const refreshProfile = async () => {
    if (user) await syncProfileFromAuth(user);
  };

  return (
    <AuthContext.Provider
      value={{ user, session, profile, loading, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
