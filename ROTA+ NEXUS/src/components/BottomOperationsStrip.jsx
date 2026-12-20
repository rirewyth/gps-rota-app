import React from 'react';
import { Activity, CloudSun, ShieldAlert, Radio } from 'lucide-react';

export default function BottomOperationsStrip({
  logs = [],
  selectedUser = null,
  activeSosCount = 0,
  mappedCount = 0,
  teamsCount = 0,
}) {
  const weather = selectedUser?.weather || null;
  const riskLevel =
    activeSosCount > 0 ? 'Kritik' : mappedCount > 0 ? 'Düşük' : 'Beklemede';
  const riskColor =
    activeSosCount > 0
      ? 'text-[#F04438] border-[#F04438]/40'
      : mappedCount > 0
      ? 'text-[#16C79A] border-[#16C79A]/40'
      : 'text-[#91A0AE] border-slate-700';

  return (
    <div className="h-32 w-full bg-[#070B10] border-t border-slate-800/80 px-2.5 py-2 grid grid-cols-4 gap-2.5 shrink-0">
      {/* 1. Canlı Olay Akışı */}
      <div className="bg-[#0D141C] border border-slate-800/80 rounded-xl p-2.5 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
            <Activity className="w-3.5 h-3.5 text-[#FF5500]" />
            <span>Canlı Olay Akışı</span>
          </div>
          <span className="text-[10px] text-[#91A0AE]">{logs.length} kayıt</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 text-[10px] font-mono text-[#91A0AE] custom-scrollbar">
          {logs.slice(-6).reverse().map((l, i) => (
            <div key={i} className="truncate text-[#EAF0F6]/90">
              <span className="text-[#16C79A] mr-1.5">•</span>
              {l}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Operasyon Özeti / Saha Görseli */}
      <div className="bg-gradient-to-br from-[#111B25] to-[#0D141C] border border-slate-800/80 rounded-xl p-3 flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wide text-[#EAF0F6]">
            ROTA<span className="text-[#FF5500]">+</span> NEXUS
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#16C79A]/15 text-[#16C79A] font-medium">
            Canlı Senkron
          </span>
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#EAF0F6]">
            <span className="w-2 h-2 rounded-full bg-[#FF5500]" />
            <span>Saha Operasyonunda</span>
          </div>
          <div className="text-[11px] text-[#91A0AE] mt-0.5">
            {mappedCount} GPS Aktif • {teamsCount} Sevk Edilen Tim
          </div>
        </div>
      </div>

      {/* 3. Meteoroloji Özeti */}
      <div className="bg-[#0D141C] border border-slate-800/80 rounded-xl p-2.5 flex flex-col justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
          <CloudSun className="w-3.5 h-3.5 text-[#F5A623]" />
          <span>Meteoroloji Özeti</span>
        </div>
        {weather ? (
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xl font-bold text-[#EAF0F6]">
                {weather.temp ?? '--'}°C
              </div>
              <div className="text-[10px] text-[#91A0AE]">
                {weather.condition || 'Açık'}
              </div>
            </div>
            <div className="text-[10px] text-[#91A0AE] space-y-0.5 text-right font-mono">
              <div>Nem: {weather.humidity ?? '--'}%</div>
              <div>Rüzgar: {weather.wind ?? '--'} km/s</div>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[#91A0AE] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-slate-500" />
            <span>Personel seçildiğinde veri bekleniyor</span>
          </div>
        )}
      </div>

      {/* 4. Risk Seviyesi */}
      <div className="bg-[#0D141C] border border-slate-800/80 rounded-xl p-2.5 flex flex-col justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
          <ShieldAlert className="w-3.5 h-3.5 text-[#00D9E8]" />
          <span>Risk Seviyesi</span>
        </div>
        <div className="flex items-center justify-between">
          <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${riskColor}`}>
            {riskLevel}
          </div>
          <div className="text-right text-[10px] text-[#91A0AE]">
            <div>Açık SOS: {activeSosCount}</div>
            <div>Saha Durumu: {activeSosCount > 0 ? 'Acil' : 'Normal'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
