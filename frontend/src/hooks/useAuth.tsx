"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Authenticator } from "@/components/ui/Authenticator";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export interface Profile {
  role: string;
  name: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
  isAuthModalOpen: false,
  setAuthModalOpen: () => {},
  refreshProfile: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [gate, setGate] = useState<"checking" | "verify" | "error" | "ready">("checking");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);

  const fetchProfile = async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("role, name")
      .eq("id", currentUser.id)
      .single();

    setProfile(!error && data ? data as Profile : null);
    setLoading(false);
  };

  useEffect(() => {
    // Defer API work until Supabase releases its auth callback lock.
    let revision = 0;
    let activeId: string | null = null;
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && session.user.id === activeId &&
          (event === "TOKEN_REFRESHED" || event === "SIGNED_IN")) return;
      activeId = session?.user.id ?? null;
      const ticket = ++revision;
      clearTimeout(timer);
      setGate("checking");
      setProfile(null);
      setUser(null);
      setLoading(true);
      if (!session) {
        setLoading(false);
        setGate("ready");
        return;
      }
      timer = setTimeout(async () => {
        try {
          const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (ticket !== revision) return;
          if (error) throw error;
          if (data.nextLevel === "aal2" && data.currentLevel !== "aal2") {
            setGate("verify");
            return;
          }
          const result = await supabase.from("profiles").select("role, name")
            .eq("id", session.user.id).maybeSingle();
          if (ticket !== revision) return;
          setUser(session.user);
          setProfile(result.data as Profile | null);
          setLoading(false);
          setGate("ready");
        } catch {
          if (ticket === revision) setGate("error");
        }
      }, 0);
    });
    return () => {
      revision++;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user);
  };

  if (gate === "checking") return <p role="status">Checking your session…</p>;
  if (gate !== "ready") return (
    <main className="max-w-md mx-auto mt-16 bg-white text-slate-900 rounded-xl p-6">
      {gate === "verify" ? <Authenticator /> : <p role="alert">Session check failed. Reload to retry.</p>}
      <button className="mt-4 underline" onClick={signOut}>Sign out</button>
    </main>
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signOut,
        isAuthModalOpen,
        setAuthModalOpen,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
