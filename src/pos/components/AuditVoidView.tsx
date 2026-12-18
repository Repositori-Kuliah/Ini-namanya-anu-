import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { escapeCsvCell } from '../../lib/domain';
import { fetchVoidAudits } from '../../lib/voidAudit';
import type { VoidAuditEvent } from '../types';

const formatWib = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })} ${date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`;
};

const roleLabel = (role: string) => {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  if (role === 'cashier' || role === 'kasir') return 'Kasir';
  if (role === 'kitchen') return 'Dapur';
  return role;
};

export const AuditVoidView: React.FC = () => {
  const { currentUser, showToast } = useApp();
  const [audits, setAudits] = useState<VoidAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('today');
  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState('all');

  const canView = currentUser?.role === 'owner' || currentUser?.role === 'admin';

  const loadAudits = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await fetchVoidAudits();
      setAudits(rows);
    } catch (err: any) {
      console.error('[void audit load error]', err);
      setError('Gagal memuat audit pembatalan. Coba lagi beberapa saat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canView) return;
    void loadAudits();
  }, [canView]);

  const actors = useMemo(() => {
    const map = new Map<string, string>();
    for (const audit of audits) map.set(audit.actorId, audit.actorName);
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [audits]);

  const filtered = useMemo(() => {
    const now = new Date();
    const start = new Date(now);
    if (period === 'today') {
      const wibDate = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
      return audits.filter((audit) => {
        const wibAudit = new Date(audit.createdAt).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
        return wibAudit === wibDate;
      });
    }
    if (period === '7d') start.setDate(now.getDate() - 6);
    else if (period === '30d') start.setDate(now.getDate() - 29);

    const q = search.trim().toLowerCase();
    return audits.filter((audit) => {
      if (period !== 'all' && new Date(audit.createdAt) < start) return false;
      if (actorFilter !== 'all' && audit.actorId !== actorFilter) return false;
      if (!q) return true;
      const haystack = [
        audit.actorName,
        audit.reason,
        audit.action,
        String(audit.sessionId),
        ...audit.items.map((item) => item.productName),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [audits, period, actorFilter, search]);

  const qFiltered = useMemo(() => {
    // Keep search/actor filtering active for today too.
    const q = search.trim().toLowerCase();
    return filtered.filter((audit) => {
      if (actorFilter !== 'all' && audit.actorId !== actorFilter) return false;
      if (!q) return true;
      const haystack = [
        audit.actorName,
        audit.reason,
        audit.action,
        String(audit.sessionId),
        ...audit.items.map((item) => item.productName),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [filtered, actorFilter, search]);

  const summary = useMemo(() => {
    const totalValue = qFiltered.reduce((sum, audit) => sum + Math.max(0, audit.totalBefore - audit.totalAfter), 0);
    const staffCount = new Set(qFiltered.map((audit) => audit.actorId)).size;
    return { count: qFiltered.length, totalValue, staffCount };
  }, [qFiltered]);

  const handleExport = () => {
    if (!qFiltered.length) {
      showToast('Tidak ada data audit untuk diekspor', 'warning');
      return;
    }
    const header = ['Waktu', 'Petugas', 'Role', 'Aksi', 'Sesi', 'Total Sebelum', 'Total Sesudah', 'Alasan', 'Item', 'Qty Batal', 'Harga Satuan', 'Nilai Batal'];
    const rows: string[][] = [];
    for (const audit of qFiltered) {
      if (audit.items.length === 0) {
        rows.push([
          formatWib(audit.createdAt),
          audit.actorName,
          roleLabel(audit.actorRole),
          audit.action === 'void_item' ? 'Void Item' : 'Void Meja',
          String(audit.sessionId),
          String(audit.totalBefore),
          String(audit.totalAfter),
          audit.reason,
          '',
          '',
          '',
          '',
        ]);
      }
      for (const item of audit.items) {
        rows.push([
          formatWib(audit.createdAt),
          audit.actorName,
          roleLabel(audit.actorRole),
          audit.action === 'void_item' ? 'Void Item' : 'Void Meja',
          String(audit.sessionId),
          String(audit.totalBefore),
          String(audit.totalAfter),
          audit.reason,
          item.productName,
          String(item.quantityVoided),
          String(item.unitPrice),
          String(item.lineAmount),
        ]);
      }
    }
    const csv = [header, ...rows].map((cols) => cols.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-void-${new Date().toLocaleDateString('sv-SE')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('CSV audit pembatalan diunduh', 'success');
  };

  if (!canView) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-8">
        <div className="max-w-md rounded-2xl border border-[#ebe8e3] bg-white p-6">
          <span className="material-symbols-outlined text-[#3d1018] text-[28px]" aria-hidden="true">lock</span>
          <h1 className="font-serif font-bold text-xl text-[#1c1c19] mt-3">Khusus owner dan admin</h1>
          <p className="text-sm text-[#524344] mt-1.5 leading-relaxed">
            Halaman audit pembatalan hanya bisa dibuka oleh owner atau admin outlet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-10">
      <header className="flex flex-col gap-4 border-b border-[#ebe8e3] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#3d1018] leading-tight">Audit pembatalan</h1>
          <p className="text-sm text-[#524344] leading-relaxed mt-2">
            Setiap pembatalan porsi dan meja tercatat dengan nama petugas, waktu, alasan, dan rincian item.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={loading || qFiltered.length === 0}
          className="inline-flex self-start sm:self-auto items-center gap-1.5 rounded-xl border border-[#d7c2c2] bg-white hover:bg-[#f6f3ee] disabled:opacity-50 px-3.5 py-2.5 text-xs font-semibold text-[#3d1018] cursor-pointer transition-colors"
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">download</span>
          Unduh CSV
        </button>
      </header>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#ebe8e3] bg-white px-5 py-4">
          <p className="text-xs font-semibold text-[#524344]">Jumlah pembatalan</p>
          <p className="font-serif font-bold text-3xl text-[#3d1018] mt-1 tabular-nums">{loading ? '-' : summary.count}</p>
        </div>
        <div className="rounded-2xl border border-[#ebe8e3] bg-white px-5 py-4">
          <p className="text-xs font-semibold text-[#524344]">Nilai dibatalkan</p>
          <p className="font-serif font-bold text-3xl text-[#3d1018] mt-1 tabular-nums">
            {loading ? '-' : `Rp ${summary.totalValue.toLocaleString('id-ID')}`}
          </p>
        </div>
        <div className="rounded-2xl border border-[#ebe8e3] bg-white px-5 py-4">
          <p className="text-xs font-semibold text-[#524344]">Petugas terlibat</p>
          <p className="font-serif font-bold text-3xl text-[#3d1018] mt-1 tabular-nums">{loading ? '-' : summary.staffCount}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'today', label: 'Hari ini' },
            { id: '7d', label: '7 hari' },
            { id: '30d', label: '30 hari' },
            { id: 'all', label: 'Semua' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPeriod(option.id as typeof period)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                period === option.id
                  ? 'bg-[#3d1018] text-white'
                  : 'bg-white border border-[#ebe8e3] text-[#524344] hover:bg-[#f0ede9]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-col sm:flex-row gap-2 lg:justify-end">
          <label className="sr-only" htmlFor="audit-actor-filter">
            Filter petugas
          </label>
          <select
            id="audit-actor-filter"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#ebe8e3] bg-white px-3 text-xs text-[#1c1c19] outline-none focus:border-[#3d1018]"
          >
            <option value="all">Semua petugas</option>
            {actors.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="audit-search">
            Cari audit
          </label>
          <input
            id="audit-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari petugas, alasan, atau menu..."
            className="h-10 flex-1 sm:max-w-xs rounded-xl border border-[#ebe8e3] bg-white px-3 text-xs text-[#1c1c19] outline-none focus:border-[#3d1018]"
          />
          <button
            type="button"
            onClick={() => void loadAudits()}
            className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d7c2c2] bg-white hover:bg-[#f6f3ee] px-3.5 text-xs font-semibold text-[#3d1018] cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">refresh</span>
            Muat ulang
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-5 rounded-2xl border border-[#ebe8e3] bg-white p-8 text-center text-xs text-[#524344]">
          Memuat audit pembatalan...
        </div>
      ) : error ? (
        <div className="mt-5 rounded-2xl border border-[#ffdadc] bg-[#fff8f8] p-5 text-sm text-[#93000a]">
          {error}
        </div>
      ) : qFiltered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-[#ebe8e3] bg-white px-5 py-12 text-center">
          <span className="material-symbols-outlined text-[#1b3b22] text-[32px]" aria-hidden="true">fact_check</span>
          <h2 className="font-serif font-bold text-xl text-[#1c1c19] mt-3">Belum ada pembatalan tercatat</h2>
          <p className="text-sm text-[#524344] max-w-sm mx-auto mt-2 leading-relaxed">
            Pembatalan porsi atau meja akan muncul di sini setelah dilakukan oleh staf.
          </p>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {qFiltered.map((audit) => {
            const voidedValue = Math.max(0, audit.totalBefore - audit.totalAfter);
            return (
              <li key={audit.auditId} className="rounded-2xl border border-[#ebe8e3] bg-white overflow-hidden">
                <div className="flex flex-col gap-2 border-b border-[#ebe8e3] px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1c1c19]">{audit.actorName}</span>
                      <span className="rounded-full bg-[#f0ede9] px-2 py-0.5 text-[10px] font-semibold text-[#524344]">
                        {roleLabel(audit.actorRole)}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        audit.action === 'void_table' ? 'bg-[#ffdadc] text-[#93000a]' : 'bg-[#f6f3ee] text-[#524344]'
                      }`}>
                        {audit.action === 'void_table' ? 'Void meja' : 'Void item'}
                      </span>
                    </div>
                    <p className="text-xs text-[#524344] mt-1.5">
                      {formatWib(audit.createdAt)} · Sesi #{audit.sessionId}
                      {audit.orderId ? ` · Order #${audit.orderId}` : ''}
                    </p>
                    <p className="text-sm text-[#1c1c19] mt-2">
                      <span className="font-semibold text-[#524344]">Alasan:</span> {audit.reason}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-[11px] text-[#524344]">Total sebelum</p>
                    <p className="text-xs font-semibold text-[#524344] tabular-nums">Rp {audit.totalBefore.toLocaleString('id-ID')}</p>
                    <p className="text-[11px] text-[#524344] mt-1">Nilai dibatalkan</p>
                    <p className="font-serif font-bold text-lg text-[#ba1a1a] tabular-nums">Rp {voidedValue.toLocaleString('id-ID')}</p>
                  </div>
                </div>

                {audit.items.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#fcf9f4] text-[#524344]">
                        <tr>
                          <th className="px-4 py-2 font-semibold sm:px-5">Menu</th>
                          <th className="px-3 py-2 font-semibold text-right">Qty sebelum</th>
                          <th className="px-3 py-2 font-semibold text-right">Qty batal</th>
                          <th className="px-3 py-2 font-semibold text-right">Harga</th>
                          <th className="px-4 py-2 font-semibold text-right sm:px-5">Nilai batal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ebe8e3]">
                        {audit.items.map((item) => (
                          <tr key={item.auditItemId}>
                            <td className="px-4 py-2.5 sm:px-5">
                              <span className="font-medium text-[#1c1c19]">{item.productName}</span>
                              {item.note && <span className="block text-[11px] text-[#847374] mt-0.5">Catatan: {item.note}</span>}
                            </td>
                            <td className="px-3 py-2.5 text-right text-[#524344] tabular-nums">{item.quantityBefore}</td>
                            <td className="px-3 py-2.5 text-right font-semibold text-[#ba1a1a] tabular-nums">{item.quantityVoided}</td>
                            <td className="px-3 py-2.5 text-right text-[#524344] tabular-nums">Rp {item.unitPrice.toLocaleString('id-ID')}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-[#1c1c19] tabular-nums sm:px-5">
                              Rp {item.lineAmount.toLocaleString('id-ID')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
