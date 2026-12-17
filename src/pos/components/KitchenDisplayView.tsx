import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { KitchenTicket } from '../types';

interface StationSubTicket {
  subId: string;
  orderId: string;
  ticket: KitchenTicket;
  categoryType: 'food' | 'drink';
  stationLabel: string;
  items: Array<{ orderItemId?: number; name: string; quantity: number; notes?: string; isDone?: boolean }>;
  actionLabel: string;
}

export const KitchenDisplayView: React.FC = () => {
  const { kitchenTickets, markKitchenItemsDone, showToast, storeSettings, currentUser } = useApp();
  // Hanya akun Dapur yang boleh menyelesaikan tiket (RLS juga membatasi update order).
  // Admin/owner tetap bisa memantau, termasuk saat memakai pratinjau peran Dapur.
  const canOperate = currentUser?.role === 'kitchen';

  const [stationFilter, setStationFilter] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('rg_kds_station_filter') || sessionStorage.getItem('rg_kds_station_filter');
      if (saved) return saved;
    }
    return storeSettings.soundStation || 'Semua Bagian';
  });
  const [completingSubIds, setCompletingSubIds] = useState<Set<string>>(() => new Set());

  const handleStationChange = (newStation: string) => {
    setStationFilter(newStation);
    if (typeof window !== 'undefined') {
      localStorage.setItem('rg_kds_station_filter', newStation);
    }
  };

  // Pengaturan suara bel dapur independen per-perangkat (tersimpan di localStorage perangkat masing-masing)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('rg_device_kds_sound_enabled');
      if (saved !== null) return saved === 'true';
    }
    return true; // Default aktif di layar dapur
  });

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('rg_device_kds_sound_enabled', String(next));
    }
    showToast(
      next
        ? 'Suara bel pesanan diaktifkan di perangkat ini'
        : 'Suara bel pesanan disenyapkan di perangkat ini',
      'info'
    );
  };  

  const lastChimeTimeRef = useRef<number>(0);

  const playKitchenChime = () => {
    if (!soundEnabled) return;
    const now = Date.now();
    if (now - lastChimeTimeRef.current < 800) return; // Mencegah bunyi bel bertumpuk / dobel jika ada pembaruan cepat
    lastChimeTimeRef.current = now;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
      osc.onended = () => {
        audioCtx.close().catch(() => {});
      };
    } catch {
      /* AudioContext fallback */
    }
  };

  // Memisahkan tiket menjadi kartu tersendiri per stasiun (Dapur Makanan vs Bar Minuman)
  const activeSubTickets = useMemo(() => {
    const allowFood = stationFilter !== 'Bar Minuman';
    const allowDrink = stationFilter !== 'Dapur Utama (Makanan)';
    const result: StationSubTicket[] = [];

    for (const ticket of kitchenTickets) {
      if (ticket.status === 'served') continue;
      const foodItems = ticket.items.filter((item) => !item.isDrink && !item.isDone);
      const drinkItems = ticket.items.filter((item) => item.isDrink && !item.isDone);

      if (foodItems.length > 0 && allowFood) {
        result.push({
          subId: `${ticket.id}-food`,
          orderId: ticket.id,
          ticket,
          categoryType: 'food',
          stationLabel: 'Dapur Makanan',
          items: foodItems,
          actionLabel: 'Selesai Masak',
        });
      }

      if (drinkItems.length > 0 && allowDrink) {
        result.push({
          subId: `${ticket.id}-drink`,
          orderId: ticket.id,
          ticket,
          categoryType: 'drink',
          stationLabel: 'Bar Minuman',
          items: drinkItems,
          actionLabel: 'Selesai Dibuat',
        });
      }
    }

    return result;
  }, [kitchenTickets, stationFilter]);

  // Pantau pesanan baru khusus untuk stasiun yang sedang aktif
  // Melacak ID tiket secara global agar perpindahan tab antar-stasiun tidak membunyikan bel
  const seenTicketIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const currentTicketIds = new Set(kitchenTickets.map((t) => t.id));

    if (seenTicketIdsRef.current !== null) {
      // Hanya periksa tiket yang benar-benar baru masuk ke antrean
      const newTickets = kitchenTickets.filter((t) => !seenTicketIdsRef.current?.has(t.id));

      if (newTickets.length > 0 && soundEnabled) {
        // Bunyikan bel HANYA jika ada item yang relevan untuk stasiun aktif saat ini:
        const isRelevant = newTickets.some((ticket) => {
          const hasFood = ticket.items.some((i) => !i.isDrink);
          const hasDrink = ticket.items.some((i) => i.isDrink);

          if (stationFilter === 'Dapur Utama (Makanan)') return hasFood;
          if (stationFilter === 'Bar Minuman') return hasDrink;
          return true; // 'all' (Semua Bagian)
        });

        if (isRelevant) {
          playKitchenChime();
        }
      }
    }

    seenTicketIdsRef.current = currentTicketIds;
  }, [kitchenTickets, stationFilter, soundEnabled]);

  const handleCompleteSub = async (sub: StationSubTicket) => {
    if (!canOperate) {
      showToast('Penyelesaian tiket hanya dapat dilakukan oleh akun Dapur.', 'warning');
      return;
    }
    if (completingSubIds.has(sub.subId)) return;
    playKitchenChime();

    setCompletingSubIds((prev) => new Set(prev).add(sub.subId));
    try {
      const itemIds = sub.items
        .map((i) => i.orderItemId)
        .filter((id): id is number => typeof id === 'number' && id > 0);
      const ok = await markKitchenItemsDone(Number(sub.orderId), itemIds);
      if (!ok) return;

      const hasPendingSibling =
        sub.categoryType === 'food'
          ? sub.ticket.items.some((i) => i.isDrink && !i.isDone)
          : sub.ticket.items.some((i) => !i.isDrink && !i.isDone);

      if (!hasPendingSibling) {
        showToast(`${sub.ticket.tableNumber}: Seluruh pesanan telah selesai`, 'success');
      } else {
        showToast(
          `${sub.ticket.tableNumber}: ${sub.categoryType === 'food' ? 'Makanan selesai dimasak' : 'Minuman selesai dibuat'}`,
          'info'
        );
      }
    } finally {
      setCompletingSubIds((prev) => {
        const next = new Set(prev);
        next.delete(sub.subId);
        return next;
      });
    }
  };

  /* ── Render Kartu Tiket Mandiri Per Stasiun ── */
  const renderSubCard = (sub: StationSubTicket) => {
    const waitMinutes = Math.floor(sub.ticket.elapsedSeconds / 60);
    const isTakeaway =
      sub.ticket.type === 'Bawa Pulang' ||
      sub.ticket.tableNumber?.toLowerCase().includes('antrean') ||
      sub.ticket.tableNumber?.toLowerCase().includes('bungkus');

    return (
      <article
        key={sub.subId}
        className="bg-white rounded-2xl border p-4 sm:p-5 flex flex-col justify-between shadow-xs transition-shadow border-[#ebe8e3] hover:border-[#3d1018]/40 overflow-hidden"
      >
        <div>
          {/* Header Tiket: Nomor Meja & Waktu */}
          <div className="flex items-start justify-between pb-3 border-b border-[#ebe8e3] gap-2">
            <div>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c1c19] tracking-tight leading-none">
                {sub.ticket.tableNumber}
              </h3>
              {/* Nama hanya ditampilkan jika pesanan Bawa Pulang / Takeaway */}
              {isTakeaway && sub.ticket.customerName && sub.ticket.customerName !== 'Tamu' && sub.ticket.customerName !== 'Pelanggan Bungkus' && (
                <span className="text-xs text-[#524344] font-semibold block mt-1.5 truncate">
                  {sub.ticket.customerName}
                </span>
              )}
            </div>

            <div className="text-right shrink-0">
              <span className="text-[11px] font-bold text-[#847374] block">
                {sub.ticket.orderTime || `${waitMinutes} mnt lalu`}
              </span>
            </div>
          </div>

          {/* Banner Catatan Meja Jika Ada */}
          {sub.ticket.notesBanner && sub.ticket.notesBanner.trim() && (
            <div className="mt-3 p-2.5 rounded-xl bg-[#fcf9f4] border border-[#ebe8e3] text-xs text-[#524344] break-words break-all">
              <span className="font-bold text-[#1c1c19]">Catatan: </span>
              {sub.ticket.notesBanner.replace(/^Catatan:\s*/i, '')}
            </div>
          )}

          {/* Daftar Menu Khusus Stasiun Ini */}
          <div className="py-3 text-sm text-[#1c1c19]">
            <ul className="space-y-2.5">
              {sub.items.map((item, idx) => (
                <li key={`item-${idx}`} className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="font-extrabold text-base text-[#3d1018] tabular-nums shrink-0">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-sm sm:text-base text-[#1c1c19] block leading-snug break-words">
                        {item.name}
                      </span>
                      {item.notes && (
                        <span className="text-xs text-[#994703] font-medium block mt-0.5 break-words break-all">
                          Catatan: {item.notes}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Tombol Tindakan Satu-Klik (hanya untuk akun Dapur) */}
        <div className="pt-3 border-t border-[#ebe8e3] mt-2">
          {canOperate ? (
            <button
              type="button"
              disabled={completingSubIds.has(sub.subId)}
              onClick={() => handleCompleteSub(sub)}
              className="w-full py-3.5 px-4 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-[0.99] bg-[#3d1018] hover:bg-[#58252c] disabled:opacity-60"
            >
              <span>{sub.actionLabel}</span>
            </button>
          ) : (
            <div className="w-full py-2.5 px-3 rounded-xl bg-[#f0ede9] border border-[#ebe8e3] text-[11px] font-semibold text-[#524344] text-center">
              Mode pantau — penyelesaian tiket dilakukan akun Dapur
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col w-full h-[calc(100dvh-7.5rem)] md:h-[calc(100vh-4.5rem)] max-w-[1720px] mx-auto px-4 sm:px-6 pt-3 overflow-hidden">
      {/* Top Bar: Pemilih Stasiun Dapur (Tetap di atas, tidak ikut ter-scroll) */}
      <div className="flex items-center justify-between pb-2 gap-2 sm:gap-3 shrink-0">
        {/* Tombol Toggle Audio Chime Dapur Independen Per-Perangkat */}
        <button
          type="button"
          onClick={toggleSound}
          className={`h-9 px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0 ${
            soundEnabled
              ? 'bg-white border-[#ebe8e3] text-[#3d1018] hover:bg-[#f0ede9]'
              : 'bg-[#f0ede9] border-[#ebe8e3] text-[#847374] hover:text-[#1c1c19]'
          }`}
          title={soundEnabled ? 'Senyapkan suara bel di perangkat ini' : 'Aktifkan suara bel di perangkat ini'}
        >
          <span className="material-symbols-outlined text-[18px]">
            {soundEnabled ? 'volume_up' : 'volume_off'}
          </span>
          <span className="hidden sm:inline">{soundEnabled ? 'Suara Bel: Aktif' : 'Suara Bel: Senyap'}</span>
        </button>

        {/* Tab Pemilih Stasiun Dapur (Option B: Single-Row Compact Tabs) */}
        <div className="grid grid-cols-3 flex-1 sm:flex-initial sm:inline-flex items-stretch bg-white rounded-xl border border-[#ebe8e3] shadow-xs overflow-hidden divide-x divide-[#ebe8e3]">
          {[
            { id: 'Semua Bagian', label: 'Semua' },
            { id: 'Dapur Utama (Makanan)', label: 'Dapur' },
            { id: 'Bar Minuman', label: 'Bar' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleStationChange(st.id)}
              className={`px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap text-center truncate ${
                stationFilter === st.id
                  ? 'bg-[#3d1018] text-white'
                  : 'text-[#524344] hover:text-[#1c1c19] hover:bg-[#f6f3ee]'
              }`}
            >
              <span>{st.label}</span>
            </button>
          ))}
        </div>
      </div>

      {!canOperate && (
        <div className="mb-2 px-3 py-2 rounded-xl bg-[#fdf3e7] border border-[#e7d7c3] text-[11px] text-[#753400] shrink-0">
          Anda melihat Kitchen Display dalam mode pantau. Tombol penyelesaian hanya tersedia untuk akun Dapur.
        </div>
      )}

      {/* Grid Antrean Kartu Terpisah Per Stasiun - Area mandiri yang di-scroll */}
      <div className="flex-1 min-h-0 overflow-y-auto pt-3 pb-28 sm:pb-12 custom-scrollbar">
        {activeSubTickets.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-[#ebe8e3] bg-white/60 p-8 space-y-2">
            <h3 className="font-serif font-bold text-base text-[#1c1c19]">Tidak ada antrean pesanan</h3>
            <p className="text-xs text-[#847374] max-w-sm mx-auto">
              Semua hidangan dan minuman telah selesai disiapkan. Pesanan baru akan otomatis muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start pr-1">
            {activeSubTickets.map((sub) => renderSubCard(sub))}
          </div>
        )}
      </div>
    </div>
  );
};
