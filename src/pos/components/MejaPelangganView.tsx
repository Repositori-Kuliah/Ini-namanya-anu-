import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { TableItem, TableStatus, OrderItemSummary } from '../types';
import { useLockBodyScroll } from '../../lib/useLockBodyScroll';
import { useScrollDirection } from '../../lib/useScrollDirection';

interface StatusMeta {
  label: string;
  badgeClass: string;
  selectedBadgeClass: string;
}

const TABLE_STATUS_META: Record<TableStatus, StatusMeta> = {
  kosong: {
    label: 'Tersedia',
    badgeClass: 'bg-[#ebe4d9] text-[#5c5145]',
    selectedBadgeClass: 'bg-white/15 text-[#fcf9f4]',
  },
  checkout: {
    label: 'Minta bayar',
    badgeClass: 'bg-[#fff2e2] text-[#994703] ring-1 ring-inset ring-[#e3b587]',
    selectedBadgeClass: 'bg-[#fc934f]/25 text-[#ffdbc9] ring-1 ring-inset ring-[#fc934f]/40',
  },
  siap_diantar: {
    label: 'Siap antar',
    badgeClass: 'bg-[#edf6ef] text-[#1f5132] ring-1 ring-inset ring-[#b9dcc4]',
    selectedBadgeClass: 'bg-[#b9dcc4]/20 text-[#d8f3df] ring-1 ring-inset ring-[#b9dcc4]/35',
  },
  diproses: {
    label: 'Dimasak',
    badgeClass: 'bg-[#faf2e8] text-[#7a4419] ring-1 ring-inset ring-[#e6cfb3]',
    selectedBadgeClass: 'bg-white/15 text-[#fcf9f4]',
  },
  terkirim: {
    label: 'Antre dapur',
    badgeClass: 'bg-[#faf2e8] text-[#7a4419] ring-1 ring-inset ring-[#e6cfb3]',
    selectedBadgeClass: 'bg-white/15 text-[#fcf9f4]',
  },
  draf: {
    label: 'Draf',
    badgeClass: 'bg-[#f0ede9] text-[#524344]',
    selectedBadgeClass: 'bg-white/15 text-[#fcf9f4]',
  },
  terisi: {
    label: 'Terisi',
    badgeClass: 'bg-[#f6ecee] text-[#3d1018] ring-1 ring-inset ring-[#dfc7cb]',
    selectedBadgeClass: 'bg-white/15 text-[#fcf9f4]',
  },
};

function getTableStatusMeta(status: TableStatus): StatusMeta {
  return TABLE_STATUS_META[status] ?? TABLE_STATUS_META.terisi;
}

function getDisplayGuestName(name?: string): string | null {
  const trimmed = (name || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'tamu' || lower === 'pelanggan') return null;
  return trimmed;
}

const MejaPelangganViewInner: React.FC = () => {
  const isHeaderVisible = useScrollDirection();
  const {
    tables,
    selectedTableId,
    setSelectedTableId,
    setActiveView,
    setOrderType,
    setOrderTableNumber,
    setOrderCustomerName,
    setSelectedBillId,
    openReceiptModal,
    clearTableSession,
    voidOrderItem,
    voidTableOrder,
    bills,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'terisi' | 'tersedia'>('all');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<OrderItemSummary | null>(null);
  const [deleteQty, setDeleteQty] = useState<number>(1);
  const [isCancelTableModalOpen, setIsCancelTableModalOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  // Gesture swipe-down untuk menutup bottom sheet detail meja di mobile
  const [sheetTranslateY, setSheetTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = React.useRef(0);
  const currentTranslateRef = React.useRef(0);

  const closeMobileDrawer = () => {
    setMobileDrawerOpen(false);
    setSheetTranslateY(0);
    currentTranslateRef.current = 0;
  };

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleSheetTouchMove = (e: React.TouchEvent) => {
    const deltaY = e.touches[0].clientY - touchStartYRef.current;
    if (deltaY > 0) {
      currentTranslateRef.current = deltaY;
      setSheetTranslateY(deltaY);
    } else {
      const resistance = deltaY * 0.15;
      currentTranslateRef.current = resistance;
      setSheetTranslateY(resistance);
    }
  };

  const handleSheetTouchEnd = () => {
    setIsDragging(false);
    if (currentTranslateRef.current > 70) {
      closeMobileDrawer();
    } else {
      setSheetTranslateY(0);
      currentTranslateRef.current = 0;
    }
  };

  const isDesktopViewport = () =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 64rem)').matches;

  // Kunci scroll halaman belakang saat modal detail meja / konfirmasi terbuka
  useLockBodyScroll((mobileDrawerOpen && !isDesktop) || Boolean(itemToDelete) || isCancelTableModalOpen);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 64rem)');
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (e.matches) setMobileDrawerOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Tutup modal teratas dengan tombol Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (itemToDelete) {
        setItemToDelete(null);
      } else if (isCancelTableModalOpen) {
        setIsCancelTableModalOpen(false);
      } else if (mobileDrawerOpen) {
        closeMobileDrawer();
      }
    };
    if (itemToDelete || isCancelTableModalOpen || mobileDrawerOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [itemToDelete, isCancelTableModalOpen, mobileDrawerOpen]);

  // Kecualikan Meja 00 (Takeaway) dari grid meja makan fisik di restoran
  const dineInTables = useMemo(
    () => tables.filter((t) => t.number !== '00' && t.number !== '0'),
    [tables]
  );

  const filteredTables = dineInTables.filter((table) => {
    const statusLabel = getTableStatusMeta(table.status).label.toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      table.number.toLowerCase().includes(q) ||
      (table.name && table.name.toLowerCase().includes(q)) ||
      statusLabel.includes(q);

    if (!matchesSearch) return false;

    if (filterStatus === 'all') return true;
    if (filterStatus === 'tersedia') return table.status === 'kosong';
    if (filterStatus === 'terisi') return table.status !== 'kosong';
    return true;
  });

  const selectedTable =
    dineInTables.find((t) => t.number === selectedTableId) ||
    dineInTables.find((t) => t.status !== 'kosong') ||
    dineInTables[0] ||
    tables[0];

  const handleSelectTable = (table: TableItem) => {
    setSelectedTableId(table.number);
    if (!isDesktopViewport()) {
      if (table.status === 'kosong') {
        handleBukaPesanan(table.number);
        return;
      }
      setSheetTranslateY(0);
      currentTranslateRef.current = 0;
      setMobileDrawerOpen(true);
    }
  };

  const handleBukaPesanan = (tableNumber: string) => {
    setOrderType('dine_in');
    setOrderTableNumber(tableNumber);
    setOrderCustomerName('');
    closeMobileDrawer();
    setActiveView('pesanan-baru');
  };

  const handleBukaCheckout = (tableNumber: string) => {
    const matchedBill = bills.find((b) => b.tableNumber === tableNumber);
    if (matchedBill) {
      setSelectedBillId(matchedBill.id);
    }
    closeMobileDrawer();
    setActiveView('checkout');
  };

  const handleViewReceipt = () => {
    if (!selectedTable) return;
    const matchedBill =
      bills.find((b) => b.tableNumber === selectedTable.number) ||
      (selectedTable.billId ? bills.find((b) => b.id === selectedTable.billId) : undefined);
    if (matchedBill) {
      openReceiptModal(matchedBill);
    }
  };

  const occupiedCount = dineInTables.filter((t) => t.status !== 'kosong').length;
  const emptyCount = dineInTables.filter((t) => t.status === 'kosong').length;
  const urgentTables = useMemo(
    () => [
      ...dineInTables.filter((t) => t.status === 'checkout'),
      ...dineInTables.filter((t) => t.status === 'siap_diantar'),
    ],
    [dineInTables]
  );
  const occupancyPct = dineInTables.length
    ? Math.round((occupiedCount / dineInTables.length) * 100)
    : 0;

  const renderTableSlipContent = (inMobileSheet: boolean) => {
    const statusMeta = getTableStatusMeta(selectedTable.status);
    const guestName = getDisplayGuestName(selectedTable.name);
    const items = selectedTable.items || [];
    const totalPortions = items.reduce((sum, it) => sum + it.quantity, 0);
    const hasUnpaidItems = items.length > 0 || (selectedTable.totalRaw ?? 0) > 0;

    return (
      <>
        {/* Slip Header */}
        <div
          onTouchStart={inMobileSheet ? handleSheetTouchStart : undefined}
          onTouchMove={inMobileSheet ? handleSheetTouchMove : undefined}
          onTouchEnd={inMobileSheet ? handleSheetTouchEnd : undefined}
          className={`px-5 pb-3.5 border-b border-[#efeae2] shrink-0 bg-white ${
            inMobileSheet
              ? 'pt-2.5 touch-none cursor-grab active:cursor-grabbing select-none'
              : 'pt-4'
          }`}
        >
          {inMobileSheet && (
            <div className="w-10 h-1 rounded-full bg-[#d7cdc0] mx-auto mb-2.5" aria-hidden="true" />
          )}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-serif text-2xl font-bold text-[#1c1c19] leading-none tabular-nums">
                  Meja {selectedTable.number}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold leading-tight ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              {(guestName || selectedTable.infoSubtitle) && (
                <div className="flex items-center gap-3 mt-1.5 text-xs text-[#6b5a5b] flex-wrap">
                  {guestName && <span className="font-medium text-[#1c1c19]">{guestName}</span>}
                  {selectedTable.infoSubtitle && (
                    <span className="tabular-nums">{selectedTable.infoSubtitle}</span>
                  )}
                </div>
              )}
            </div>

            {inMobileSheet && (
              <button
                type="button"
                onClick={closeMobileDrawer}
                aria-label="Tutup detail meja"
                className="w-8 h-8 rounded-lg bg-[#f3ede4] hover:bg-[#e7dfd3] flex items-center justify-center text-[#524344] cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>
        </div>

        {/* Slip Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4">
          {selectedTable.status === 'kosong' ? (
            <div className="py-6 flex flex-col items-start gap-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#1c1c19]">
                  Meja {selectedTable.number} siap digunakan
                </h3>
                <p className="text-xs text-[#524344] mt-1 leading-relaxed">
                  Belum ada tamu tercatat di meja ini. Buat pesanan baru saat tamu duduk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleBukaPesanan(selectedTable.number)}
                className="w-full h-11 rounded-lg bg-[#3d1018] hover:bg-[#58252c] text-white font-semibold text-xs flex items-center justify-center shadow-xs active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
              >
                Buka pesanan
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#1c1c19]">Pesanan aktif</span>
                <span className="text-[#6b5a5b] tabular-nums">{totalPortions} porsi</span>
              </div>

              {items.length > 0 ? (
                <div className="divide-y divide-[#efeae2] border-y border-[#efeae2]">
                  {items.map((item, idx) => (
                    <div key={item.orderItemId ?? idx} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="text-xs font-bold text-[#3d1018] tabular-nums pt-0.5 shrink-0 min-w-[22px]">
                          {item.quantity}×
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-medium text-[#1c1c19] block leading-snug">
                            {item.name}
                          </span>
                          {item.notes && (
                            <span className="text-[11px] text-[#7a4419] block mt-0.5 leading-snug">
                              {item.notes}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-semibold text-[#1c1c19] tabular-nums">
                          Rp {(item.price * item.quantity).toLocaleString('id-ID')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setItemToDelete(item);
                            setDeleteQty(item.quantity);
                          }}
                          className="w-7 h-7 rounded-md text-[#847374] hover:text-[#a61b1b] hover:bg-[#fdecec] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a61b1b]"
                          title={`Hapus atau kurangi ${item.name}`}
                          aria-label={`Hapus ${item.name}`}
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-5 px-4 rounded-lg bg-[#faf7f2] border border-dashed border-[#ded6ca] text-center">
                  <p className="text-xs text-[#6b5a5b]">Belum ada menu tercatat</p>
                  <button
                    type="button"
                    onClick={() => handleBukaPesanan(selectedTable.number)}
                    className="mt-2.5 px-3.5 py-1.5 rounded-lg bg-[#3d1018] hover:bg-[#58252c] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Tambah menu
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Slip Footer (Khusus Meja Terisi) */}
        {selectedTable.status !== 'kosong' && (
          <div className="px-5 py-4 border-t border-[#efeae2] bg-[#fcfaf7] flex flex-col gap-3 shrink-0">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#524344]">Total tagihan</span>
              <span className="font-serif text-2xl font-bold text-[#3d1018] tabular-nums">
                {selectedTable.totalFormatted || 'Rp 0'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleBukaCheckout(selectedTable.number)}
              className="w-full h-11 rounded-lg bg-[#3d1018] hover:bg-[#58252c] text-white font-semibold text-xs flex items-center justify-center shadow-xs active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
            >
              Lanjut bayar
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleBukaPesanan(selectedTable.number)}
                className="h-9 rounded-lg bg-white border border-[#ded6ca] hover:bg-[#f6f3ee] text-[#1c1c19] font-semibold text-xs flex items-center justify-center active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
              >
                Tambah menu
              </button>
              <button
                type="button"
                onClick={handleViewReceipt}
                className="h-9 rounded-lg bg-white border border-[#ded6ca] hover:bg-[#f6f3ee] text-[#1c1c19] font-semibold text-xs flex items-center justify-center active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
              >
                Ringkasan bill
              </button>
            </div>

            <div className="border-t border-[#efeae2] pt-2.5 flex items-center justify-between text-xs">
              {!hasUnpaidItems ? (
                <button
                  type="button"
                  onClick={() => {
                    clearTableSession(selectedTable.number);
                    if (inMobileSheet) closeMobileDrawer();
                  }}
                  className="text-[#6b5a5b] hover:text-[#1c1c19] font-medium cursor-pointer transition-colors"
                >
                  Kosongkan meja
                </button>
              ) : (
                <span className="text-[11px] text-[#847374]">Tagihan aktif</span>
              )}
              <button
                type="button"
                onClick={() => setIsCancelTableModalOpen(true)}
                className="text-[#a61b1b] hover:underline font-semibold cursor-pointer"
              >
                Batalkan pesanan
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col w-full px-4 sm:px-6 lg:px-8 pt-3 pb-6 md:pb-8 space-y-5 max-w-[1540px] mx-auto">
      {/* Floor Control Strip: Occupancy Readout + Search + Filter Tabs */}
      <div
        className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#e5dfd7] pb-4 sticky top-16 md:static z-20 bg-[#fcf9f4]/95 backdrop-blur-md pt-1 transition-all duration-200 ease-out ${
          isHeaderVisible
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'max-md:-translate-y-36 max-md:opacity-0 max-md:pointer-events-none'
        }`}
      >
        {/* Left: Dining Floor Occupancy Readout */}
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold text-[#1c1c19] tabular-nums">
            {occupiedCount} dari {dineInTables.length} meja terisi
          </p>
          <div
            className="w-44 h-1 rounded-full bg-[#e9e2d8] overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="h-full bg-[#3d1018] rounded-full transition-all duration-300"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </div>

        {/* Right: Search + Status Filter Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative sm:w-60">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#847374] text-[18px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari meja atau tamu..."
              aria-label="Cari meja atau tamu"
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-white text-[#1c1c19] placeholder-[#847374] text-xs border border-[#ded6ca] outline-none focus:border-[#3d1018] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#f0ede9] flex items-center justify-center text-[#524344] hover:text-[#1c1c19] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]">close</span>
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter status meja"
            className="grid grid-cols-3 sm:inline-flex bg-[#efeae2] p-0.5 rounded-lg border border-[#e3dbd0]"
          >
            {[
              { id: 'all', label: 'Semua', count: dineInTables.length },
              { id: 'terisi', label: 'Terisi', count: occupiedCount },
              { id: 'tersedia', label: 'Tersedia', count: emptyCount },
            ].map((item) => {
              const active = filterStatus === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterStatus(item.id as 'all' | 'terisi' | 'tersedia')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#3d1018] text-white shadow-2xs'
                      : 'text-[#524344] hover:text-[#1c1c19]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-white/80' : 'text-[#847374]'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Urgent Action Strip: Minta Bayar & Siap Antar */}
      {urgentTables.length > 0 && (
        <section aria-label="Meja perlu tindakan" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-sans text-xs font-semibold text-[#524344]">
              Perlu tindakan ({urgentTables.length})
            </h2>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {urgentTables.map((table) => {
              const isCheckout = table.status === 'checkout';
              const statusMeta = getTableStatusMeta(table.status);
              return (
                <div
                  key={`urgent-${table.id}`}
                  className={`shrink-0 min-w-[220px] sm:min-w-[238px] rounded-xl border p-3 flex items-center justify-between gap-3 ${
                    isCheckout
                      ? 'bg-[#fff8f0] border-[#dfa874]'
                      : 'bg-[#f3faf5] border-[#b9dcc4]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectTable(table)}
                    className="text-left min-w-0 flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-serif text-lg font-bold text-[#1c1c19] leading-none tabular-nums">
                        Meja {table.number}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold leading-tight ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#1c1c19] tabular-nums block mt-1">
                      {table.totalFormatted || 'Rp 0'}
                    </span>
                  </button>

                  {isCheckout ? (
                    <button
                      type="button"
                      onClick={() => handleBukaCheckout(table.number)}
                      className="px-3 h-8 rounded-lg bg-[#994703] hover:bg-[#7d3902] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Bayar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectTable(table)}
                      className="px-3 h-8 rounded-lg bg-[#1f5132] hover:bg-[#173e26] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      Lihat
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Dining Floor Board (8 cols) + Cashier Table Slip (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Dining Floor Grid */}
        <div className="lg:col-span-8">
          {filteredTables.length === 0 ? (
            <div className="bg-[#f7f3ec] rounded-xl p-10 text-center border border-dashed border-[#d7cdc0]">
              <p className="font-serif text-lg font-bold text-[#1c1c19]">
                Tidak ada meja yang cocok
              </p>
              <p className="text-xs text-[#6b5a5b] mt-1">
                Ubah kata kunci pencarian atau tampilkan semua status meja.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterStatus('all');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-[#3d1018] hover:bg-[#58252c] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Reset filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredTables.map((table) => {
                const isSelected = selectedTable?.number === table.number;
                const isSelectedDesktop = isSelected && isDesktop;
                const isKosong = table.status === 'kosong';
                const isCheckout = table.status === 'checkout';
                const statusMeta = getTableStatusMeta(table.status);
                const guestName = getDisplayGuestName(table.name);
                const itemCount = (table.items || []).reduce((sum, it) => sum + it.quantity, 0);

                if (isKosong) {
                  return (
                    <button
                      key={table.id}
                      type="button"
                      onClick={() => handleSelectTable(table)}
                      aria-pressed={isSelected}
                      className={`group text-left rounded-xl p-3.5 lg:p-4 min-h-[124px] lg:min-h-[144px] flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018] ${
                        isSelectedDesktop
                          ? 'bg-[#3d1018] border border-[#3d1018] text-[#fcf9f4]'
                          : 'bg-[#f3ede4]/85 border border-dashed border-[#d7cdc0] hover:border-[#b5a796] hover:bg-[#efe8dc]'
                      }`}
                    >
                      <span
                        className={`font-serif text-3xl sm:text-[2.1rem] font-bold leading-none tabular-nums ${
                          isSelectedDesktop ? 'text-[#fcf9f4]' : 'text-[#847374] group-hover:text-[#524344]'
                        }`}
                      >
                        {table.number}
                      </span>
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className={`text-xs font-medium ${
                            isSelectedDesktop ? 'text-[#fcf9f4]/85' : 'text-[#7c6f63]'
                          }`}
                        >
                          Tersedia
                        </span>
                        <span className="lg:hidden text-[11px] font-semibold text-[#3d1018]/75">
                          + Pesan
                        </span>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={table.id}
                    className={`relative overflow-hidden rounded-xl min-h-[124px] lg:min-h-[144px] flex flex-col justify-between transition-colors ${
                      isSelectedDesktop
                        ? 'bg-[#3d1018] border border-[#3d1018] text-[#fcf9f4]'
                        : isCheckout
                        ? 'bg-[#fff8f0] border border-[#dfa874] hover:border-[#c88647]'
                        : 'bg-white border border-[#e3dbd0] hover:border-[#c6b9a8]'
                    }`}
                  >
                    {isCheckout && !isSelectedDesktop && (
                      <span
                        className="absolute inset-x-0 top-0 h-[3px] bg-[#994703] pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => handleSelectTable(table)}
                      aria-pressed={isSelected}
                      className="w-full text-left flex-1 flex flex-col justify-between p-3.5 pb-2.5 lg:p-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#3d1018]"
                    >
                      {/* Top: Numeral + Status Pill */}
                      <div className="flex items-start justify-between gap-2 w-full">
                        <span
                          className={`font-serif text-3xl sm:text-[2.1rem] font-bold leading-none tabular-nums ${
                            isSelectedDesktop ? 'text-[#fcf9f4]' : 'text-[#3d1018]'
                          }`}
                        >
                          {table.number}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold leading-tight shrink-0 ${
                            isSelectedDesktop ? statusMeta.selectedBadgeClass : statusMeta.badgeClass
                          }`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Middle: Guest or Item Summary */}
                      <p
                        className={`text-xs truncate w-full mt-2 ${
                          isSelectedDesktop ? 'text-[#fcf9f4]/90' : 'text-[#524344]'
                        }`}
                      >
                        {guestName || (itemCount > 0 ? `${itemCount} porsi` : 'Belum ada menu')}
                      </p>

                      {/* Bottom: Total + Timing */}
                      <div
                        className={`pt-2 mt-2 border-t flex items-baseline justify-between gap-2 w-full ${
                          isSelectedDesktop ? 'border-white/15' : 'border-[#efeae2]'
                        }`}
                      >
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            isSelectedDesktop ? 'text-[#fcf9f4]' : 'text-[#1c1c19]'
                          }`}
                        >
                          {table.totalFormatted || 'Rp 0'}
                        </span>
                        {table.infoSubtitle && (
                          <span
                            className={`text-[10px] tabular-nums truncate ${
                              isSelectedDesktop ? 'text-[#fcf9f4]/70' : 'text-[#847374]'
                            }`}
                          >
                            {table.infoSubtitle}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Mobile 1-Tap Action Bar */}
                    <div className="grid grid-cols-2 border-t border-[#efeae2] lg:hidden">
                      <button
                        type="button"
                        onClick={() => handleBukaPesanan(table.number)}
                        className="h-9 text-xs font-semibold flex items-center justify-center bg-[#faf7f2] hover:bg-[#f0e9df] active:bg-[#e8dfd2] text-[#1c1c19] border-r border-[#efeae2] cursor-pointer transition-colors"
                      >
                        + Menu
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBukaCheckout(table.number)}
                        className={`h-9 text-xs font-semibold flex items-center justify-center text-white cursor-pointer transition-colors ${
                          isCheckout
                            ? 'bg-[#994703] hover:bg-[#7d3902]'
                            : 'bg-[#3d1018] hover:bg-[#58252c]'
                        }`}
                      >
                        Bayar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Desktop Cashier's Table Slip */}
        <aside
          aria-label="Slip Meja Terpilih"
          className="hidden lg:flex lg:col-span-4 bg-white rounded-xl border border-[#e3dbd0] border-t-4 border-t-[#3d1018] overflow-hidden flex-col sticky top-20 max-h-[calc(100vh-6.5rem)]"
        >
          {renderTableSlipContent(false)}
        </aside>
      </div>

      {/* Mobile Bottom Sheet Detail Meja */}
      {mobileDrawerOpen && !isDesktop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Meja ${selectedTable.number}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMobileDrawer();
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs lg:hidden animate-in fade-in duration-150"
        >
          <div
            style={{
              transform: `translateY(${sheetTranslateY}px)`,
              transition: isDragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="bg-white rounded-t-2xl border-t-4 border-t-[#3d1018] w-full max-w-lg max-h-[88vh] overflow-hidden flex flex-col shadow-2xl animate-in slide-in-from-bottom-4 duration-150"
          >
            {renderTableSlipContent(true)}
          </div>
        </div>
      )}

      {/* Modal 1: Konfirmasi Hapus Satuan Menu (Void Item - Stepper Porsi) */}
      {itemToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-item-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-xl shadow-2xl p-5 border border-[#e3dbd0] max-w-sm w-full animate-in zoom-in-95 duration-150 flex flex-col gap-4">
            <div>
              <h4 id="void-item-title" className="text-base font-bold text-[#a61b1b]">
                {itemToDelete.quantity > 1
                  ? 'Kurangi atau batalkan menu'
                  : 'Hapus menu dari tagihan'}
              </h4>
              <p className="text-xs text-[#524344] mt-1.5 leading-relaxed">
                {itemToDelete.quantity > 1 ? (
                  <>
                    Meja <b>{selectedTable.number}</b> memesan{' '}
                    <b>
                      {itemToDelete.quantity}× {itemToDelete.name}
                    </b>
                    . Masukkan jumlah porsi yang ingin dihapus:
                  </>
                ) : (
                  <>
                    Batalkan <b>{itemToDelete.name}</b> (Rp{' '}
                    {(itemToDelete.price * itemToDelete.quantity).toLocaleString('id-ID')}) dari{' '}
                    <b>Meja {selectedTable.number}</b>?
                  </>
                )}
              </p>
            </div>

            {itemToDelete.quantity > 1 && (
              <div className="p-3 rounded-lg bg-[#fcf9f4] border border-[#e3dbd0] space-y-2.5">
                <label
                  htmlFor="void-qty-input"
                  className="text-xs font-semibold text-[#524344] block"
                >
                  Jumlah porsi yang dihapus
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteQty((q) => Math.max(1, q - 1))}
                    disabled={deleteQty <= 1}
                    className="w-10 h-10 rounded-lg bg-white border border-[#ded6ca] text-[#1c1c19] font-bold text-base flex items-center justify-center hover:bg-[#f0ede9] disabled:opacity-40 transition-colors cursor-pointer select-none"
                    title="Kurangi 1"
                    aria-label="Kurangi 1 porsi"
                  >
                    -
                  </button>
                  <input
                    id="void-qty-input"
                    type="number"
                    min={1}
                    max={itemToDelete.quantity}
                    value={deleteQty}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (isNaN(val)) {
                        setDeleteQty(1);
                      } else {
                        setDeleteQty(Math.max(1, Math.min(itemToDelete.quantity, val)));
                      }
                    }}
                    className="flex-1 h-10 bg-white border border-[#ded6ca] rounded-lg text-center font-bold text-base text-[#1c1c19] outline-none focus:border-[#a61b1b] tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDeleteQty((q) => Math.min(itemToDelete.quantity, q + 1))}
                    disabled={deleteQty >= itemToDelete.quantity}
                    className="w-10 h-10 rounded-lg bg-white border border-[#ded6ca] text-[#1c1c19] font-bold text-base flex items-center justify-center hover:bg-[#f0ede9] disabled:opacity-40 transition-colors cursor-pointer select-none"
                    title="Tambah 1"
                    aria-label="Tambah 1 porsi"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#efeae2]">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="py-2.5 px-3 rounded-lg bg-[#f3ede4] hover:bg-[#e7dfd3] text-[#1c1c19] font-semibold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetItem = itemToDelete;
                  const qty = itemToDelete.quantity > 1 ? deleteQty : 1;
                  setItemToDelete(null);
                  await voidOrderItem(selectedTable.number, targetItem, 'Salah input kasir', qty);
                }}
                className="py-2.5 px-3 rounded-lg bg-[#a61b1b] hover:bg-[#841414] text-white font-semibold text-xs cursor-pointer shadow-xs transition-colors"
              >
                {itemToDelete.quantity > 1
                  ? deleteQty >= itemToDelete.quantity
                    ? `Hapus semua (${itemToDelete.quantity})`
                    : `Hapus ${deleteQty} porsi`
                  : 'Hapus menu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Konfirmasi Batalkan Seluruh Pesanan Meja (Void Table) */}
      {isCancelTableModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-table-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-xl shadow-2xl p-5 border border-[#e3dbd0] max-w-sm w-full animate-in zoom-in-95 duration-150 flex flex-col gap-4">
            <div>
              <h4 id="void-table-title" className="text-base font-bold text-[#a61b1b]">
                Batalkan pesanan Meja {selectedTable.number}?
              </h4>
              <p className="text-xs text-[#524344] mt-1.5 leading-relaxed">
                Semua pesanan pada meja ini akan dibatalkan dan status meja kembali tersedia.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#efeae2]">
              <button
                type="button"
                onClick={() => setIsCancelTableModalOpen(false)}
                className="py-2.5 px-3 rounded-lg bg-[#f3ede4] hover:bg-[#e7dfd3] text-[#1c1c19] font-semibold text-xs cursor-pointer transition-colors"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsCancelTableModalOpen(false);
                  setMobileDrawerOpen(false);
                  await voidTableOrder(selectedTable.number, 'Dibatalkan oleh kasir');
                }}
                className="py-2.5 px-3 rounded-lg bg-[#a61b1b] hover:bg-[#841414] text-white font-semibold text-xs cursor-pointer shadow-xs transition-colors"
              >
                Batalkan pesanan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const MejaPelangganView: React.FC = () => {
  const { tables } = useApp();
  if (!tables.length) {
    return (
      <div className="p-10 text-center text-sm text-[#524344]">
        Belum ada meja aktif. Jalankan supabase/seed.sql terlebih dahulu.
      </div>
    );
  }
  return <MejaPelangganViewInner />;
};
