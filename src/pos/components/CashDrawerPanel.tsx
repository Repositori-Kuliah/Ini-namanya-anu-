import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useLockBodyScroll } from '../../lib/useLockBodyScroll';
import {
  calculateCashDifference,
  calculateExpectedDrawer,
  formatIdrInput,
  isClosingHourReached,
  parseIdrInput,
  sanitizeIdrInput,
} from '../../lib/cashDrawer';

const rp = (value: number) => `Rp ${Math.round(value || 0).toLocaleString('id-ID')}`;

const wibClock = (date: Date) =>
  date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export const CashDrawerPanel: React.FC = () => {
  const { cashierShift, openCashierShift, closeCashierShift, storeSettings, showToast } = useApp();
  const [openingInput, setOpeningInput] = useState('');
  const [showOpenForm, setShowOpenForm] = useState(false);
  const [physicalInput, setPhysicalInput] = useState('');
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const autoPromptRef = useRef<string | null>(null);

  const closeHour = storeSettings.closeHour || '20:00';
  const expectedDrawer = calculateExpectedDrawer(cashierShift.modalAwal, cashierShift.kasMasuk);
  const closingReached = isClosingHourReached(closeHour, now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!cashierShift.isOpen || !closingReached) return;
    const shiftKey = cashierShift.openedAt || 'open-shift';
    if (autoPromptRef.current === shiftKey) return;
    autoPromptRef.current = shiftKey;
    setPhysicalInput('');
    setCloseModalOpen(true);
  }, [cashierShift.isOpen, cashierShift.openedAt, closingReached]);

  useLockBodyScroll(closeModalOpen);

  const parsedOpening = parseIdrInput(openingInput);
  const openingValid = Number.isFinite(parsedOpening) && parsedOpening >= 0;

  const parsedPhysical = parseIdrInput(physicalInput);
  const physicalValid = Number.isFinite(parsedPhysical) && parsedPhysical >= 0;
  const liveDifference = useMemo(
    () => (physicalValid ? calculateCashDifference(parsedPhysical, expectedDrawer) : null),
    [physicalValid, parsedPhysical, expectedDrawer],
  );

  const handleOpenShift = () => {
    if (!openingValid) {
      showToast('Masukkan modal awal laci yang valid', 'warning');
      return;
    }
    openCashierShift(Math.round(parsedOpening));
    setOpeningInput('');
    setShowOpenForm(false);
    autoPromptRef.current = null;
    showToast(`Kasir dibuka. Modal awal ${rp(parsedOpening)}`, 'success');
  };

  const handleCloseShift = () => {
    if (!physicalValid) {
      showToast('Masukkan jumlah uang fisik di laci yang valid', 'warning');
      return;
    }
    const { difference } = closeCashierShift(Math.round(parsedPhysical));
    setCloseModalOpen(false);
    setPhysicalInput('');
    if (difference === 0) {
      showToast('Kasir ditutup. Uang laci sesuai perhitungan.', 'success');
    } else {
      showToast(
        `Kasir ditutup. Selisih ${rp(Math.abs(difference))} ${difference > 0 ? 'lebih' : 'kurang'}.`,
        'warning',
      );
    }
  };

  if (!cashierShift.isOpen) {
    const hasClosedShift = Boolean(cashierShift.closedAt);
    if (hasClosedShift && !showOpenForm) {
      return (
        <section className="mb-4 rounded-2xl border border-[#ebe8e3] bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#1b3b22] text-[22px]" aria-hidden="true">lock_clock</span>
                <h2 className="font-serif font-bold text-base text-[#1c1c19]">Kasir sudah ditutup</h2>
              </div>
              <p className="text-xs text-[#524344] mt-1">
                Ditutup {cashierShift.closedAt ? new Date(cashierShift.closedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'} oleh {cashierShift.openedBy || 'Kasir'}.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 items-end">
              <div>
                <p className="text-[11px] text-[#524344]">Seharusnya di laci</p>
                <p className="font-bold text-sm text-[#1c1c19] tabular-nums">{rp(expectedDrawer)}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#524344]">Uang fisik</p>
                <p className="font-bold text-sm text-[#1c1c19] tabular-nums">{rp(cashierShift.physicalCash || 0)}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#524344]">Selisih</p>
                <p className={`font-bold text-sm tabular-nums ${(cashierShift.cashDifference || 0) === 0 ? 'text-[#1b3b22]' : 'text-[#ba1a1a]'}`}>
                  {cashierShift.cashDifference && cashierShift.cashDifference > 0 ? '+' : ''}{rp(cashierShift.cashDifference || 0)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpeningInput('');
                  setShowOpenForm(true);
                }}
                className="h-10 rounded-xl border border-[#d7c2c2] bg-white hover:bg-[#f6f3ee] px-4 text-xs font-bold text-[#3d1018] cursor-pointer transition-colors"
              >
                Buka Shift Baru
              </button>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section className="mb-4 rounded-2xl border border-[#ebe8e3] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#3d1018] text-[22px]" aria-hidden="true">account_balance_wallet</span>
              <h2 className="font-serif font-bold text-base text-[#1c1c19]">Buka kasir</h2>
            </div>
            <p className="text-xs text-[#524344] mt-1">
              Catat modal awal di laci sebelum melayani pembayaran tunai.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
            <div>
              <label htmlFor="opening-cash-input" className="block text-[11px] font-semibold text-[#524344] mb-1">
                Modal awal di laci
              </label>
              <div className="flex items-center h-10 rounded-xl border border-[#ebe8e3] bg-white px-3 focus-within:border-[#3d1018]">
                <span className="text-xs font-semibold text-[#524344] mr-1.5">Rp</span>
                <input
                  id="opening-cash-input"
                  type="text"
                  inputMode="numeric"
                  value={formatIdrInput(openingInput)}
                  onChange={(e) => setOpeningInput(sanitizeIdrInput(e.target.value))}
                  placeholder="0"
                  className="w-40 sm:w-44 bg-transparent text-xs font-semibold text-[#1c1c19] outline-none tabular-nums"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenShift}
              disabled={!openingValid}
              className="h-10 rounded-xl bg-[#3d1018] hover:bg-[#58252c] disabled:opacity-50 px-4 text-xs font-bold text-white cursor-pointer transition-colors"
            >
              Buka Kasir
            </button>
            {hasClosedShift && (
              <button
                type="button"
                onClick={() => setShowOpenForm(false)}
                className="h-10 rounded-xl bg-[#f0ede9] hover:bg-[#ebe8e3] px-4 text-xs font-semibold text-[#1c1c19] cursor-pointer transition-colors"
              >
                Batal
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className={`mb-4 rounded-2xl border p-4 sm:p-5 ${
        closingReached ? 'border-[#fc934f] bg-[#fff8f2]' : 'border-[#ebe8e3] bg-white'
      }`}>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-2.5">
            <span className={`material-symbols-outlined text-[22px] ${closingReached ? 'text-[#994703]' : 'text-[#3d1018]'}`} aria-hidden="true">
              account_balance_wallet
            </span>
            <div>
              <h2 className="font-serif font-bold text-base text-[#1c1c19]">Kas laci terbuka</h2>
              <p className="text-xs text-[#524344] mt-0.5">
                Dibuka {cashierShift.openedAt ? wibClock(new Date(cashierShift.openedAt)) : '-'} WIB oleh {cashierShift.openedBy || 'Kasir'}.
                {closingReached
                  ? ` Jam tutup ${closeHour} sudah tercapai.`
                  : ` Tutup otomatis dihitung pukul ${closeHour} WIB.`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 xl:min-w-[620px]">
            <div className="rounded-xl bg-[#fcf9f4] px-3 py-2.5 border border-[#ebe8e3]">
              <p className="text-[10px] font-semibold text-[#524344]">Modal awal</p>
              <p className="font-bold text-sm text-[#1c1c19] tabular-nums mt-0.5">{rp(cashierShift.modalAwal)}</p>
            </div>
            <div className="rounded-xl bg-[#fcf9f4] px-3 py-2.5 border border-[#ebe8e3]">
              <p className="text-[10px] font-semibold text-[#524344]">Masuk tunai</p>
              <p className="font-bold text-sm text-[#1c1c19] tabular-nums mt-0.5">{rp(cashierShift.kasMasuk)}</p>
            </div>
            <div className="rounded-xl bg-[#f6f3ee] px-3 py-2.5 border border-[#ebe8e3]">
              <p className="text-[10px] font-semibold text-[#524344]">Seharusnya di laci</p>
              <p className="font-bold text-sm text-[#3d1018] tabular-nums mt-0.5">{rp(expectedDrawer)}</p>
            </div>
            <div className="flex flex-col justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPhysicalInput('');
                  setCloseModalOpen(true);
                }}
                className="h-9 rounded-xl bg-[#3d1018] hover:bg-[#58252c] px-3 text-xs font-bold text-white cursor-pointer transition-colors"
              >
                Tutup Kasir
              </button>
              {closingReached && (
                <span className="text-[10px] font-semibold text-[#994703] text-center">
                  Pukul {closeHour} WIB
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {closeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-cashier-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#ebe8e3] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="close-cashier-title" className="font-serif font-bold text-lg text-[#1c1c19]">
                  Tutup kasir
                </h3>
                <p className="text-xs text-[#524344] mt-1">
                  Hitung uang fisik di laci, lalu cocokkan dengan hasil sistem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                aria-label="Tutup modal"
                className="w-7 h-7 rounded-full bg-[#f0ede9] hover:bg-[#ebe8e3] flex items-center justify-center text-[#524344] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#ebe8e3] bg-[#fcf9f4] p-3 space-y-2 text-xs">
              <div className="flex justify-between text-[#524344]">
                <span>Modal awal</span>
                <span className="font-semibold text-[#1c1c19] tabular-nums">{rp(cashierShift.modalAwal)}</span>
              </div>
              <div className="flex justify-between text-[#524344]">
                <span>Masuk tunai</span>
                <span className="font-semibold text-[#1c1c19] tabular-nums">{rp(cashierShift.kasMasuk)}</span>
              </div>
              <div className="flex justify-between border-t border-[#ebe8e3] pt-2">
                <span className="font-bold text-[#1c1c19]">Seharusnya di laci</span>
                <span className="font-serif font-bold text-lg text-[#3d1018] tabular-nums">{rp(expectedDrawer)}</span>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="physical-cash-input" className="block text-xs font-semibold text-[#524344] mb-1">
                Uang fisik di laci
              </label>
              <div className="flex items-center h-10 rounded-xl border border-[#ebe8e3] bg-white px-3 focus-within:border-[#3d1018]">
                <span className="text-xs font-semibold text-[#524344] mr-1.5">Rp</span>
                <input
                  id="physical-cash-input"
                  type="text"
                  inputMode="numeric"
                  value={formatIdrInput(physicalInput)}
                  onChange={(e) => setPhysicalInput(sanitizeIdrInput(e.target.value))}
                  placeholder="0"
                  autoFocus
                  className="w-full bg-transparent text-sm font-semibold text-[#1c1c19] outline-none tabular-nums"
                />
              </div>
              {liveDifference !== null && (
                <p className={`text-xs font-semibold mt-2 ${liveDifference === 0 ? 'text-[#1b3b22]' : 'text-[#ba1a1a]'}`}>
                  {liveDifference === 0
                    ? 'Uang laci sesuai perhitungan.'
                    : `Selisih ${rp(Math.abs(liveDifference))} ${liveDifference > 0 ? 'lebih' : 'kurang'}.`}
                </p>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="flex-1 h-10 rounded-xl bg-[#f0ede9] hover:bg-[#ebe8e3] text-xs font-semibold text-[#1c1c19] cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCloseShift}
                disabled={!physicalValid}
                className="flex-1 h-10 rounded-xl bg-[#3d1018] hover:bg-[#58252c] disabled:opacity-50 text-xs font-bold text-white cursor-pointer transition-colors"
              >
                Tutup Kasir
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
