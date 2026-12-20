import React, { useState } from 'react';
import {
  Users,
  Search,
  Battery,
  Mountain,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  WifiOff
} from 'lucide-react';
import { soundFx } from '../audio';

export default function OperationsPanel({
  users = [],
  selectedUser = null,
  onSelectUser = () => {},
  onCenterUser = () => {}
}) {
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, CLUBS, LIVE_SOS, ARCHIVE
  const [searchQuery, setSearchQuery] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const freshSosCount = users.filter((u) => u.isFreshSos || u.isTestSos).length;
  const archiveSosCount = users.filter(
    (u) => u.isArchiveSos && !u.isFreshSos && !u.isTestSos
  ).length;
  const activeCount = users.filter(
    (u) => u.hasCoords && u.status !== 'IDLE' && u.status !== 'STANDBY'
  ).length;
  const disconnectedCount = users.filter((u) => !u.hasCoords).length;

  // Filter users based on tab and search
  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.username && u.username.toLowerCase().includes(q)) ||
      (u.team && u.team.toLowerCase().includes(q)) ||
      (u.club && u.club.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (activeTab === 'LIVE_SOS') return Boolean(u.isFreshSos || u.isTestSos);
    if (activeTab === 'ARCHIVE')
      return Boolean(u.isArchiveSos && !u.isFreshSos && !u.isTestSos);
    return true;
  });

  const getStatusInfo = (user) => {
    const isLiveSos = Boolean(user.isFreshSos || user.isTestSos);
    if (isLiveSos) {
      return {
        label: 'SOS',
        dotClass: 'bg-[#F04438]',
        textClass: 'text-[#F04438]'
      };
    }
    if (!user.hasCoords) {
      return {
        label: 'Bağlantı Yok',
        dotClass: 'bg-[#91A0AE]',
        textClass: 'text-[#91A0AE]'
      };
    }
    if (user.status === 'IDLE' || user.status === 'STANDBY') {
      return {
        label: 'Beklemede',
        dotClass: 'bg-[#F5A623]',
        textClass: 'text-[#F5A623]'
      };
    }
    return {
      label: 'Aktif',
      dotClass: 'bg-[#16C79A]',
      textClass: 'text-[#16C79A]'
    };
  };

  const renderUserCard = (user) => {
    const isSelected = selectedUser?.id === user.id;
    const isLiveSos = Boolean(user.isFreshSos || user.isTestSos);
    const status = getStatusInfo(user);
    const batteryVal =
      typeof user.battery === 'number' ? `%${user.battery}` : '—';
    const altOrDist =
      user.altitude !== undefined && user.altitude !== null
        ? `${user.altitude} m`
        : user.hasCoords
        ? 'GPS Aktif'
        : 'Konum Yok';

    return (
      <div
        key={user.id}
        onClick={() => {
          onSelectUser(user);
          if (user.hasCoords && user.coords) {
            onCenterUser(user.coords);
          }
          soundFx.playSelect();
        }}
        className={`group p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
          isLiveSos
            ? 'bg-[#F04438]/10 border-[#F04438]/60 hover:bg-[#F04438]/15'
            : isSelected
            ? 'bg-[#111B25] border-[#FF5500]/60 shadow-sm'
            : 'bg-[#111B25]/70 border-slate-400/12 hover:border-slate-400/30 hover:bg-[#111B25]'
        }`}
      >
        {/* Avatar */}
        <div className="relative shrink-0">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name || 'Personel'}
              className="w-10 h-10 rounded-lg object-cover border border-slate-400/20"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[#0D141C] border border-slate-400/20 flex items-center justify-center text-xs font-bold text-[#EAF0F6]">
              {user.initials || (user.name ? user.name.slice(0, 2).toUpperCase() : 'RT')}
            </div>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111B25] ${status.dotClass}`}
          />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#EAF0F6] truncate">
              {user.name || user.username || 'İsimsiz Personel'}
            </span>
            <span className={`text-[10px] font-medium flex items-center gap-1 shrink-0 ${status.textClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
              {status.label}
            </span>
          </div>

          <div className="text-[11px] text-[#91A0AE] truncate mt-0.5">
            {user.team || user.club || 'Bağımsız Ekip'}
            {user.lastSeenText ? ` • ${user.lastSeenText}` : ''}
          </div>

          <div className="flex items-center justify-between mt-1.5 text-[10px] text-[#91A0AE]">
            <span className="flex items-center gap-1 tabular-nums">
              {user.hasCoords ? (
                <Mountain className="w-3 h-3 text-[#00D9E8]" />
              ) : (
                <WifiOff className="w-3 h-3 text-[#91A0AE]" />
              )}
              {altOrDist}
            </span>
            <span className="flex items-center gap-1 tabular-nums">
              <Battery
                className={`w-3 h-3 ${
                  typeof user.battery === 'number' && user.battery < 25
                    ? 'text-[#F04438]'
                    : 'text-[#16C79A]'
                }`}
              />
              {batteryVal}
            </span>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-[#91A0AE] group-hover:text-[#EAF0F6] shrink-0 transition-colors" />
      </div>
    );
  };

  return (
    <aside className="w-76 xl:w-80 h-full bg-[#0D141C] border-r border-slate-400/15 flex flex-col select-none z-30 shrink-0">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-400/15 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF5500]" />
            <h2 className="text-xs font-bold text-[#EAF0F6] tracking-wider uppercase">
              SAHA EKİPLERİ
            </h2>
          </div>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-md text-[#91A0AE] hover:text-[#EAF0F6] hover:bg-white/5 transition-colors cursor-pointer"
            title={isCollapsed ? 'Listeyi Genişlet' : 'Listeyi Daralt'}
          >
            {isCollapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Summary Counters: Toplam / Aktif / Bağlantısız */}
        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-[#91A0AE]">Toplam</span>
            <span className="font-semibold text-[#EAF0F6] tabular-nums">{users.length}</span>
          </div>
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-[#91A0AE]">Aktif</span>
            <span className="font-semibold text-[#16C79A] tabular-nums">{activeCount}</span>
          </div>
          <div className="bg-[#111B25] border border-slate-400/12 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-[#91A0AE]">Kesik</span>
            <span className="font-semibold text-[#91A0AE] tabular-nums">{disconnectedCount}</span>
          </div>
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Search & Filter Tabs */}
          <div className="p-3 border-b border-slate-400/15 flex flex-col gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#91A0AE]" />
              <input
                type="text"
                placeholder="Ekip veya personel ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#111B25] border border-slate-400/15 rounded-lg text-xs py-2 pl-8 pr-3 text-[#EAF0F6] placeholder-[#91A0AE]/70 focus:outline-none focus:border-[#00D9E8]/60 transition-colors"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 text-[11px]">
              {[
                { id: 'ALL', label: 'Tümü' },
                { id: 'CLUBS', label: 'Kulüp' },
                {
                  id: 'LIVE_SOS',
                  label: freshSosCount > 0 ? `SOS (${freshSosCount})` : 'SOS',
                  isEmergency: freshSosCount > 0
                },
                {
                  id: 'ARCHIVE',
                  label: archiveSosCount > 0 ? `Arşiv (${archiveSosCount})` : 'Arşiv'
                }
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      soundFx.playSelect();
                    }}
                    className={`py-1.5 rounded-lg font-medium transition-colors cursor-pointer truncate px-1 ${
                      isActive
                        ? tab.isEmergency
                          ? 'bg-[#F04438] text-white'
                          : 'bg-[#FF5500] text-white'
                        : tab.isEmergency
                        ? 'bg-[#F04438]/15 text-[#F04438] border border-[#F04438]/30 hover:bg-[#F04438]/25'
                        : 'bg-[#111B25] text-[#91A0AE] border border-slate-400/12 hover:text-[#EAF0F6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personnel Cards List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {filteredUsers.length === 0 ? (
              <div className="text-center py-12 px-4 text-xs text-[#91A0AE]">
                {activeTab === 'LIVE_SOS'
                  ? 'Aktif canlı SOS çağrısı bulunmuyor.'
                  : 'Eşleşen ekip veya personel bulunamadı.'}
              </div>
            ) : activeTab === 'CLUBS' ? (
              Object.entries(
                filteredUsers.reduce((acc, u) => {
                  const clubName =
                    (u.team || u.club || 'Bağımsız Ekipler').trim() ||
                    'Bağımsız Ekipler';
                  if (!acc[clubName]) acc[clubName] = [];
                  acc[clubName].push(u);
                  return acc;
                }, {})
              )
                .sort((a, b) => b[1].length - a[1].length)
                .map(([clubName, clubMembers]) => (
                  <div
                    key={clubName}
                    className="rounded-xl border border-slate-400/15 bg-[#111B25]/50 overflow-hidden"
                  >
                    <div className="px-3 py-2 bg-[#111B25] border-b border-slate-400/12 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#EAF0F6] truncate">
                        {clubName}
                      </span>
                      <span className="text-[10px] font-medium text-[#00D9E8] bg-[#00D9E8]/10 px-1.5 py-0.5 rounded">
                        {clubMembers.length} Üye
                      </span>
                    </div>
                    <div className="p-2 space-y-1.5">
                      {clubMembers.map((user) => renderUserCard(user))}
                    </div>
                  </div>
                ))
            ) : (
              filteredUsers.map((user) => renderUserCard(user))
            )}
          </div>
        </>
      )}
    </aside>
  );
}
