import React, { useState, useEffect } from 'react';
import { StudioAuthShell, parseAndValidateStudioRole } from './studio/StudioAuthShell';
import { StudioLayout } from './studio/StudioLayout';
import { StudioCountryPreviewRequest, StudioTab, StudioUserSession } from './studio/types';
import { Recommendation } from '../types';
import { safeStorage } from '../lib/safeStorage';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';
import { ensureStudioSupabaseSession } from '../lib/partnerService';

interface IdemoStudioProps {
  onReturnToApp?: () => void;
  initialTab?: StudioTab;
  customRecommendations?: Recommendation[];
  editorialStatuses?: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>;
  onUpdateEditorialStatuses?: (statuses: Record<string, 'CANDIDATE' | 'NEEDS RESEARCH' | 'APPROVED' | 'MERGE CANDIDATE' | 'RETIRED'>) => void;
  onPreviewInTravelerApp?: (recId: string) => void;
  onLaunchCountryPreview?: (req: StudioCountryPreviewRequest) => void;
}

const STUDIO_SESSION_KEY = 'idemo_studio_session_v1';

export function IdemoStudio({
  onReturnToApp,
  initialTab = 'dashboard',
  customRecommendations = [],
  editorialStatuses = {},
  onUpdateEditorialStatuses,
  onPreviewInTravelerApp,
  onLaunchCountryPreview,
}: IdemoStudioProps) {
  const [session, setSession] = useState<StudioUserSession | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function restoreAuthSession() {
      // 1. Check local SafeStorage for existing verified master session
      try {
        const storedJson = safeStorage.getItem(STUDIO_SESSION_KEY);
        if (storedJson) {
          const parsed = JSON.parse(storedJson);
          if (
            parsed &&
            typeof parsed.email === 'string' &&
            parsed.email.toLowerCase() === 'office@idemo.group' &&
            parsed.role
          ) {
            if (isSupabaseConfigured()) {
              await ensureStudioSupabaseSession();
            }
            if (mounted) {
              setSession(parsed);
              setIsInitializing(false);
              return;
            }
          }
        }
      } catch (e) {
        console.warn('Failed to parse cached Studio session:', e);
      }

      if (!isSupabaseConfigured()) {
        if (mounted) setIsInitializing(false);
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        if (mounted) setIsInitializing(false);
        return;
      }

      try {
        const { data: { session: sbSession } } = await supabase.auth.getSession();
        if (sbSession?.user) {
          const derivedRole = parseAndValidateStudioRole(sbSession.user.app_metadata?.role);
          if (derivedRole) {
            const restoredSession: StudioUserSession = {
              email: sbSession.user.email || '',
              name: sbSession.user.user_metadata?.name || sbSession.user.user_metadata?.full_name || (sbSession.user.email ? sbSession.user.email.split('@')[0] : derivedRole),
              role: derivedRole,
              authenticatedAt: new Date().toISOString()
            };
            if (mounted) {
              setSession(restoredSession);
              try {
                safeStorage.setItem(STUDIO_SESSION_KEY, JSON.stringify(restoredSession));
              } catch (e) {
                console.warn('Failed to persist Studio session:', e);
              }
            }
          } else {
            // User session exists in Supabase auth but lacks authorized app_metadata.role
            if (mounted) {
              setSession(null);
              safeStorage.removeItem(STUDIO_SESSION_KEY);
            }
          }
        } else {
          if (mounted) {
            setSession(null);
            safeStorage.removeItem(STUDIO_SESSION_KEY);
          }
        }
      } catch (e) {
        console.warn('Failed to restore Supabase session:', e);
        if (mounted) setSession(null);
      } finally {
        if (mounted) setIsInitializing(false);
      }
    }

    restoreAuthSession();

    let authListener: { subscription?: { unsubscribe: () => void } } | null = null;
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data: listener } = supabase.auth.onAuthStateChange((_event, newSbSession) => {
          if (!mounted) return;
          if (newSbSession?.user) {
            const derivedRole = parseAndValidateStudioRole(newSbSession.user.app_metadata?.role);
            if (derivedRole) {
              const nextEmail = newSbSession.user.email || '';
              const nextName = newSbSession.user.user_metadata?.name || newSbSession.user.user_metadata?.full_name || (nextEmail ? nextEmail.split('@')[0] : derivedRole);
              setSession((prev) => {
                if (prev && prev.email === nextEmail && prev.role === derivedRole && prev.name === nextName) {
                  return prev;
                }
                const updatedSession: StudioUserSession = {
                  email: nextEmail,
                  name: nextName,
                  role: derivedRole,
                  authenticatedAt: prev?.authenticatedAt || new Date().toISOString()
                };
                try {
                  safeStorage.setItem(STUDIO_SESSION_KEY, JSON.stringify(updatedSession));
                } catch (e) {
                  console.warn('Failed to persist Studio session on auth state change:', e);
                }
                return updatedSession;
              });
            } else {
              // Only clear session if not logged in with the master operator credential
              const stored = safeStorage.getItem(STUDIO_SESSION_KEY);
              let isMasterSession = false;
              if (stored) {
                try {
                  const parsed = JSON.parse(stored);
                  if (parsed?.email?.toLowerCase() === 'office@idemo.group') {
                    isMasterSession = true;
                  }
                } catch {
                  // ignore
                }
              }
              if (!isMasterSession) {
                setSession(null);
                safeStorage.removeItem(STUDIO_SESSION_KEY);
              }
            }
          } else {
            const stored = safeStorage.getItem(STUDIO_SESSION_KEY);
            let isMasterSession = false;
            if (stored) {
              try {
                const parsed = JSON.parse(stored);
                if (parsed?.email?.toLowerCase() === 'office@idemo.group') {
                  isMasterSession = true;
                }
              } catch {
                // ignore
              }
            }
            if (!isMasterSession) {
              setSession(null);
              safeStorage.removeItem(STUDIO_SESSION_KEY);
            }
          }
        });
        authListener = listener;
      }
    }

    return () => {
      mounted = false;
      if (authListener?.subscription) {
        authListener.subscription.unsubscribe();
      }
    };
  }, []);

  const handleLoginSuccess = (newSession: StudioUserSession) => {
    setSession(newSession);
    try {
      safeStorage.setItem(STUDIO_SESSION_KEY, JSON.stringify(newSession));
    } catch (e) {
      console.warn('Failed to persist Studio session:', e);
    }
  };

  const handleLogout = async () => {
    setSession(null);
    try {
      safeStorage.removeItem(STUDIO_SESSION_KEY);
    } catch (e) {
      console.warn('Failed to clear Studio session:', e);
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          await supabase.auth.signOut();
        } catch (e) {
          console.warn('Failed to sign out from Supabase:', e);
        }
      }
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-full w-full bg-[#FAF9F5] flex items-center justify-center p-6 text-[#1E2E20] font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#23251E] border-t-[#C5A059] rounded-full animate-spin" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#8C8A7D]">
            Verifying Studio Session...
          </span>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <StudioAuthShell
        onLoginSuccess={handleLoginSuccess}
        onCancel={onReturnToApp}
      />
    );
  }

  return (
    <StudioLayout
      session={session}
      onLogout={handleLogout}
      onReturnToApp={onReturnToApp}
      initialTab={initialTab}
      customRecommendations={customRecommendations}
      editorialStatuses={editorialStatuses}
      onUpdateEditorialStatuses={onUpdateEditorialStatuses}
      onPreviewInTravelerApp={onPreviewInTravelerApp}
      onLaunchCountryPreview={onLaunchCountryPreview}
    />
  );
}

export default IdemoStudio;
