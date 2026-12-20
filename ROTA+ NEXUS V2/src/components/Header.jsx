import React, { useState, useEffect } from 'react';
import {
  Radio,
  Volume2,
  VolumeX,
  AlertTriangle,
  Users,
  MapPin,
  ShieldCheck,
  ClipboardList,
  Send,
  Wifi,
  Navigation,
  UserCircle2,
  Clock
} from 'lucide-react';

export default function Header({
  users = [],
  freshSosCount = 0,
  dbStatus = { status: 'LIVE', message: '' },
  isMuted = true,
  onToggleMute = () => {},
  onCenterSos = () => {},
  onOpenDispatchLog = () => {},
  onOpenTeamMessage = () => {},
  onOpenReports = () => {},
  reportsCount = 0,
  onOpenPinModal = () => {},
  pinsCount = 0,
  onOpenRadio = () => {},
  dispatchedTeamsCount = 0,
  authUser = null,
  isFirebaseAdmin = false,
  onOpenAdminLogin = () => {}
}) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = time.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const timeStr = time.toLocaleTimeString('tr-TR', { hour12: false });
  const mappedCount = users.filter((u) => u.hasCoords).length;
  const openIncidents = freshSosCount + reportsCount;

  const isDbLive = dbStatus?.status === 'LIVE' || dbStatus?.status === 'CONNECTED';

  return (
    <header className="relative z-50 h-13 bg-[#0D141C] border-b border-slate-400/15 px-4 flex items-center justify-between gap-4 select-none shrink-0">
      {/* LEFT: BRAND & MODE */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-base font-extrabold tracking-tight text-[#EAF0F6]">
            ROTA<span className="text-[#FF5500]">+</span>
          </span>
          <span className="text-sm font-semibold tracking-widest text-[#91A0AE]">
            NEXUS
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-slate-400/15">
          <span className="w-2 h-2 rounded-full bg-[#16C79A]" />
          <span className="text-xs font-medium text-[#EAF0F6]">Komuta Merkezi</span>
        </div>
      </div>

      {/* CENTER: REAL-TIME TELEMETRY & STATUS INDICATORS */}
      <div className="hidden lg:flex items-center gap-5 text-xs">
        <div className="flex items-center gap-1.5">
          <Wifi className={`w-3.5 h-3.5 ${isDbLive ? 'text-[#16C79A]' : 'text-[#F5A623]'}`} />
          <span className="text-[#91A0AE]">Firebase Bağlantı:</span>
          <span className={`font-medium ${isDbLive ? 'text-[#16C79A]' : 'text-[#F5A623]'}`}>
            {isDbLive ? 'Aktif' : 'Bağlanıyor'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-[#00D9E8]" />
          <span className="text-[#91A0AE]">GPS Telemetri:</span>
          <span className="font-semibold text-[#EAF0F6] tabular-nums">{mappedCount}</span>
        </div>

        <button
          onClick={freshSosCount > 0 ? onCenterSos : onOpenReports}
          className="flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
          title="Açık Olayları ve İhbarları Görüntüle"
        >
          <AlertTriangle
            className={`w-3.5 h-3.5 ${
              openIncidents > 0 ? 'text-[#F04438]' : 'text-[#91A0AE]'
            }`}
          />
          <span className="text-[#91A0AE]">Açık Olay:</span>
          <span
            className={`font-semibold tabular-nums ${
              openIncidents > 0 ? 'text-[#F04438]' : 'text-[#EAF0F6]'
            }`}
          >
            {openIncidents}
          </span>
        </button>

        <button
          onClick={onOpenDispatchLog}
          className="flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
          title="Aktif Sevk Edilen Ekipler"
        >
          <Users className="w-3.5 h-3.5 text-[#FF5500]" />
          <span className="text-[#91A0AE]">Aktif Ekip:</span>
          <span className="font-semibold text-[#EAF0F6] tabular-nums">{dispatchedTeamsCount}</span>
        </button>
      </div>

      {/* RIGHT: COMPACT ACTION TOOLS, OPERATOR PROFILE & CLOCK */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Quick Command Actions */}
        <div className="hidden md:flex items-center gap-1 bg-[#111B25] border border-slate-400/15 rounded-lg p-0.5">
          <button
            onClick={onOpenReports}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 flex items-center gap-1 transition-colors cursor-pointer"
            title="Afet / Olay İhbarları"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#F5A623]" />
            <span className="hidden xl:inline">İhbar</span>
            {reportsCount > 0 && (
              <span className="text-[10px] px-1 rounded bg-[#F5A623]/15 text-[#F5A623] font-semibold">
                {reportsCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenPinModal}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 flex items-center gap-1 transition-colors cursor-pointer"
            title="Haritaya Pin Ekle"
          >
            <MapPin className="w-3.5 h-3.5 text-[#FF5500]" />
            <span className="hidden xl:inline">Pin</span>
            {pinsCount > 0 && (
              <span className="text-[10px] px-1 rounded bg-[#FF5500]/15 text-[#FF5500] font-semibold">
                {pinsCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenRadio}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 flex items-center gap-1 transition-colors cursor-pointer"
            title="Komuta Telsizi (PTT)"
          >
            <Radio className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span className="hidden xl:inline">Telsiz</span>
          </button>

          <button
            onClick={onOpenTeamMessage}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 flex items-center gap-1 transition-colors cursor-pointer"
            title="Ekibe Mesaj Gönder"
          >
            <Send className="w-3.5 h-3.5 text-[#91A0AE]" />
            <span className="hidden xl:inline">Mesaj</span>
          </button>

          <button
            onClick={onOpenDispatchLog}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 flex items-center gap-1 transition-colors cursor-pointer"
            title="Harekat Görev Günlüğü & Sevk"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#00D9E8]" />
            <span className="hidden xl:inline">Sevk</span>
          </button>
        </div>

        {/* Audio Siren Toggle */}
        <button
          onClick={onToggleMute}
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
            !isMuted
              ? 'bg-[#F04438]/15 border-[#F04438]/40 text-[#F04438]'
              : 'bg-[#111B25] border-slate-400/15 text-[#91A0AE] hover:text-[#EAF0F6]'
          }`}
          title={isMuted ? 'Siren Sesini Aç' : 'Siren Sesini Kapat'}
        >
          {!isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Operator Profile */}
        <button
          onClick={onOpenAdminLogin}
          className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#111B25] border border-slate-400/15 hover:border-slate-400/30 transition-colors cursor-pointer"
          title={
            authUser && !authUser.isAnonymous
              ? `Aktif Komuta: ${authUser.email || 'Admin'}`
              : 'Yetkili Operatör / Admin Girişi'
          }
        >
          <UserCircle2
            className={`w-4 h-4 ${
              authUser && !authUser.isAnonymous ? 'text-[#16C79A]' : 'text-[#91A0AE]'
            }`}
          />
          <span className="text-xs font-medium text-[#EAF0F6] hidden sm:inline">
            {authUser && !authUser.isAnonymous
              ? isFirebaseAdmin
                ? 'Admin'
                : 'Operatör'
              : 'Operatör'}
          </span>
        </button>

        {/* Date & Time */}
        <div className="hidden sm:flex flex-col items-end leading-tight pl-2 border-l border-slate-400/15">
          <span className="text-[10px] text-[#91A0AE] tabular-nums">{dateStr}</span>
          <span className="text-xs font-semibold text-[#EAF0F6] tabular-nums flex items-center gap-1">
            {timeStr}
            <Clock className="w-3 h-3 text-[#91A0AE]" />
          </span>
        </div>
      </div>
    </header>
  );
}
