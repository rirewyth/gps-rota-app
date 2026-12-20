import React, { useState } from 'react';
import {
  Activity,
  CloudSun,
  ShieldAlert,
  Radio,
  AlertTriangle,
  Navigation,
  Users,
  CheckCircle2,
  X
} from 'lucide-react';

function parseLogEntry(entry) {
  const raw = String(entry || '');
  const match = raw.match(/^\[(\d{2}:\d{2}:\d{2})\]\s*(.*)$/);
  const time = match ? match[1] : '--:--';
  const message = match ? match[2] : raw;
  const upper = message.toUpperCase();

  if (upper.includes('SOS') || upper.includes('ACİL') || upper.includes('KRİTİK')) {
    return { time, message, type: 'SOS', color: 'text-[#F04438]', dot: 'bg-[#F04438]', badgeBg: 'bg-[#F04438]/15 text-[#F04438]' };
  }
  if (upper.includes('SEVK') || upper.includes('TİM') || upper.includes('EKİP')) {
    return { time, message, type: 'Sevk', color: 'text-[#00D9E8]', dot: 'bg-[#00D9E8]', badgeBg: 'bg-[#00D9E8]/15 text-[#00D9E8]' };
  }
  if (upper.includes('KESİNTİ') || upper.includes('UYARI') || upper.includes('TEHLİKE')) {
    return { time, message, type: 'Uyarı', color: 'text-[#FF5500]', dot: 'bg-[#FF5500]', badgeBg: 'bg-[#FF5500]/15 text-[#FF5500]' };
  }
  return { time, message, type: 'Sistem', color: 'text-[#91A0AE]', dot: 'bg-[#91A0AE]', badgeBg: 'bg-slate-400/10 text-[#91A0AE]' };
}

export default function BottomOperationsStrip({
  logs = [],
  selectedUser = null,
  activeSosCount = 0,
  mappedCount = 0,
  teamsCount = 0
}) {
  const [selectedLog, setSelectedLog] = useState(null);
  const weather = selectedUser?.weather || null;

  const riskLevel =
    activeSosCount > 0 ? 'Kritik' : mappedCount > 0 ? 'Düşük' : 'Beklemede';
  const riskReason =
    activeSosCount > 0
      ? `${activeSosCount} açık SOS çağrısı`
      : mappedCount > 0
      ? 'Tüm ekipler normal telemetride'
      : 'Canlı GPS verisi bekleniyor';
  const riskBadgeClass =
    activeSosCount > 0
      ? 'text-[#F04438] bg-[#F04438]/10 border-[#F04438]/40'
      : mappedCount > 0
      ? 'text-[#16C79A] bg-[#16C79A]/10 border-[#16C79A]/30'
      : 'text-[#91A0AE] bg-[#111B25] border-slate-400/20';

  return (
    <div className="relative h-28 w-full bg-[#070B10] border-t border-slate-400/15 px-3 py-2 grid grid-cols-4 gap-2.5 shrink-0">
      {/* 1. Canlı Olay Akışı */}
      <div className="bg-[#0D141C] border border-slate-400/15 rounded-xl p-2.5 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-1.5 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
            <Activity className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span>Canlı Olay Akışı</span>
          </div>
          <span className="text-[10px] text-[#91A0AE] tabular-nums">{logs.length}</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 text-[10px] pr-1">
          {logs.length === 0 ? (
            <div className="text-[#91A0AE] py-2">Olay kaydı bekleniyor...</div>
          ) : (
            logs
              .slice(-10)
              .reverse()
              .map((entry, idx) => {
                const parsed = parseLogEntry(entry);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedLog(parsed)}
                    className="w-full text-left flex items-center gap-1.5 hover:bg-white/5 rounded px-1 py-0.5 transition-colors cursor-pointer"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${parsed.dot}`} />
                    <span className="text-[#91A0AE] tabular-nums shrink-0">{parsed.time}</span>
                    <span className={`px-1 rounded text-[9px] font-medium shrink-0 ${parsed.badgeBg}`}>
                      {parsed.type}
                    </span>
                    <span className="truncate text-[#EAF0F6]/90">{parsed.message}</span>
                  </button>
                );
              })
          )}
        </div>
      </div>

      {/* 2. Operasyon Özeti */}
      <div className="bg-[#0D141C] border border-slate-400/15 rounded-xl p-2.5 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#EAF0F6] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span>Operasyon Özeti</span>
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00D9E8]/10 text-[#00D9E8] font-medium">
            Canlı
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg py-1 px-1.5">
            <div className="text-[9px] text-[#91A0AE] flex items-center justify-center gap-1">
              <Navigation className="w-2.5 h-2.5 text-[#00D9E8]" /> GPS
            </div>
            <div className="text-xs font-bold text-[#EAF0F6] tabular-nums">{mappedCount}</div>
          </div>
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg py-1 px-1.5">
            <div className="text-[9px] text-[#91A0AE] flex items-center justify-center gap-1">
              <Users className="w-2.5 h-2.5 text-[#00D9E8]" /> Ekip
            </div>
            <div className="text-xs font-bold text-[#EAF0F6] tabular-nums">{teamsCount}</div>
          </div>
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg py-1 px-1.5">
            <div className="text-[9px] text-[#91A0AE] flex items-center justify-center gap-1">
              <AlertTriangle className={`w-2.5 h-2.5 ${activeSosCount > 0 ? 'text-[#FF5500]' : 'text-[#91A0AE]'}`} /> SOS
            </div>
            <div className={`text-xs font-bold tabular-nums ${activeSosCount > 0 ? 'text-[#FF5500]' : 'text-[#EAF0F6]'}`}>
              {activeSosCount}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Meteoroloji Özeti */}
      <div className="bg-[#0D141C] border border-slate-400/15 rounded-xl p-2.5 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
            <CloudSun className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span>Meteoroloji Özeti</span>
          </div>
          {selectedUser?.name && (
            <span className="text-[10px] text-[#91A0AE] truncate max-w-[110px]">
              {selectedUser.name}
            </span>
          )}
        </div>

        {weather ? (
          <div className="flex items-center justify-between">
            <div>
              <div className="text-lg font-bold text-[#EAF0F6] tabular-nums leading-none">
                {weather.temp ?? '--'}°C
              </div>
              <div className="text-[10px] text-[#91A0AE] mt-1">
                {weather.condition || 'Açık'}
              </div>
            </div>
            <div className="text-[10px] text-[#91A0AE] space-y-0.5 text-right tabular-nums">
              <div>Nem: {weather.humidity ?? '--'}%</div>
              <div>Rüzgar: {weather.wind ?? weather.windSpeed ?? '--'} km/s</div>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[#91A0AE] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#91A0AE]" />
            <span>Personel seçildiğinde veri bekleniyor</span>
          </div>
        )}
      </div>

      {/* 4. Genel Risk Seviyesi */}
      <div className="bg-[#0D141C] border border-slate-400/15 rounded-xl p-2.5 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#EAF0F6]">
            <ShieldAlert className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span>Genel Risk Seviyesi</span>
          </div>
          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${riskBadgeClass}`}>
            {riskLevel}
          </span>
        </div>

        <div className="text-[11px] text-[#91A0AE] truncate" title={riskReason}>
          {riskReason}
        </div>
      </div>

      {/* Compact Event Detail Popover */}
      {selectedLog && (
        <div className="absolute bottom-30 left-3 z-50 w-96 max-w-[calc(100vw-24px)] nexus-glass rounded-xl p-3 text-xs animate-panel-fade">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${selectedLog.badgeBg}`}>
                {selectedLog.type}
              </span>
              <span className="text-[#91A0AE] tabular-nums">{selectedLog.time}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedLog(null)}
              className="p-0.5 rounded text-[#91A0AE] hover:text-[#EAF0F6] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[#EAF0F6] leading-relaxed break-words">{selectedLog.message}</p>
        </div>
      )}
    </div>
  );
}
