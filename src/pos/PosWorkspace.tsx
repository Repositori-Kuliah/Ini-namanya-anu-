import React from 'react';
import dynamic from 'next/dynamic';
import { useApp } from './context/AppContext';
import {
  MobileHeader,
  MobileBottomNav,
  DesktopSidebar,
  DesktopHeader
} from './components/Navigation';

const viewLoading = () => null;

const MejaPelangganView = dynamic(() => import('./components/MejaPelangganView').then((m) => m.MejaPelangganView), { ssr: false, loading: viewLoading });
const PesananBaruView = dynamic(() => import('./components/PesananBaruView').then((m) => m.PesananBaruView), { ssr: false, loading: viewLoading });
const CheckoutView = dynamic(() => import('./components/CheckoutView').then((m) => m.CheckoutView), { ssr: false, loading: viewLoading });
const DashboardView = dynamic(() => import('./components/DashboardView').then((m) => m.DashboardView), { ssr: false, loading: viewLoading });
const KelolaMenuView = dynamic(() => import('./components/KelolaMenuView').then((m) => m.KelolaMenuView), { ssr: false, loading: viewLoading });
const KelolaMejaView = dynamic(() => import('./components/KelolaMejaView').then((m) => m.KelolaMejaView), { ssr: false, loading: viewLoading });
const KitchenDisplayView = dynamic(() => import('./components/KitchenDisplayView').then((m) => m.KitchenDisplayView), { ssr: false, loading: viewLoading });
const LaporanView = dynamic(() => import('./components/LaporanView').then((m) => m.LaporanView), { ssr: false, loading: viewLoading });
const WhatsAppReceiptsView = dynamic(() => import('./components/WhatsAppReceiptsView').then((m) => m.WhatsAppReceiptsView), { ssr: false, loading: viewLoading });
const AuditVoidView = dynamic(() => import('./components/AuditVoidView').then((m) => m.AuditVoidView), { ssr: false, loading: viewLoading });
const StaffManagementView = dynamic(() => import('./components/StaffManagementView').then((m) => m.StaffManagementView), { ssr: false, loading: viewLoading });
const PengaturanView = dynamic(() => import('./components/PengaturanView').then((m) => m.PengaturanView), { ssr: false, loading: viewLoading });
const ThermalReceiptModal = dynamic(() => import('./components/ThermalReceiptModal').then((m) => m.ThermalReceiptModal), { ssr: false, loading: viewLoading });

const ALLOWED_VIEWS: Record<string, string[]> = {
  owner: ['dashboard', 'kelola-menu', 'kelola-meja', 'akun-staf-dan-role', 'laporan', 'whatsapp-struk', 'audit-void', 'pengaturan'],
  admin: ['dashboard', 'meja-dan-pelanggan', 'pesanan-baru', 'checkout', 'pembayaran', 'pantau-pesanan', 'kelola-menu', 'kelola-meja', 'akun-staf-dan-role', 'laporan', 'audit-void', 'pengaturan'],
  kasir: ['meja-dan-pelanggan', 'pesanan-baru', 'checkout', 'pembayaran'],
  cashier: ['meja-dan-pelanggan', 'pesanan-baru', 'checkout', 'pembayaran'],
  kitchen: ['pantau-pesanan'],
};

export const PosWorkspace: React.FC = () => {
  const { activeView, currentRole, desktopSidebarOpen, receiptModalData } = useApp();

  const safeView = (ALLOWED_VIEWS[currentRole] || []).includes(activeView)
    ? activeView
    : (ALLOWED_VIEWS[currentRole]?.[0] ?? 'meja-dan-pelanggan');

  const renderCurrentView = () => {
    switch (safeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'meja-dan-pelanggan':
        return <MejaPelangganView />;
      case 'pesanan-baru':
        return <PesananBaruView />;
      case 'checkout':
      case 'pembayaran':
        return <CheckoutView />;
      case 'pantau-pesanan':
        return <KitchenDisplayView />;
      case 'kelola-menu':
        return <KelolaMenuView />;
      case 'kelola-meja':
        return <KelolaMejaView />;
      case 'akun-staf-dan-role':
        return <StaffManagementView />;
      case 'laporan':
        return <LaporanView />;
      case 'whatsapp-struk':
        return <WhatsAppReceiptsView />;
      case 'audit-void':
        return <AuditVoidView />;
      case 'pengaturan':
        return <PengaturanView />;
      default:
        return <MejaPelangganView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#fcf9f4] text-[#1c1c19] flex flex-col font-sans selection:bg-[#3d1018] selection:text-white">
      <div className="block md:hidden">
        <MobileHeader />
      </div>

      <div className="hidden md:block">
        <DesktopSidebar />
        <DesktopHeader />
      </div>

      <main
        className={`flex-1 bg-[#fcf9f4] transition-all duration-300 pt-16 sm:pt-20 pb-20 md:pb-6 ${
          desktopSidebarOpen ? 'md:pl-64' : 'md:pl-0'
        }`}
      >
        {renderCurrentView()}
      </main>

      <div className="block md:hidden">
        <MobileBottomNav />
      </div>

      {receiptModalData ? <ThermalReceiptModal /> : null}
    </div>
  );
};