import React, { useMemo } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import type { AlertCriteria, EarthquakeEvent, RegionFilter } from '../types/seismic';
import { haversineKm, isInRegion } from '../services/seismicApi';

interface AlertSystemPanelProps {
  criteria: AlertCriteria;
  onChange: (next: AlertCriteria) => void;
  events: EarthquakeEvent[];
  onSelectEvent: (ev: EarthquakeEvent) => void;
}

export const AlertSystemPanel: React.FC<AlertSystemPanelProps> = ({
  criteria,
  onChange,
  events,
  onSelectEvent,
}) => {
  const matched = useMemo(() => {
    if (!criteria.enabled) return [];
    return events.filter((ev) => {
      if (ev.mag < criteria.minMagnitude) return false;
      if (!isInRegion(ev.lat, ev.lon, criteria.region)) return false;
      if (criteria.useRadius) {
        const dist = haversineKm(criteria.centerLat, criteria.centerLon, ev.lat, ev.lon);
        if (dist > criteria.radiusKm) return false;
      }
      return true;
    });
  }, [criteria, events]);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#FF5500]" />
            Kişiselleştirilmiş Sismik Bildirim Kriterleri
          </h3>
          <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={criteria.enabled}
              onChange={(e) => onChange({ ...criteria, enabled: e.target.checked })}
              className="accent-[#FF5500]"
            />
            Bildirim İzleme Aktif
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-gray-400 mb-1">Minimum Büyüklük</label>
            <select
              value={criteria.minMagnitude}
              onChange={(e) => onChange({ ...criteria, minMagnitude: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D10] border border-gray-700 text-white"
            >
              <option value={3.0}>3.0 ve üzeri</option>
              <option value={4.0}>4.0 ve üzeri</option>
              <option value={5.0}>5.0 ve üzeri</option>
              <option value={6.0}>6.0 ve üzeri</option>
            </select>
          </div>

          <div>
            <label className="block text-gray-400 mb-1">Bölge Filtresi</label>
            <select
              value={criteria.region}
              onChange={(e) => onChange({ ...criteria, region: e.target.value as RegionFilter })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D10] border border-gray-700 text-white"
            >
              <option value="all">Dünya Geneli</option>
              <option value="turkey">Türkiye Geneli</option>
              <option value="marmara">Marmara Bölgesi</option>
              <option value="ege">Ege Bölgesi</option>
              <option value="dogu_anadolu">Doğu Anadolu</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-2 text-gray-400 mb-1 cursor-pointer">
              <input
                type="checkbox"
                checked={criteria.useRadius}
                onChange={(e) => onChange({ ...criteria, useRadius: e.target.checked })}
                className="accent-[#00FFCC]"
              />
              Yarıçap Filtresi (km)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                disabled={!criteria.useRadius}
                value={criteria.radiusKm}
                onChange={(e) => onChange({ ...criteria, radiusKm: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D10] border border-gray-700 text-white disabled:opacity-40"
                placeholder="Yarıçap (km)"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Matched Alerts */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-2">
        <div className="text-xs font-semibold text-gray-300 flex items-center justify-between">
          <span>Kriterlere Uyan Canlı Depremler ({matched.length})</span>
          <span className="text-[11px] text-[#00FFCC] flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Anlık Eşleştirme
          </span>
        </div>
        {matched.length === 0 ? (
          <div className="text-xs text-gray-500 py-4 text-center">
            Seçili kriterlere uyan deprem kaydı bulunamadı.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {matched.slice(0, 30).map((ev) => (
              <button
                key={ev.id}
                onClick={() => onSelectEvent(ev)}
                className="w-full text-left p-2.5 rounded-lg bg-[#0B0D10] border border-gray-800 hover:border-[#FF5500]/60 flex items-center justify-between transition"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{ev.place}</div>
                  <div className="text-[11px] text-gray-400">
                    Derinlik: {ev.depthKm.toFixed(1)} km • Kaynak: {ev.mergedSources.join(' + ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono text-[#FF5500]">
                    M {ev.mag.toFixed(1)}
                  </div>
                  <div className="text-[10px] text-gray-500">
                    {new Date(ev.time).toLocaleString('tr-TR')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
