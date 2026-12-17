import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { billFromTransaction, buildReceiptData } from '../../lib/receipt';
import { buildWhatsAppReceiptUrl, RECEIPT_WIDTH_58MM, RECEIPT_WIDTH_80MM } from '../../lib/escpos';
import { canSendReceiptViaWhatsApp, isWhatsAppReceiptPending } from '../../lib/domain';
import { loadSentWhatsAppPaymentIds, markWhatsAppReceiptSent } from '../../lib/whatsappReceiptLog';

export const WhatsAppReceiptsView: React.FC = () => {
  const { transactions, storeSettings, currentUser, showToast, openReceiptModal } = useApp();
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());
  const [loadingSent, setLoadingSent] = useState(true);

  const isOwner = canSendReceiptViaWhatsApp(currentUser?.role);
  const receiptWidth = storeSettings?.receiptPaperSize === '80mm' ? RECEIPT_WIDTH_80MM : RECEIPT_WIDTH_58MM;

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

  const pendingTransactions = useMemo(
    () =>
      transactions.filter(
        (trx) => trx.status === 'Lunas' && isWhatsAppReceiptPending(trx.paymentId, sentIds),
      ),
    [transactions, sentIds],
  );

  const handleSend = (paymentId: number) => {
    if (!isOwner) {
      showToast('Hanya owner yang dapat mengirim struk via WhatsApp', 'warning');
      return;
    }
    setSentIds((prev) => new Set(prev).add(paymentId));
    void markWhatsAppReceiptSent(paymentId, currentUser?.id);
    showToast('Struk ditandai sudah dikirim via WhatsApp', 'success');
  };

  if (!isOwner) {
    return (
      <div className="max-w-[1720px] mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-8">
        <div className="rounded-2xl border border-[#ebe8e3] bg-white p-6 text-center">
          <span className="material-symbols-outlined text-[#ba1a1a] text-[32px]">lock</span>
          <h2 className="font-serif font-bold text-lg text-[#1c1c19] mt-2">Khusus Owner</h2>
          <p className="text-xs text-[#847374] mt-1">Hanya owner yang dapat mengirim struk melalui WhatsApp.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="font-serif font-bold text-xl sm:text-2xl text-[#1c1c19]">Kirim Struk WhatsApp</h1>
          <p className="text-xs text-[#847374] mt-1">
            Daftar pembayaran lunas hari ini yang belum pernah dikirim struknya via WhatsApp.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#1b3b22]/10 px-3 py-1.5 text-[11px] font-bold text-[#1b3b22]">
          <span className="material-symbols-outlined text-[15px]">chat</span>
          {pendingTransactions.length} struk menunggu
        </span>
      </div>

      {loadingSent ? (
        <div className="rounded-2xl border border-[#ebe8e3] bg-white p-8 text-center text-xs text-[#847374]">
          Memuat status pengiriman struk…
        </div>
      ) : pendingTransactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d7c2c2] bg-white p-8 text-center">
          <span className="material-symbols-outlined text-[#1b3b22] text-[36px]">mark_chat_read</span>
          <h2 className="font-serif font-bold text-base text-[#1c1c19] mt-2">Semua struk sudah dikirim</h2>
          <p className="text-xs text-[#847374] mt-1">
            Tidak ada pembayaran lunas yang menunggu pengiriman struk via WhatsApp.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {pendingTransactions.map((trx) => {
            const paymentId = trx.paymentId as number;
            const bill = billFromTransaction(trx);
            const receiptData = buildReceiptData(bill, storeSettings);
            const whatsappUrl = buildWhatsAppReceiptUrl(receiptData, { width: receiptWidth });
            const methodLabel = trx.method === 'Kartu Debit' ? 'Debit' : trx.method;

            return (
              <article key={trx.id} className="rounded-2xl border border-[#ebe8e3] bg-white p-4 shadow-xs flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#1c1c19]">{trx.code}</span>
                      <span className="rounded-full bg-[#f0ede9] px-2 py-0.5 text-[10px] font-semibold text-[#524344]">
                        {methodLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#847374] mt-1 font-mono">{trx.time} WIB • {trx.typeMeja}</p>
                  </div>
                  <span className="material-symbols-outlined text-[#3d1018] text-[22px] shrink-0">receipt_long</span>
                </div>

                <div className="rounded-xl bg-[#fcf9f4] border border-[#ebe8e3] p-3 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide font-bold text-[#847374]">Total Bayar</p>
                    <p className="font-bold text-lg text-[#1c1c19] tabular-nums">
                      Rp {trx.total.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#524344]">{trx.source}</span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openReceiptModal(bill)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#f0ede9] hover:bg-[#ebe8e3] px-3 py-2.5 text-[11px] font-semibold text-[#3d1018] cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
                    Pratinjau
                  </button>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleSend(paymentId)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b3b22] hover:bg-[#245230] px-3 py-2.5 text-[11px] font-bold text-white cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chat</span>
                    Kirim WhatsApp
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
