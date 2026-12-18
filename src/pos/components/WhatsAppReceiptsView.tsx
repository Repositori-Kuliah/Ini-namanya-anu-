import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { billFromTransaction, buildReceiptData } from '../../lib/receipt';
import {
  loadMonoImage,
  RECEIPT_WIDTH_58MM,
  RECEIPT_WIDTH_80MM,
  shareReceiptPdf,
  type MonoImage,
} from '../../lib/escpos';
import { publicAsset } from '../../lib/publicAsset';
import { canSendReceiptViaWhatsApp, isWhatsAppReceiptPending } from '../../lib/domain';
import { loadSentWhatsAppPaymentIds, markWhatsAppReceiptSent } from '../../lib/whatsappReceiptLog';
import type { TransactionRecord } from '../types';

const LOGO_DOTS_58MM = 96;
const LOGO_DOTS_80MM = 144;

export const WhatsAppReceiptsView: React.FC = () => {
  const { transactions, storeSettings, currentUser, showToast, openReceiptModal } = useApp();
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());
  const [loadingSent, setLoadingSent] = useState(true);
  const [sharingId, setSharingId] = useState<number | null>(null);
  const [logo, setLogo] = useState<MonoImage | null>(null);

  const isOwner = canSendReceiptViaWhatsApp(currentUser?.role);
  const is80mm = storeSettings?.receiptPaperSize === '80mm';
  const receiptWidth = is80mm ? RECEIPT_WIDTH_80MM : RECEIPT_WIDTH_58MM;
  const targetLogoDots = is80mm ? LOGO_DOTS_80MM : LOGO_DOTS_58MM;

  useEffect(() => {
    let alive = true;
    loadSentWhatsAppPaymentIds().then((ids) => {
      if (!alive) return;
      setSentIds(ids);
      setLoadingSent(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    loadMonoImage(publicAsset('/logo-rawon-struk.png'), { targetWidth: targetLogoDots })
      .then((image) => {
        if (alive) setLogo(image);
      })
      .catch(() => {
        /* PDF tetap bisa dibuat tanpa logo. */
      });
    return () => {
      alive = false;
    };
  }, [targetLogoDots]);

  const receiptTransactions = useMemo(() => {
    const paid = transactions.filter(
      (trx) =>
        trx.status === 'Lunas' &&
        typeof trx.paymentId === 'number' &&
        Number.isFinite(trx.paymentId),
    );
    return [
      ...paid.filter((trx) => isWhatsAppReceiptPending(trx.paymentId, sentIds)),
      ...paid.filter((trx) => !isWhatsAppReceiptPending(trx.paymentId, sentIds)),
    ];
  }, [transactions, sentIds]);

  const pendingCount = useMemo(
    () => receiptTransactions.filter((trx) => isWhatsAppReceiptPending(trx.paymentId, sentIds)).length,
    [receiptTransactions, sentIds],
  );

  const handleShare = async (trx: TransactionRecord) => {
    if (!isOwner) {
      showToast('Hanya owner yang dapat mengirim struk via WhatsApp', 'warning');
      return;
    }
    const paymentId = trx.paymentId;
    if (typeof paymentId !== 'number' || sharingId !== null) return;
    const wasSent = sentIds.has(paymentId);

    setSharingId(paymentId);
    try {
      const bill = billFromTransaction(trx);
      const receiptData = buildReceiptData(bill, storeSettings);
      const outcome = await shareReceiptPdf(receiptData, {
        width: receiptWidth,
        logo: logo ?? undefined,
        fileName: `struk-${bill.billNumber}`,
      });
      if (outcome === 'cancelled') return;

      setSentIds((prev) => new Set(prev).add(paymentId));
      void markWhatsAppReceiptSent(paymentId, currentUser?.id);
      if (wasSent) {
        showToast(
          outcome === 'shared' ? 'Struk berhasil dikirim ulang.' : 'PDF struk diunduh ulang.',
          'success',
        );
      } else {
        showToast(
          outcome === 'shared'
            ? 'Struk dibagikan dan ditandai sudah dikirim.'
            : 'PDF struk diunduh dan ditandai sudah dikirim.',
          'success',
        );
      }
    } catch (error) {
      console.warn('Share receipt PDF error:', error);
      showToast('Gagal menyiapkan PDF struk. Coba lagi.', 'warning');
    } finally {
      setSharingId(null);
    }
  };

  if (!isOwner) {
    return (
      <div className="max-w-[1720px] mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-8">
        <div className="max-w-md rounded-2xl border border-[#ebe8e3] bg-white p-6">
          <span className="material-symbols-outlined text-[#3d1018] text-[28px]" aria-hidden="true">lock</span>
          <h1 className="font-serif font-bold text-xl text-[#1c1c19] mt-3">Khusus owner</h1>
          <p className="text-sm text-[#524344] mt-1.5 leading-relaxed">
            Halaman ini hanya bisa dibuka oleh owner outlet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1540px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-10">
      <header className="flex flex-col gap-5 border-b border-[#ebe8e3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#3d1018] leading-tight">
            Kirim struk via WhatsApp
          </h1>
          <p className="text-sm text-[#524344] leading-relaxed mt-2">
            Struk dari pembayaran lunas hari ini yang belum dikirim ke pelanggan. Struk yang sudah dikirim tetap abu-abu dan bisa dikirim ulang.
          </p>
        </div>
        <div className="flex items-end gap-3 shrink-0">
          <span className="font-serif font-bold text-5xl sm:text-6xl leading-none text-[#3d1018] tabular-nums">
            {loadingSent ? '-' : pendingCount}
          </span>
          <div className="pb-0.5 text-xs text-[#524344] leading-snug">
            <span className="block font-semibold text-[#1c1c19]">struk menunggu</span>
            <span>pembayaran hari ini</span>
          </div>
        </div>
      </header>

      <section className="mt-5" aria-label="Daftar struk pembayaran hari ini">
        {loadingSent ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-[#ebe8e3] bg-white overflow-hidden"
          >
            <span className="sr-only">Memuat daftar struk.</span>
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="flex items-center justify-between gap-4 border-b border-dashed border-[#ebe8e3] px-5 py-5 last:border-b-0 motion-safe:animate-pulse motion-reduce:animate-none"
              >
                <div className="flex items-center gap-4 w-full">
                  <div className="h-8 w-20 rounded-lg bg-[#f0ede9]" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3 w-32 rounded bg-[#f0ede9]" />
                    <div className="h-2.5 w-44 rounded bg-[#f6f3ee]" />
                  </div>
                </div>
                <div className="h-9 w-28 rounded-xl bg-[#f0ede9]" />
              </div>
            ))}
          </div>
        ) : receiptTransactions.length === 0 ? (
          <div className="rounded-2xl border border-[#ebe8e3] bg-white px-5 py-12 sm:px-8 sm:py-14 text-center">
            <span className="material-symbols-outlined text-[#1b3b22] text-[32px]" aria-hidden="true">receipt_long</span>
            <h2 className="font-serif font-bold text-xl text-[#1c1c19] mt-3">Belum ada pembayaran lunas</h2>
            <p className="text-sm text-[#524344] max-w-sm mx-auto mt-2 leading-relaxed">
              Struk muncul di sini setelah pembayaran dicatat lunas.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#ebe8e3] bg-white overflow-hidden shadow-[0_1px_0_rgba(61,16,24,0.04)]">
            {pendingCount === 0 && (
              <div className="flex items-center gap-2 border-b border-dashed border-[#d7c2c2] bg-[#f6f3ee] px-5 py-3 text-xs font-semibold text-[#524344]">
                <span className="material-symbols-outlined text-[#1b3b22] text-[17px]" aria-hidden="true">check_circle</span>
                Semua struk hari ini sudah dikirim.
              </div>
            )}
            <ul className="divide-y divide-dashed divide-[#d7c2c2]">
              {receiptTransactions.map((trx) => {
                const paymentId = trx.paymentId as number;
                const bill = billFromTransaction(trx);
                const methodLabel = trx.method === 'Kartu Debit' ? 'Debit' : trx.method;
                const itemCount = bill.itemCount || bill.items.reduce((sum, item) => sum + item.quantity, 0);
                const isSharing = sharingId === paymentId;
                const isSent = !isWhatsAppReceiptPending(paymentId, sentIds);
                const titleColor = isSent ? 'text-[#6b5a5b]' : 'text-[#3d1018]';
                const bodyColor = isSent ? 'text-[#6b5a5b]' : 'text-[#524344]';
                const strongColor = isSent ? 'text-[#524344]' : 'text-[#1c1c19]';
                const accentColor = isSent ? 'text-[#847374]' : 'text-[#994703]';

                return (
                  <li
                    key={trx.id}
                    className={`grid gap-4 px-4 py-5 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6 ${
                      isSent ? 'bg-[#f6f3ee]' : ''
                    }`}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-1">
                      <div className="row-span-2 min-w-[5.5rem]">
                        <span className={`font-serif font-bold text-xl sm:text-2xl leading-tight block ${titleColor}`}>
                          {trx.typeMeja}
                        </span>
                        <span className={`inline-flex items-center gap-1 text-[11px] font-semibold mt-1 ${bodyColor}`}>
                          <span className={`material-symbols-outlined text-[14px] ${accentColor}`} aria-hidden="true">
                            {trx.source === 'QR meja' ? 'qr_code_2' : 'point_of_sale'}
                          </span>
                          {trx.source}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${strongColor}`}>{trx.code}</p>
                        <p className={`text-xs mt-0.5 truncate ${bodyColor}`}>
                          {trx.time} WIB · {bill.customerName || 'Pelanggan'}
                        </p>
                      </div>

                      <div className={`col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${bodyColor}`}>
                        <span>{methodLabel}</span>
                        <span className="text-[#d7c2c2]" aria-hidden="true">|</span>
                        <span>{itemCount} item</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                      <div className="lg:text-right">
                        <p className={`text-[10px] font-semibold ${bodyColor}`}>Total bayar</p>
                        <p className={`font-serif font-bold text-lg sm:text-xl tabular-nums leading-tight ${strongColor}`}>
                          Rp {trx.total.toLocaleString('id-ID')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto lg:ml-3">
                        <button
                          type="button"
                          onClick={() => openReceiptModal(bill)}
                          className={`inline-flex min-h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border active:scale-[0.98] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018] ${
                            isSent
                              ? 'border-[#e5e2dd] bg-transparent hover:bg-white text-[#6b5a5b]'
                              : 'border-[#d7c2c2] bg-white hover:bg-[#f6f3ee] text-[#3d1018]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">receipt_long</span>
                          Lihat struk
                        </button>
                        {isSent ? (
                          <button
                            type="button"
                            onClick={() => void handleShare(trx)}
                            disabled={sharingId !== null}
                            className="inline-flex min-h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#e5e2dd] bg-white hover:bg-[#fcf9f4] active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait px-4 py-2 text-xs font-bold text-[#524344] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d1018]"
                          >
                            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                              {isSharing ? 'hourglass_top' : 'refresh'}
                            </span>
                            {isSharing ? 'Menyiapkan PDF...' : 'Kirim ulang PDF'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleShare(trx)}
                            disabled={sharingId !== null}
                            className="inline-flex min-h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#1b3b22] hover:bg-[#245230] active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b3b22]"
                          >
                            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                              {isSharing ? 'hourglass_top' : 'share'}
                            </span>
                            {isSharing ? 'Menyiapkan PDF...' : 'Bagikan PDF'}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
