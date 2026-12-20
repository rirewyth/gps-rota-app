import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Header from './components/Header';
import TacticalMap from './components/TacticalMap';
import OperationsPanel from './components/OperationsPanel';
import TacticalCockpit from './components/TacticalCockpit';
import BottomOperationsStrip from './components/BottomOperationsStrip';
import SosAlertBanner from './components/SosAlertBanner';
import UavThermalOverlay from './components/UavThermalOverlay';
import MissionBriefingModal from './components/MissionBriefingModal';
import TimelineReplayBar from './components/TimelineReplayBar';
import DispatchMissionLog, { INITIAL_TEAMS, INITIAL_STORYLINE } from './components/DispatchMissionLog';
import TaskboardPanel from './components/TaskboardPanel';
import TeamMessageModal from './components/TeamMessageModal';
import ReportsModal from './components/ReportsModal';
import PinModal from './components/PinModal';
import NexusRadioModal from './components/NexusRadioModal';
import AdminLoginModal from './components/AdminLoginModal';
import {
  subscribeToFirebaseUsers,
  subscribeToFirebaseReports,
  subscribeToNexusPins,
  subscribeToTeams,
  subscribeToAuthState,
  subscribeToTaskboard,
  addTaskboardNote,
  toggleTaskboardNote,
  deleteTaskboardNote
} from './firebase';
import { soundFx } from './audio';
import { 
  analyzeLocation, 
  checkHazardZoneProximity, 
  DEFAULT_HAZARD_ZONES, 
  calculateSmartSearchCone,
  calculateDistanceMeters,
  calculateEtaMinutes
} from './utils/terrainMath';

export default function App() {
  const [rawUsers, setRawUsers] = useState([]); // 100% Real Users from Firebase
  const [testSosIds, setTestSosIds] = useState(new Set()); // Instant in-app SOS tests
  const [dismissedSosIds, setDismissedSosIds] = useState(new Set());
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [targetCoords, setTargetCoords] = useState([38.43, 27.18]); // İzmir Default Center
  const [activeLayer, setActiveLayer] = useState('MAPTILER_OUTDOOR');
  const [isTeamMsgModalOpen, setIsTeamMsgModalOpen] = useState(false);
  const [isReportsModalOpen, setIsReportsModalOpen] = useState(false);
  const [reports, setReports] = useState([]);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [nexusPins, setNexusPins] = useState([]);
  const [isRadioModalOpen, setIsRadioModalOpen] = useState(false);
  const [firebaseTeams, setFirebaseTeams] = useState([]);
  const [authUser, setAuthUser] = useState(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Default muted so no screaming on load
  const [dbStatus, setDbStatus] = useState({ status: 'CONNECTING', message: 'Firebase veritabanı bağlanıyor...' });
  const [logs, setLogs] = useState([
    'ROTA+ NEXUS OPERASYON KOMUTA MERKEZİ AKTİF',
    'CANLI VERİ ENTEGRASYON VE TELEMETRİ BAĞLANTISI DEVREDE',
    'FİREBASE rotaplus-cd84d CANLI DİNLENİYOR...',
  ]);

  // NEW FEATURE STATES (1, 2, 4, 5, 7)
  const [uavTargetUser, setUavTargetUser] = useState(null); // Feature 1: UAV Drone Target
  const [uavOrbitAngle, setUavOrbitAngle] = useState(0); // Synchronized Drone Orbit Angle
  const [briefingUser, setBriefingUser] = useState(null); // Feature 2: A4 Incident Briefing Modal
  const [playbackProgress, setPlaybackProgress] = useState(1.0); // Feature 7: Timeline Scrubber (1.0 = LIVE)
  const [isPlayingTimeline, setIsPlayingTimeline] = useState(false); // Feature 7: Timeline Play/Pause
  const [playbackSpeed, setPlaybackSpeed] = useState(1); // Feature 7: 1x, 2x, 5x, 10x

  // DISPATCH MISSION LOG & SMART SEARCH CONE STATES
  const [isDispatchLogOpen, setIsDispatchLogOpen] = useState(false);
  const [teams, setTeams] = useState(INITIAL_TEAMS);
  const [storyline, setStoryline] = useState(INITIAL_STORYLINE);
  const [directingTeamId, setDirectingTeamId] = useState(null);
  const [taskboardTasks, setTaskboardTasks] = useState([]);
  const [rightPanelTab, setRightPanelTab] = useState('cockpit'); // 'cockpit' | 'taskboard'
  const [smartConeParams, setSmartConeParams] = useState({
    avgSpeedKmh: 3.8,
    headingDeg: 65,
    walkHours: 1.5,
    showCone: true
  });

  // Animate UAV flight orbit smoothly
  useEffect(() => {
    if (!uavTargetUser) return;
    const interval = setInterval(() => {
      setUavOrbitAngle((prev) => (prev + 1.2) % 360);
    }, 70);
    return () => clearInterval(interval);
  }, [uavTargetUser]);

  const prevDbStatusRef = useRef(null);
  const alertedBreachesRef = useRef(new Set());

  const addLog = useCallback((msg) => {
    const timeStr = new Date().toLocaleTimeString('tr-TR');
    setLogs((prev) => [...prev.slice(-45), `[${timeStr}] ${msg}`]);
  }, []);

  useEffect(() => {
    const unsubTaskboard = subscribeToTaskboard((items) => {
      setTaskboardTasks(items);
    });
    return () => unsubTaskboard();
  }, []);

  useEffect(() => {
    const unsubAuth = subscribeToAuthState((user, access) => {
      setAuthUser(user);
      setIsAuthorized(Boolean(access?.allowed));
      setIsFirebaseAdmin(Boolean(access?.isAdmin));
      setAuthReady(true);
      if (!access?.allowed) {
        setRawUsers([]);
        setReports([]);
        setNexusPins([]);
        setFirebaseTeams([]);
      }
    });
    return () => unsubAuth();
  }, []);

  // 1. FIREBASE REAL-TIME SUBSCRIPTION (ONLY WHEN AUTHORIZED)
  useEffect(() => {
    if (!isAuthorized) return;
    const unsubscribe = subscribeToFirebaseUsers(
      (realUsers) => {
        setRawUsers(realUsers);
      },
      (statusObj) => {
        setDbStatus(statusObj);
        if (prevDbStatusRef.current !== statusObj.status) {
          prevDbStatusRef.current = statusObj.status;
          if (statusObj.status === 'LIVE') {
            addLog(`SİSTEM: Firebase canlı veri senkronizasyonu aktif.`);
          } else if (statusObj.status === 'ERROR') {
            addLog(`HATA: ${statusObj.message}`);
          }
        }
      },
      (newSosUser) => {
        addLog(`🚨 CANLI SOS SİNYALİ ALINDI: ${newSosUser.name} acil yardım butonuna bastı!`);
        if (newSosUser.hasCoords && newSosUser.coords) {
          setTargetCoords({ coords: newSosUser.coords, zoom: 16, timestamp: Date.now() });
        }
        setSelectedUserId(newSosUser.id);
        if (!isMuted) {
          soundFx.playSosBeep();
        }
      }
    );

    const unsubReports = subscribeToFirebaseReports((list) => {
      setReports(list);
    });
    const unsubPins = subscribeToNexusPins((list) => {
      setNexusPins(list);
    });
    const unsubTeams = subscribeToTeams((list) => {
      setFirebaseTeams(list);
    });

    return () => {
      unsubscribe();
      unsubReports();
      unsubPins();
      unsubTeams();
    };
  }, [isAuthorized, addLog, isMuted]);

  // Compute users with local test overrides
  const users = useMemo(() => {
    return rawUsers.map((u) => {
      const isTestSos = testSosIds.has(u.id);
      const isFresh = (u.isFreshSos || isTestSos) && !dismissedSosIds.has(u.id);
      return {
        ...u,
        isTestSos,
        isFreshSos: isFresh,
      };
    });
  }, [rawUsers, testSosIds, dismissedSosIds]);

  // Derive selectedUser
  const selectedUser = useMemo(() => {
    if (!selectedUserId) return null;
    return users.find((u) => u.id === selectedUserId) || null;
  }, [users, selectedUserId]);

  // Filter active fresh SOS calls
  const activeSosUsers = useMemo(() => users.filter((u) => u.isFreshSos), [users]);
  const archiveSosUsers = useMemo(() => users.filter((u) => u.isArchiveSos && !u.isFreshSos), [users]);
  const mappedCount = useMemo(() => users.filter((u) => u.hasCoords).length, [users]);

  // Audio Siren Management
  useEffect(() => {
    if (!isMuted && activeSosUsers.length > 0) {
      soundFx.startSosAlarm();
    } else {
      soundFx.stopSosAlarm();
    }
  }, [activeSosUsers.length, isMuted]);

  // FEATURE 4: GEOFENCING PROXIMITY SCANNER
  useEffect(() => {
    if (users.length === 0) return;
    for (const u of users) {
      if (!u.hasCoords) continue;
      const breaches = checkHazardZoneProximity(u, DEFAULT_HAZARD_ZONES);
      for (const b of breaches) {
        const breachKey = `${u.id}-${b.zone.id}-${b.isInside ? 'INSIDE' : 'WARNING'}`;
        if (!alertedBreachesRef.current.has(breachKey)) {
          alertedBreachesRef.current.add(breachKey);
          addLog(b.message);
          if (b.isInside && !isMuted) {
            soundFx.playHazardAlert();
          }
        }
      }
    }
  }, [users, addLog, isMuted]);

  // FEATURE 7: 24-HOUR TIMELINE SCRUBBER TICKER
  useEffect(() => {
    if (!isPlayingTimeline) return;

    const interval = setInterval(() => {
      setPlaybackProgress((prev) => {
        const step = 0.003 * playbackSpeed;
        const next = prev + step;
        if (next >= 1.0) {
          setIsPlayingTimeline(false);
          addLog('⏱️ ZAMAN TÜNELİ: Güncel canlı zamana ulaşıldı.');
          return 1.0;
        }
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isPlayingTimeline, playbackSpeed, addLog]);

  // Dismiss / Silence an active SOS banner
  const handleDismissSos = (userId) => {
    setDismissedSosIds((prev) => {
      const next = new Set(prev);
      next.add(userId);
      return next;
    });
    setTestSosIds((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
    const target = users.find((u) => u.id === userId);
    addLog(`BİLDİRİM: ${target ? target.name : userId} için acil durum alarmı onaylandı ve söndürüldü.`);
  };

  // Commander can manually test SOS on any field user
  const handleToggleUserTestSos = (userId) => {
    const target = users.find((u) => u.id === userId);
    const targetName = target ? target.name : userId;

    if (testSosIds.has(userId) || (target && target.isFreshSos)) {
      setTestSosIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      setDismissedSosIds((prev) => {
        const next = new Set(prev);
        next.add(userId);
        return next;
      });
      addLog(`✅ ACİL DURUM SONLANDIRILDI: ${targetName} durumu normale döndürüldü.`);
    } else {
      setDismissedSosIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      setTestSosIds((prev) => {
        const next = new Set(prev);
        next.add(userId);
        return next;
      });
      if (target && target.hasCoords && target.coords) {
        setTargetCoords({ coords: target.coords, zoom: 16, timestamp: Date.now() });
        setSelectedUserId(target.id);
      }
      if (!isMuted) {
        soundFx.playSosBeep();
      }
      addLog(`🚨 TEST SOS ÇAĞRISI BAŞLATILDI: ${targetName} için canlı acil alarm tetiklendi!`);
    }
  };

  // Quick Sector Jumpers
  const handleJumpSector = (coords, zoom = 12) => {
    setTargetCoords({ coords, zoom, timestamp: Date.now() });
    soundFx.playSelect();
    addLog(`HEDEF SEKTÖR: ${coords[0].toFixed(2)}°N, ${coords[1].toFixed(2)}°E (${zoom}x) odaklandı.`);
  };

  const handleCenterSos = () => {
    const target = activeSosUsers.find((u) => u.hasCoords) || users.find((u) => u.hasCoords);
    if (target) {
      setTargetCoords({ coords: target.coords, zoom: 16, timestamp: Date.now() });
      setSelectedUserId(target.id);
      soundFx.playTargetLock();
      addLog(`HEDEF KİLİDİ: ${target.name} acil konumuna odaklanıldı.`);
    }
  };

  const handleSelectUser = (user) => {
    if (!user) {
      setSelectedUserId(null);
      return;
    }
    setSelectedUserId(user.id);
    if (user.hasCoords && user.coords) {
      setTargetCoords({ coords: user.coords, zoom: 15, timestamp: Date.now() });
    }
    soundFx.playTargetLock();
    const locInfo = analyzeLocation(user, users);
    addLog(`HEDEF KİLİDİ: ${user.name} kokpite bağlandı [Mevki: ${locInfo.sectorName}]`);
  };

  // Launch UAV Reconnaissance (FEATURE 1)
  const handleLaunchUav = (targetUser) => {
    setUavTargetUser(targetUser);
    if (targetUser.hasCoords && targetUser.coords) {
      setTargetCoords({ coords: targetUser.coords, zoom: 15, timestamp: Date.now() });
    }
    addLog(`🛰️ İHA GÖREVİ: BAYRAKTAR SAR-1 ${targetUser.name} üzerine keşif yörüngesine girdi.`);
  };

  // Open Mission Briefing Modal (FEATURE 2)
  const handleOpenBriefing = (user) => {
    setBriefingUser(user);
    addLog(`📄 DÖKÜMAN: ${user.name} için resmi görev emri brifingi hazırlandı.`);
  };

  // TEAM DISPATCH & DIRECTING HANDLERS
  const handleAddTeam = (newTeam) => {
    setTeams((prev) => [...prev, newTeam]);
    addLog(`🛡️ YENİ TİM SEVK EDİLDİ: ${newTeam.name} (${newTeam.leader}) sahaya girdi.`);
    addTaskboardNote({
      title: `Sahaya sevk edildi (${newTeam.role || 'Operasyon'})`,
      teamName: newTeam.name || newTeam.shortName,
      missionTitle: 'Saha Operasyonu',
      createdBy: authUser?.email || 'Nexus Komuta',
    }).catch(() => {});
    soundFx.playSuccess();
  };

  const handleRemoveTeam = (teamId) => {
    const targetTeam = teams.find((t) => t.id === teamId);
    setTeams((prev) => prev.filter((t) => t.id !== teamId));
    if (directingTeamId === teamId) setDirectingTeamId(null);
    if (targetTeam) {
      addLog(`🛡️ TİM GÖREVDEN ÇEKİLDİ: ${targetTeam.name} operasyondan ayrıldı.`);
    }
    soundFx.playSelect();
  };

  const handleUpdateTeamCoords = (teamId, coords) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        return { ...t, coords };
      })
    );
    const targetTeam = teams.find((t) => t.id === teamId);
    if (targetTeam) {
      addLog(`📍 MEVKİ GÜNCELLENDİ: ${targetTeam.shortName} yeni konuma taşındı [${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}].`);
    }
  };

  const handleDirectTeam = (teamId, destCoords) => {
    if (!teamId || !destCoords) return;
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          targetCoords: destCoords,
          status: 'İNTİKALDE'
        };
      })
    );
    const targetTeam = teams.find((t) => t.id === teamId);
    setDirectingTeamId(null);
    if (targetTeam) {
      const dist = calculateDistanceMeters(targetTeam.coords[0], targetTeam.coords[1], destCoords[0], destCoords[1]);
      const eta = calculateEtaMinutes(dist, 4.5);
      addLog(`🎯 İNTİKAL EMRİ: ${targetTeam.shortName} hedefe yönlendirildi (${dist}m, ~${eta}dk).`);
    }
    soundFx.playTargetLock();
  };

  const handleDispatchToCasualty = (teamId) => {
    if (!focalCasualty || !focalCasualty.coords) {
      addLog(`UYARI: Haritada aktif kazazede konumu bulunamadı.`);
      return;
    }
    const t = teams.find((x) => x.id === teamId);
    if (t) {
      addTaskboardNote({
        title: `İntikal emri verildi (${focalCasualty.name || 'Hedef Konum'})`,
        teamName: t.name || t.shortName,
        missionTitle: 'Saha Operasyonu',
        createdBy: authUser?.email || 'Nexus Komuta',
      }).catch(() => {});
    }
    handleDirectTeam(teamId, focalCasualty.coords);
  };

  const handleCompleteTransit = (teamId) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        const newCoords = t.targetCoords || t.coords;
        return {
          ...t,
          coords: newCoords,
          targetCoords: null,
          status: 'SEKTÖRDE'
        };
      })
    );
    const targetTeam = teams.find((t) => t.id === teamId);
    if (targetTeam) {
      addLog(`✅ SEKTÖRE VARIŞ: ${targetTeam.shortName} hedef mevkiye intikalini tamamladı.`);
    }
    soundFx.playSuccess();
  };

  // Smart Search Cone calculation for focal casualty / user
  const focalCasualty = selectedUser || activeSosUsers[0] || (users.find(u => u.hasCoords) || null);
  const smartSearchCone = useMemo(() => {
    if (!focalCasualty || !focalCasualty.hasCoords) return null;
    return calculateSmartSearchCone(focalCasualty, smartConeParams);
  }, [focalCasualty, smartConeParams]);

  if (!authReady) {
    return (
      <div className="w-screen h-screen bg-[#02040A] flex items-center justify-center font-mono text-xs text-cyan-400 tracking-widest select-none">
        ROTA+ NEXUS // OTURUM KONTROL EDİLİYOR...
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="relative w-screen h-screen bg-[#02040A] overflow-hidden select-none font-tactical">
        <div className="absolute inset-0 tactical-scanline z-50 pointer-events-none" />
        <AdminLoginModal isOpen={true} isGate={true} authUser={null} />
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen bg-[#02040A] overflow-hidden flex flex-col select-none font-tactical">
      
      {/* TACTICAL CRT SCANLINE OVERLAY */}
      <div className="absolute inset-0 tactical-scanline z-50 pointer-events-none" />

      {/* TOP COMMAND HEADER */}
      <Header
        users={users}
        freshSosCount={activeSosUsers.length}
        archiveSosCount={archiveSosUsers.length}
        dbStatus={dbStatus}
        isMuted={isMuted}
        onToggleMute={() => {
          const next = !isMuted;
          setIsMuted(next);
          soundFx.setMuted(next);
        }}
        onCenterSos={handleCenterSos}
        onJumpSector={handleJumpSector}
        activeLayer={activeLayer}
        onSelectLayer={(layerId) => {
          setActiveLayer(layerId);
          soundFx.playSelect();
        }}
        onOpenDispatchLog={() => setIsDispatchLogOpen(true)}
        onOpenTeamMessage={() => setIsTeamMsgModalOpen(true)}
        onOpenReports={() => setIsReportsModalOpen(true)}
        reportsCount={reports.length}
        onOpenPinModal={() => setIsPinModalOpen(true)}
        pinsCount={nexusPins.length}
        onOpenRadio={() => setIsRadioModalOpen(true)}
        dispatchedTeamsCount={teams.length}
        authUser={authUser}
        isFirebaseAdmin={isFirebaseAdmin}
        onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
      />

      {/* MAIN VIEWPORT LAYOUT: DOCKED LEFT + CENTER (MAP + REPLAY + LOGS) + DOCKED RIGHT */}
      <div className="relative flex-1 w-full h-[calc(100vh-48px)] flex overflow-hidden">
        
        {/* 1. LEFT DOCKED PANEL: SAHA KADROSU & EKİP */}
        <OperationsPanel
          users={users}
          selectedUser={selectedUser}
          onSelectUser={handleSelectUser}
          onCenterUser={(coords) => setTargetCoords({ coords, zoom: 15, timestamp: Date.now() })}
          onToggleUserTestSos={handleToggleUserTestSos}
        />

        {/* 2. CENTER AREA: MAP + TIMELINE REPLAY + LOG CONSOLE */}
        <div className="relative flex-1 h-full flex flex-col overflow-hidden">
          
          {/* Map Container */}
          <div className="relative flex-1 w-full h-full overflow-hidden rounded-xl border border-slate-800/80">
            <div className="relative w-full h-full overflow-hidden">
            <TacticalMap
              users={users}
              selectedUser={selectedUser}
              onSelectUser={handleSelectUser}
              targetCoords={targetCoords}
              activeSosUser={activeSosUsers[0] || null}
              activeLayer={activeLayer}
              uavTargetUser={uavTargetUser}
              uavOrbitAngle={uavOrbitAngle}
              hazardZones={DEFAULT_HAZARD_ZONES}
              playbackProgress={playbackProgress}
              onCenterTarget={(coords, zoom = 15) => setTargetCoords({ coords, zoom, timestamp: Date.now() })}
              smartSearchCone={smartSearchCone}
              showSmartCone={smartConeParams.showCone}
              dispatchedTeams={teams}
              showDispatchedTeams={true}
              incidentStoryline={storyline}
              showStoryline={true}
              directingTeamId={directingTeamId}
              onStartDirecting={(id) => setDirectingTeamId(id)}
              onMapDirectTeam={(coords) => handleDirectTeam(directingTeamId, coords)}
              onCancelDirecting={() => setDirectingTeamId(null)}
              onUpdateTeamCoords={handleUpdateTeamCoords}
              onRemoveTeam={handleRemoveTeam}
              onDispatchToCasualty={handleDispatchToCasualty}
              onCompleteTransit={handleCompleteTransit}
              onOpenAddTeam={() => setIsDispatchLogOpen(true)}
              pins={nexusPins}
            />

            {/* FLOATING HIGH PRIORITY SOS ALERT BANNER */}
            <SosAlertBanner
              sosUsers={activeSosUsers}
              onCenterTarget={(coords, zoom = 15) => setTargetCoords({ coords, zoom, timestamp: Date.now() })}
              onDismissSos={handleDismissSos}
            />

            {/* FEATURE 1: UAV FLIR THERMAL OVERLAY VIEWFINDER */}
            {uavTargetUser && (
              <UavThermalOverlay
                targetUser={uavTargetUser}
                orbitAngle={uavOrbitAngle}
                onClose={() => setUavTargetUser(null)}
              />
            )}
            </div>
          </div>

          {/* FEATURE 7: 24-HOUR TIMELINE SCRUBBER & PLAYBACK CONTROLLER */}
          <TimelineReplayBar
            progress={playbackProgress}
            onChangeProgress={(val) => {
              setPlaybackProgress(val);
              if (isPlayingTimeline) setIsPlayingTimeline(false);
            }}
            isPlaying={isPlayingTimeline}
            onTogglePlay={() => setIsPlayingTimeline(!isPlayingTimeline)}
            speed={playbackSpeed}
            onChangeSpeed={(spd) => setPlaybackSpeed(spd)}
            onResetLive={() => {
              setPlaybackProgress(1.0);
              setIsPlayingTimeline(false);
            }}
          />

        </div>

        {/* 3. RIGHT DOCKED PANEL: OPERASYON DETAYLARI | TASKBOARD */}
        <div className="w-80 xl:w-88 h-full bg-[#0D141C] border-l border-slate-400/15 flex flex-col shrink-0">
          <div className="px-3 py-2 border-b border-slate-400/15 bg-[#0D141C] grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setRightPanelTab('cockpit')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                rightPanelTab === 'cockpit'
                  ? 'bg-[#FF5500] text-white shadow-sm'
                  : 'bg-[#111B25] text-[#91A0AE] border border-slate-400/12 hover:text-[#EAF0F6]'
              }`}
            >
              Operasyon Detayı
            </button>
            <button
              onClick={() => setRightPanelTab('taskboard')}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                rightPanelTab === 'taskboard'
                  ? 'bg-[#00D9E8]/20 text-[#00D9E8] border border-[#00D9E8]/40 shadow-sm'
                  : 'bg-[#111B25] text-[#91A0AE] border border-slate-400/12 hover:text-[#EAF0F6]'
              }`}
            >
              Görevler ({taskboardTasks.filter((t) => t.status !== 'done').length})
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            {rightPanelTab === 'cockpit' ? (
              <TacticalCockpit
                user={selectedUser}
                allUsers={users}
                onClose={() => setSelectedUserId(null)}
                onCenterTarget={(coords, zoom = 15) => setTargetCoords({ coords, zoom, timestamp: Date.now() })}
                onSelectUser={handleSelectUser}
                onToggleUserTestSos={handleToggleUserTestSos}
                onLaunchUav={handleLaunchUav}
                onOpenBriefing={handleOpenBriefing}
                onOpenDispatchLog={() => setIsDispatchLogOpen(true)}
                smartSearchCone={smartSearchCone}
                coneParams={smartConeParams}
                onUpdateConeParams={setSmartConeParams}
                allUsersCount={users.length}
                mappedCount={mappedCount}
                freshSosCount={activeSosUsers.length}
              />
            ) : (
              <TaskboardPanel
                tasks={taskboardTasks}
                availableTeams={Array.from(new Set([
                  ...teams.map((t) => t.name || t.shortName).filter(Boolean),
                  ...firebaseTeams.map((t) => t.name || t.teamName).filter(Boolean),
                  ...users.map((u) => u.team).filter(Boolean),
                  'A Timi',
                  'B Timi',
                ]))}
                onAddTask={addTaskboardNote}
                onToggleTask={(id, completed) => toggleTaskboardNote(id, completed, authUser?.email || 'Nexus Komuta')}
                onDeleteTask={deleteTaskboardNote}
              />
            )}
          </div>
        </div>

      </div>

      {/* ALT OPERASYON ŞERİDİ (4 DENGELİ KART) */}
      <BottomOperationsStrip
        logs={logs}
        selectedUser={selectedUser}
        activeSosCount={activeSosUsers.length}
        mappedCount={mappedCount}
        teamsCount={teams.length}
      />

      {/* FEATURE 2: OFFICIAL PRINTABLE A4 INCIDENT BRIEFING MODAL */}
      {briefingUser && (
        <MissionBriefingModal
          user={briefingUser}
          allUsers={users}
          onClose={() => setBriefingUser(null)}
        />
      )}

      {/* FEATURE: GÖREV GÜNLÜĞÜ & EKİP/EKİPMAN SEVK MODALI & OLAY ÖRGÜSÜ */}
      <DispatchMissionLog
        isOpen={isDispatchLogOpen}
        onClose={() => setIsDispatchLogOpen(false)}
        selectedUser={selectedUser || activeSosUsers[0]}
        teams={teams}
        firebaseTeams={firebaseTeams}
        users={users}
        onUpdateTeams={setTeams}
        onAddTeam={handleAddTeam}
        onRemoveTeam={handleRemoveTeam}
        onDirectTeam={handleDirectTeam}
        onDispatchToCasualty={handleDispatchToCasualty}
        onStartDirectingOnMap={(id) => {
          setDirectingTeamId(id);
          setIsDispatchLogOpen(false);
        }}
        storyline={storyline}
        onUpdateStoryline={setStoryline}
        onCenterMap={(coords, zoom = 16) => setTargetCoords({ coords, zoom, timestamp: Date.now() })}
      />

      {/* EKİBE MESAJ GEÇ MODALI */}
      <TeamMessageModal
        isOpen={isTeamMsgModalOpen}
        onClose={() => setIsTeamMsgModalOpen(false)}
        users={users}
        onSentSuccess={(count, msg) => {
          addLog(`📡 EKİBE MESAJ GEÇİLDİ (${count} KİŞİ): "${msg}"`);
        }}
      />

      {/* GELEN AFET & OLAY İHBARLARI MODALI */}
      <ReportsModal
        isOpen={isReportsModalOpen}
        onClose={() => setIsReportsModalOpen(false)}
        reports={reports}
        users={users}
        onCenterReport={(coords) => setTargetCoords({ coords, zoom: 15, timestamp: Date.now() })}
        authUser={authUser}
        isFirebaseAdmin={isFirebaseAdmin}
        onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
      />

      {/* ADMİN / KOMUTA GİRİŞ MODALI */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        authUser={authUser}
        isFirebaseAdmin={isFirebaseAdmin}
      />

      {/* NEXUS PİN EKLEME MODALI */}
      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        pins={nexusPins}
        onCenterPin={(coords) => setTargetCoords({ coords, zoom: 15, timestamp: Date.now() })}
      />

      {/* NEXUS KOMUTA TELSİZİ (PTT) MODALI */}
      <NexusRadioModal
        isOpen={isRadioModalOpen}
        onClose={() => setIsRadioModalOpen(false)}
        teams={firebaseTeams}
      />

    </div>
  );
}
