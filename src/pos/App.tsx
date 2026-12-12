/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import dynamic from 'next/dynamic';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/LoginScreen';
import { supabaseConfigured } from '../lib/supabase';
import { SetupNotice } from '../lib/SetupNotice';

const PosWorkspace = dynamic(() => import('./PosWorkspace').then((m) => m.PosWorkspace), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-[#fcf9f4] text-[#3d1018] text-sm">
      Memuat ruang kerja POS…
    </div>
  ),
});

const AppContent: React.FC = () => {
  const { isLoggedIn, authLoading, dataReady, toast } = useApp();

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#524344]">Memuat…</div>;
  }

  if (!isLoggedIn) {
    return <LoginScreen />;
  }

  if (!dataReady) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[#524344]">Memuat data outlet…</div>;
  }

  return (
    <>
      <PosWorkspace />

      {/* Global Toast Notification (Top Center) */}
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 text-white px-5 py-2.5 rounded-2xl shadow-2xl flex items-center justify-center border max-w-[90vw] animate-in fade-in slide-in-from-top-4 duration-200 text-center ${
            toast.type === 'warning' || toast.type === 'error'
              ? 'bg-[#ba1a1a] border-[#ffdadc]/30 shadow-[#ba1a1a]/25'
              : toast.type === 'success'
              ? 'bg-[#1b3b22] border-emerald-500/25 shadow-[#1b3b22]/25'
              : 'bg-[#3d1018] border-[#ffdadc]/20 shadow-[#3d1018]/25'
          }`}
        >
          <span className="text-xs font-bold tracking-wide">{toast.message}</span>
        </div>
      )}
    </>
  );
};

export default function App() {
  if (!supabaseConfigured) return <SetupNotice />;
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}