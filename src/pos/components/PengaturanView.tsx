import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ToggleSwitch } from './ToggleSwitch';
import {
  clampRate,
  normalizeFinancialSettings,
  normalizeOperatingHours,
  normalizeWifiSettings,
  DEFAULT_WIFI_PASSWORD,
  DEFAULT_WIFI_SSID,
} from '../../lib/settings';

type RoundingRule = 'none' | '100' | '500' | '1000';

const ROUNDING_OPTIONS: { value: RoundingRule; label: string }[] = [
  { value: 'none', label: 'Tanpa Pembulatan' },
  { value: '100', label: 'Ke Atas Rp 100' },
  { value: '500', label: 'Terdekat Rp 500' },
  { value: '1000', label: 'Ke Atas Rp 1.000' },
];

export const PengaturanView: React.FC = () => {
  const {
    storeSettings,
    updateStoreSettings,
    showToast,
  } = useApp();

  // --- State Finansial & Pajak Modular ---
  const [enableTaxInput, setEnableTaxInput] = useState(storeSettings.enableTax ?? true);
  const [taxNameInput, setTaxNameInput] = useState(storeSettings.taxName || 'PB1');
  const [taxRateInput, setTaxRateInput] = useState(String(storeSettings.taxRate ?? 10));

  const [enableServiceInput, setEnableServiceInput] = useState(storeSettings.enableServiceCharge ?? true);
  const [serviceNameInput, setServiceNameInput] = useState(storeSettings.serviceChargeName || 'Biaya Layanan');
  const [serviceRateInput, setServiceRateInput] = useState(String(storeSettings.serviceChargeRate ?? 5));

  const [roundingRuleInput, setRoundingRuleInput] = useState<RoundingRule>(storeSettings.roundingRule ?? 'none');

  // Pengaturan Jam Operasional
  const [openHourInput, setOpenHourInput] = useState(storeSettings.openHour || '08:00');
  const [closeHourInput, setCloseHourInput] = useState(storeSettings.closeHour || '22:00');

  // Pengaturan WiFi Tamu Restoran
  const [enableWifiInput, setEnableWifiInput] = useState(storeSettings.enableGuestWifi ?? true);
  const [wifiSsidInput, setWifiSsidInput] = useState(storeSettings.wifiSsid || DEFAULT_WIFI_SSID);
  const [wifiPasswordInput, setWifiPasswordInput] = useState(storeSettings.wifiPassword || DEFAULT_WIFI_PASSWORD);
  const [showWifiPassword, setShowWifiPassword] = useState(false);

  // Sinkronkan form lokal saat storeSettings terhidrasi dari Supabase.
  useEffect(() => {
    setEnableTaxInput(storeSettings.enableTax ?? true);
    setTaxNameInput(storeSettings.taxName ?? '');
    setTaxRateInput(String(storeSettings.taxRate ?? 10));
    setEnableServiceInput(storeSettings.enableServiceCharge ?? true);
    setServiceNameInput(storeSettings.serviceChargeName ?? '');
    setServiceRateInput(String(storeSettings.serviceChargeRate ?? 5));
    setRoundingRuleInput(storeSettings.roundingRule ?? 'none');
    setOpenHourInput(storeSettings.openHour || '08:00');
    setCloseHourInput(storeSettings.closeHour || '22:00');
    setEnableWifiInput(storeSettings.enableGuestWifi ?? true);
    setWifiSsidInput(storeSettings.wifiSsid ?? '');
    setWifiPasswordInput(storeSettings.wifiPassword ?? '');
  }, [
    storeSettings.enableTax,
    storeSettings.taxName,
    storeSettings.taxRate,
    storeSettings.enableServiceCharge,
    storeSettings.serviceChargeName,
    storeSettings.serviceChargeRate,
    storeSettings.roundingRule,
    storeSettings.openHour,
    storeSettings.closeHour,
    storeSettings.enableGuestWifi,
    storeSettings.wifiSsid,
    storeSettings.wifiPassword,
  ]);

  const handleToggleForceClose = () => {
    const next = !storeSettings.forceClose;
    if (next && !window.confirm('Tutup restoran sementara? Pesanan baru akan dinonaktifkan sampai dibuka kembali.')) {
      return;
    }
    updateStoreSettings({ forceClose: next });
    showToast(`Status outlet: ${next ? 'Tutup Sementara' : 'Buka Normal'}`, next ? 'warning' : 'success');
  };

  const handleSaveFinancials = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeFinancialSettings({
      enableTax: enableTaxInput,
      taxName: taxNameInput,
      taxRate: taxRateInput,
      enableServiceCharge: enableServiceInput,
      serviceChargeName: serviceNameInput,
      serviceChargeRate: serviceRateInput,
      roundingRule: roundingRuleInput,
    });

    setTaxNameInput(normalized.taxName ?? '');
    setTaxRateInput(String(normalized.taxRate ?? 0));
    setServiceNameInput(normalized.serviceChargeName ?? '');
    setServiceRateInput(String(normalized.serviceChargeRate ?? 0));
    setRoundingRuleInput(normalized.roundingRule ?? 'none');

    updateStoreSettings({
      enableTax: normalized.enableTax,
      taxName: normalized.taxName,
      taxRate: normalized.taxRate,
      enableServiceCharge: normalized.enableServiceCharge,
      serviceChargeName: normalized.serviceChargeName,
      serviceChargeRate: normalized.serviceChargeRate,
      roundingRule: normalized.roundingRule,
    });
    showToast('Pengaturan Pajak & Biaya Layanan berhasil disimpan', 'success');
  };

  const handleSaveOperatingHours = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeOperatingHours(openHourInput, closeHourInput);
    if (!normalized.valid) {
      showToast('Jam operasional tidak valid. Pastikan format HH:MM dan jam buka lebih awal dari jam tutup.', 'error');
      return;
    }
    setOpenHourInput(normalized.openHour);
    setCloseHourInput(normalized.closeHour);
    updateStoreSettings({ openHour: normalized.openHour, closeHour: normalized.closeHour });
    showToast('Jam operasional berhasil disimpan', 'success');
  };

  const handleToggleWifi = () => {
    const next = !enableWifiInput;
    setEnableWifiInput(next);
    updateStoreSettings({ enableGuestWifi: next });
    showToast(`WiFi tamu restoran ${next ? 'diaktifkan' : 'dinonaktifkan (disembunyikan dari pelanggan)'}`, 'info');
  };

  const handleSaveWifi = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeWifiSettings({
      enableGuestWifi: enableWifiInput,
      wifiSsid: wifiSsidInput,
      wifiPassword: wifiPasswordInput,
    });
    setWifiSsidInput(normalized.wifiSsid ?? DEFAULT_WIFI_SSID);
    setWifiPasswordInput(normalized.wifiPassword ?? DEFAULT_WIFI_PASSWORD);
    updateStoreSettings({
      enableGuestWifi: normalized.enableGuestWifi,
      wifiSsid: normalized.wifiSsid,
      wifiPassword: normalized.wifiPassword,
    });
    showToast('Pengaturan WiFi Tamu Restoran berhasil disimpan', 'success');
  };

  return (
    <div className="flex flex-col w-full pb-4 md:pb-8 max-w-[1540px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 space-y-6">

      {/* ================= MODUL 1: TUTUP RESTORAN ================= */}
      <div className="bg-white p-5 rounded-2xl border border-[#ebe8e3] shadow-xs">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-sm text-[#1c1c19]">Tutup Restoran</h2>
            <p className="text-[11px] text-[#524344] mt-0.5">
              {storeSettings.forceClose
                ? 'Restoran sedang ditutup sementara (pesanan baru dinonaktifkan)'
                : 'Restoran buka normal dan menerima pesanan'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className={`text-xs font-bold ${storeSettings.forceClose ? 'text-[#ba1a1a]' : 'text-[#1c602a]'}`}>
              {storeSettings.forceClose ? 'Tutup' : 'Buka'}
            </span>
            <ToggleSwitch
              checked={storeSettings.forceClose}
              onToggle={handleToggleForceClose}
              label="Tutup Restoran Sementara"
              activeColorClass="bg-[#ba1a1a]"
              title={storeSettings.forceClose ? 'Buka kembali outlet' : 'Tutup sementara outlet'}
            />
          </div>
        </div>
      </div>

      {/* ================= BARIS 2: PAJAK & BIAYA LAYANAN ================= */}
      <div className="bg-white p-5 rounded-2xl border border-[#ebe8e3] shadow-xs space-y-4">
        {/* Header Modul Finansial */}
        <div className="pb-3 border-b border-[#ebe8e3]">
          <h2 className="font-bold text-sm text-[#1c1c19]">Pajak &amp; Biaya Layanan</h2>
          <p className="text-[11px] text-[#524344]">
            Atur persentase PB1/PPN dan biaya layanan restoran.
          </p>
        </div>

        <form onSubmit={handleSaveFinancials} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Kartu Pajak Restoran (PB1 / PPN) */}
            <div className="p-4 rounded-xl bg-[#fcf9f4] border border-[#ebe8e3] flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 pr-1">
                  <span className="font-bold text-xs text-[#1c1c19] block truncate">
                    Pajak Restoran (PB1 / PPN)
                  </span>
                </div>
                <ToggleSwitch
                  checked={enableTaxInput}
                  onToggle={() => setEnableTaxInput(!enableTaxInput)}
                  label="Aktifkan Pajak Restoran"
                />
              </div>

              {/* Input Label & Tarif */}
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-opacity ${!enableTaxInput ? 'opacity-40 pointer-events-none' : ''}`}>
                <div>
                  <label htmlFor="tax-label-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                    Label Nama Pajak
                  </label>
                  <input
                    id="tax-label-input"
                    type="text"
                    disabled={!enableTaxInput}
                    value={taxNameInput}
                    onChange={(e) => setTaxNameInput(e.target.value)}
                    placeholder="Contoh: PB1"
                    className="w-full px-3 py-1.5 bg-white border border-[#ebe8e3] rounded-lg text-xs font-semibold text-[#1c1c19] outline-none focus:border-[#3d1018]"
                  />
                </div>
                <div>
                  <label htmlFor="tax-rate-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                    Tarif Pajak (%)
                  </label>
                  <input
                    id="tax-rate-input"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    disabled={!enableTaxInput}
                    value={taxRateInput}
                    onChange={(e) => setTaxRateInput(e.target.value)}
                    onBlur={() => setTaxRateInput(String(clampRate(taxRateInput, 10)))}
                    className="w-full px-3 py-1.5 bg-white border border-[#ebe8e3] rounded-lg text-xs font-bold text-[#1c1c19] outline-none focus:border-[#3d1018]"
                  />
                </div>
              </div>
            </div>

            {/* Kartu Biaya Layanan (Service Charge) */}
            <div className="p-4 rounded-xl bg-[#fcf9f4] border border-[#ebe8e3] flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 pr-1">
                  <span className="font-bold text-xs text-[#1c1c19] block truncate">
                    Biaya Layanan (Service Charge)
                  </span>
                </div>
                <ToggleSwitch
                  checked={enableServiceInput}
                  onToggle={() => setEnableServiceInput(!enableServiceInput)}
                  label="Aktifkan Biaya Layanan"
                />
              </div>

              {/* Input Label & Tarif Layanan */}
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-opacity ${!enableServiceInput ? 'opacity-40 pointer-events-none' : ''}`}>
                <div>
                  <label htmlFor="service-label-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                    Label Biaya Layanan
                  </label>
                  <input
                    id="service-label-input"
                    type="text"
                    disabled={!enableServiceInput}
                    value={serviceNameInput}
                    onChange={(e) => setServiceNameInput(e.target.value)}
                    placeholder="Contoh: Biaya Layanan"
                    className="w-full px-3 py-1.5 bg-white border border-[#ebe8e3] rounded-lg text-xs font-semibold text-[#1c1c19] outline-none focus:border-[#3d1018]"
                  />
                </div>
                <div>
                  <label htmlFor="service-rate-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                    Tarif Layanan (%)
                  </label>
                  <input
                    id="service-rate-input"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    disabled={!enableServiceInput}
                    value={serviceRateInput}
                    onChange={(e) => setServiceRateInput(e.target.value)}
                    onBlur={() => setServiceRateInput(String(clampRate(serviceRateInput, 5)))}
                    className="w-full px-3 py-1.5 bg-white border border-[#ebe8e3] rounded-lg text-xs font-bold text-[#1c1c19] outline-none focus:border-[#3d1018]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Aturan Pembulatan */}
          <div className="pt-1">
            <span className="text-[10px] font-bold text-[#847374] uppercase block mb-1.5">
              Aturan Pembulatan Total
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ROUNDING_OPTIONS.map((option) => {
                const active = roundingRuleInput === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setRoundingRuleInput(option.value)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#3d1018] text-white border-[#3d1018] shadow-xs'
                        : 'bg-[#fcf9f4] text-[#524344] border-[#ebe8e3] hover:bg-[#f0ede9]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tombol Simpan Finansial */}
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 bg-[#3d1018] hover:bg-[#58252c] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center"
            >
              <span>Simpan Pengaturan Finansial</span>
            </button>
          </div>
        </form>
      </div>

      {/* ================= BARIS 3: JAM OPERASIONAL & FITUR ================= */}
      <div className="space-y-4">
        <div className="pb-2 border-b border-[#ebe8e3]">
          <h2 className="font-bold text-sm text-[#1c1c19]">
            Layanan &amp; Fitur Restoran
          </h2>
        </div>

        {/* Modul: Jam Operasional */}
        <div className="bg-white p-5 rounded-2xl border border-[#ebe8e3] shadow-xs">
          <form onSubmit={handleSaveOperatingHours} className="space-y-3 sm:space-y-0 sm:flex sm:items-end sm:justify-between sm:gap-4">
            <div>
              <h3 className="font-bold text-sm text-[#1c1c19]">Jam Operasional</h3>
              <p className="text-[11px] text-[#524344]">Dipakai dashboard dan laporan untuk menghitung operasional.</p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="open-hour-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                  Jam Buka
                </label>
                <input
                  id="open-hour-input"
                  type="time"
                  value={openHourInput}
                  onChange={(e) => setOpenHourInput(e.target.value)}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-[#ebe8e3] bg-white focus:outline-none focus:border-[#3d1018]"
                />
              </div>
              <div>
                <label htmlFor="close-hour-input" className="text-[10px] font-bold text-[#847374] uppercase block mb-1">
                  Jam Tutup
                </label>
                <input
                  id="close-hour-input"
                  type="time"
                  value={closeHourInput}
                  onChange={(e) => setCloseHourInput(e.target.value)}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-[#ebe8e3] bg-white focus:outline-none focus:border-[#3d1018]"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#3d1018] hover:bg-[#58252c] text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center"
              >
                <span>Simpan Jam</span>
              </button>
            </div>
          </form>
        </div>

        {/* Modul: Suara, KDS, Stok */}
        <div className="bg-white p-5 rounded-2xl border border-[#ebe8e3] shadow-xs divide-y divide-[#ebe8e3]">
          <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div>
              <h3 className="font-bold text-xs text-[#1c1c19]">Suara Notifikasi</h3>
              <p className="text-[11px] text-[#524344]">Bunyi ding saat pesanan baru atau panggilan pelanggan masuk.</p>
            </div>
            <ToggleSwitch
              checked={storeSettings.soundEnabled}
              onToggle={() => updateStoreSettings({ soundEnabled: !storeSettings.soundEnabled })}
              label="Aktifkan Suara Notifikasi"
            />
          </div>
          <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div>
              <h3 className="font-bold text-xs text-[#1c1c19]">Layar Dapur (KDS)</h3>
              <p className="text-[11px] text-[#524344]">Tampilkan modul Kitchen Display System untuk staf dapur.</p>
            </div>
            <ToggleSwitch
              checked={storeSettings.enableKitchenDisplay ?? storeSettings.kdsEnabled ?? false}
              onToggle={() => updateStoreSettings({ enableKitchenDisplay: !(storeSettings.enableKitchenDisplay ?? storeSettings.kdsEnabled ?? false) })}
              label="Aktifkan Layar Dapur (KDS)"
            />
          </div>
          <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div>
              <h3 className="font-bold text-xs text-[#1c1c19]">Potong Stok Otomatis</h3>
              <p className="text-[11px] text-[#524344]">Kurangi stok bahan baku otomatis setiap pesanan dibayar.</p>
            </div>
            <ToggleSwitch
              checked={storeSettings.enableInventoryTracking ?? storeSettings.autoInventoryDeduction ?? false}
              onToggle={() => updateStoreSettings({ enableInventoryTracking: !(storeSettings.enableInventoryTracking ?? storeSettings.autoInventoryDeduction ?? false) })}
              label="Aktifkan Potong Stok Otomatis"
            />
          </div>
        </div>

        {/* Modul 3: WiFi Tamu Restoran */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#ebe8e3] shadow-xs">
          <form onSubmit={handleSaveWifi} className="space-y-3 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-[#1c1c19]">WiFi Tamu Restoran</h3>
                <p className="text-[11px] text-[#524344]">Koneksi internet untuk pelanggan di meja</p>
              </div>

              {/* Toggle di mobile (berdampingan di sebelah kanan header) */}
              <div className="lg:hidden">
                <ToggleSwitch
                  checked={enableWifiInput}
                  onToggle={handleToggleWifi}
                  label="Toggle WiFi Tamu"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
              {/* Toggle di Desktop */}
              <div className="hidden lg:flex items-center">
                <ToggleSwitch
                  checked={enableWifiInput}
                  onToggle={handleToggleWifi}
                  label="Toggle WiFi Tamu"
                  title={enableWifiInput ? 'Klik untuk menonaktifkan WiFi tamu' : 'Klik untuk mengaktifkan WiFi tamu'}
                />
              </div>

              <div className={`flex flex-col sm:flex-row items-center gap-2 transition-opacity ${!enableWifiInput ? 'opacity-40 pointer-events-none' : ''}`}>
                <div className="w-full sm:w-44">
                  <label htmlFor="wifi-ssid-input" className="sr-only">Nama / SSID WiFi</label>
                  <input
                    id="wifi-ssid-input"
                    type="text"
                    disabled={!enableWifiInput}
                    value={wifiSsidInput}
                    onChange={(e) => setWifiSsidInput(e.target.value)}
                    placeholder="Nama / SSID WiFi"
                    aria-label="Nama / SSID WiFi"
                    className="w-full h-9 px-3 text-xs font-medium rounded-lg border border-[#ebe8e3] bg-white focus:outline-none focus:border-[#3d1018]"
                  />
                </div>
                <div className="w-full sm:w-44 relative">
                  <label htmlFor="wifi-password-input" className="sr-only">Kata Sandi WiFi</label>
                  <input
                    id="wifi-password-input"
                    type={showWifiPassword ? 'text' : 'password'}
                    disabled={!enableWifiInput}
                    value={wifiPasswordInput}
                    onChange={(e) => setWifiPasswordInput(e.target.value)}
                    placeholder="Kata Sandi WiFi"
                    aria-label="Kata Sandi WiFi"
                    className="w-full h-9 pl-3 pr-16 text-xs font-mono font-medium rounded-lg border border-[#ebe8e3] bg-white focus:outline-none focus:border-[#3d1018]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWifiPassword((prev) => !prev)}
                    aria-label={showWifiPassword ? 'Sembunyikan kata sandi WiFi' : 'Tampilkan kata sandi WiFi'}
                    aria-pressed={showWifiPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-1 text-[10px] font-bold text-[#3d1018] hover:text-[#58252c] cursor-pointer"
                  >
                    {showWifiPassword ? 'Sembunyikan' : 'Lihat'}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={!enableWifiInput}
                  className="w-full sm:w-auto h-9 px-4 rounded-xl bg-[#3d1018] hover:bg-[#58252c] text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center"
                >
                  <span>Simpan WiFi</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* ================= MODUL 4: PRINTER TERMAL ================= */}
      <div className="bg-white p-5 rounded-2xl border border-[#ebe8e3] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-sm text-[#1c1c19]">Ukuran Kertas Printer Termal</h2>
            <p className="text-[11px] text-[#524344] mt-0.5">
              Pilih lebar kertas struk kasir sesuai printer termal yang digunakan (58mm atau 80mm).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(['58mm', '80mm'] as const).map((size) => {
              const active = (storeSettings.receiptPaperSize ?? '58mm') === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    updateStoreSettings({ receiptPaperSize: size });
                    showToast(`Ukuran kertas printer diatur ke ${size}`, 'success');
                  }}
                  aria-pressed={active}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#3d1018] text-white border-[#3d1018] shadow-xs'
                      : 'bg-[#fcf9f4] text-[#524344] border-[#ebe8e3] hover:bg-[#f0ede9]'
                  }`}
                >
                  {size} ({size === '58mm' ? '32 kolom' : '48 kolom'})
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};