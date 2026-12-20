import React from 'react';
import { Compass, Info, Satellite, ShieldAlert } from 'lucide-react';
import { COULOMB_CASES, GNSS_STATIONS } from '../data/scientificData';

export const DeformationPanel: React.FC = () => {
  return (
    <div className="space-y-4">
      {/* Critical Scientific Uncertainty Banner */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-[#FF5500]/50 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#FF5500] shrink-0 mt-0.5" />
        <div className="text-xs text-gray-300 space-y-1">
          <div className="font-semibold text-white text-sm">
            Bilimsel Belirsizlik ve Modelleme Sınırı
          </div>
          <p>
            Faylarda biriken gerilim doğrudan ölçülmüş kesin bir değer değildir. Aşağıdaki
            veriler; <span className="text-[#00FFCC]">GNSS/GPS istasyon hızları</span> (doğrudan
            jeodezik ölçüm) ile <span className="text-[#FF5500]">Coulomb gerilme transferi</span>{' '}
            (matematiksel kabuk modellemesi) çalışmalarını birbirinden ayırarak sunar. Veri
            bulunmayan alanlar tahmini değerlerle doldurulmaz; kırılma zamanı veya deprem
            tahmini yapılmaz.
          </p>
        </div>
      </div>

      {/* GNSS / GPS Stations */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#00FFCC]" />
            GNSS / GPS Kabuk Deformasyon İstasyonları (Avrasya Sabit Referans)
          </h3>
          <span className="text-[11px] px-2 py-0.5 rounded bg-[#00FFCC]/10 text-[#00FFCC] border border-[#00FFCC]/30">
            Doğrudan Jeodezik Ölçüm
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="py-2 pr-3">İstasyon</th>
                <th className="py-2 pr-3">Ağ / Referans</th>
                <th className="py-2 pr-3">Hız (mm/yıl)</th>
                <th className="py-2 pr-3">Yön (Azimut)</th>
                <th className="py-2">Belirsizlik (±)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {GNSS_STATIONS.map((s) => (
                <tr key={s.id} className="hover:bg-white/5">
                  <td className="py-2 pr-3 font-medium text-white">{s.name}</td>
                  <td className="py-2 pr-3 text-gray-400">{s.network}</td>
                  <td className="py-2 pr-3 text-[#00FFCC] font-mono">{s.speedMmYr.toFixed(1)}</td>
                  <td className="py-2 pr-3 text-gray-300 font-mono">{s.azimuthDeg}°</td>
                  <td className="py-2 text-gray-400 font-mono">±{s.uncertaintyMmYr} mm/yıl</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Copernicus Sentinel-1 InSAR Status */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 flex items-start gap-3">
        <Satellite className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" />
        <div className="text-xs text-gray-300 space-y-1">
          <div className="font-semibold text-white">
            Copernicus Sentinel-1 InSAR & ESA Uydu Deformasyon Katmanı
          </div>
          <p className="text-gray-400">
            InSAR interferogram ürünleri (LOS yer değiştirme haritaları) yüksek hacimli GeoTIFF
            işleme gerektirdiğinden, canlı uydu akışı için sunucu tarafı Copernicus Data Space
            Ecosystem API entegrasyonu beklenmektedir. Mevcut arayüzde yalnızca hakemli bilimsel
            yayınlarla doğrulanan vaka özetleri gösterilmektedir.
          </p>
        </div>
      </div>

      {/* Coulomb Stress Modeling */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {COULOMB_CASES.map((c) => (
          <div key={c.id} className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#FF5500]">{c.date}</span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#FF5500]/10 text-[#FF5500] border border-[#FF5500]/30">
                Bilimsel Modelleme (Kesin Ölçüm Değil)
              </span>
            </div>
            <h4 className="text-sm font-semibold text-white">{c.eventTitle}</h4>
            <p className="text-xs text-gray-300">{c.summary}</p>
            <div className="text-xs text-gray-400">
              <strong className="text-gray-200">Hedef Fay:</strong> {c.targetFault}
            </div>
            <div className="text-xs text-gray-400">
              <strong className="text-gray-200">Modellenen Değişim:</strong>{' '}
              <span className="text-[#00FFCC]">{c.modeledStressChangeBar}</span>
            </div>
            <div className="p-2 rounded bg-[#0B0D10] border border-gray-800 text-[11px] text-gray-400 flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
              <span>{c.uncertaintyNote}</span>
            </div>
            <div className="text-[11px] text-gray-500">Kaynak: {c.reference}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
