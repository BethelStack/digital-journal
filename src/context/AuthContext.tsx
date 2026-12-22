import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchMySharedPages, fetchProfile } from '../lib/api';
import type { ActiveSpace, Profile, SharedPage } from '../types/models';

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  sharedPages: SharedPage[];
  activeSpace: ActiveSpace;
  setActiveSpace: (space: ActiveSpace) => void;
  refreshProfile: () => Promise<void>;
  refreshSharedPages: () => Promise<SharedPage[]>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sharedPages, setSharedPages] = useState<SharedPage[]>([]);
  const [activeSpace, setActiveSpace] = useState<ActiveSpace>({
    type: 'private',
    sharedPage: null,
  });

  const refreshProfile = useCallback(async () => {
    const uid = session?.user?.id;
    if (!uid || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }
    try {
      const data = await fetchProfile(uid);
      setProfile(data);
    } catch {
      // Profile might not exist yet if trigger is still settling
    }
  }, [session?.user?.id]);

  const refreshSharedPages = useCallback(async (): Promise<SharedPage[]> => {
    if (!session?.user?.id || !isSupabaseConfigured) {
      setSharedPages([]);
      return [];
    }
    try {
      const pages = await fetchMySharedPages();
      setSharedPages(pages);
      setActiveSpace((current) => {
        if (current.type === 'shared' && current.sharedPage) {
          const updated = pages.find((p) => p.id === current.sharedPage?.id);
          if (!updated) return { type: 'private', sharedPage: null };
          return { type: 'shared', sharedPage: updated };
        }
        return current;
      });
      return pages;
    } catch {
      return [];
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (!nextSession) {
        setProfile(null);
        setSharedPages([]);
        setActiveSpace({ type: 'private', sharedPage: null });
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid || !isSupabaseConfigured) return;

    let active = true;
    fetchProfile(uid)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {});

    fetchMySharedPages()
      .then((pages) => {
        if (!active) return;
        setSharedPages(pages);
        setActiveSpace((current) => {
          if (current.type === 'shared' && current.sharedPage) {
            const updated = pages.find((p) => p.id === current.sharedPage?.id);
            if (!updated) return { type: 'private', sharedPage: null };
            return { type: 'shared', sharedPage: updated };
          }
          return current;
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [session?.user?.id]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        sharedPages,
        activeSpace,
        setActiveSpace,
        refreshProfile,
        refreshSharedPages,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
