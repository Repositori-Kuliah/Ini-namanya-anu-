/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { LoginScreen } from './components/LoginScreen';
import { supabaseConfigured } from '../lib/supabaseEnv';
import { SetupNotice } from '../lib/SetupNotice';

const AuthenticatedApp = dynamic(() => import('./AuthenticatedApp').then((m) => m.AuthenticatedApp), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-[#fcf9f4] text-[#3d1018] text-sm">
      Memuat ruang kerja POS…
    </div>
  ),
});

const hasStoredSession = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.includes('-auth-token')) return true;
    }
  } catch {
    // localStorage may be disabled
  }
  return false;
};

export default function App() {
  const [showWorkspace, setShowWorkspace] = useState<boolean>(hasStoredSession);

  if (!supabaseConfigured) return <SetupNotice />;

  if (showWorkspace) return <AuthenticatedApp />;

  return <LoginScreen onLoggedIn={() => setShowWorkspace(true)} />;
}