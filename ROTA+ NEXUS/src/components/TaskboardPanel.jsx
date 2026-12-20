import React, { useState, useMemo } from 'react';
import { ClipboardList, Plus, CheckSquare, Square, FileText, Trash2, Copy, Check, ChevronRight, ChevronLeft } from 'lucide-react';
import { soundFx } from '../audio';

export default function TaskboardPanel({
  tasks = [],
  availableTeams = [],
  onAddTask,
  onToggleTask,
  onDeleteTask,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [missionTitle, setMissionTitle] = useState('Kanyon Kurtarma Görevi');
  const [teamName, setTeamName] = useState('A Timi');
  const [noteText, setNoteText] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await onAddTask({
      title: noteText.trim(),
      teamName: teamName.trim() || 'A Timi',
      missionTitle: missionTitle.trim() || 'Operasyon Görevi',
    });
    setNoteText('');
    soundFx.playSelect();
  };

  const generatedReport = useMemo(() => {
    if (!tasks.length) return 'Henüz operasyonel not bulunmuyor.';
    const grouped = {};
    tasks.forEach((t) => {
      const m = t.missionTitle || 'Operasyon Görevi';
      const tm = t.teamName || 'Genel';
      if (!grouped[m]) grouped[m] = {};
      if (!grouped[m][tm]) grouped[m][tm] = [];
      grouped[m][tm].push(t);
    });

    const lines = [];
    Object.entries(grouped).forEach(([mTitle, teamsMap]) => {
      lines.push(`📌 ${mTitle}`);
      Object.entries(teamsMap).forEach(([tName, items]) => {
        lines.push(`${tName};`);
        items.forEach((item) => {
          const timeLabel = item.completedAtStr || item.createdAtStr || '--.--';
          const statusSuffix = item.status === 'done' ? ' ✓' : ' (Devam Ediyor)';
          lines.push(`${timeLabel} da ${item.title}${statusSuffix}`);
        });
        lines.push('');
      });
    });
    return lines.join('\n').trim();
  }, [tasks]);

  const handleCopyReport = () => {
    navigator.clipboard.writeText(generatedReport);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isCollapsed) {
    return (
      <div className="absolute top-3 right-3 z-30">
        <button
          onClick={() => setIsCollapsed(false)}
          className="bg-[#040A18]/95 border border-[#00E5FF]/50 text-[#00E5FF] px-2.5 py-1.5 text-[10px] font-mono font-bold flex items-center gap-1.5 shadow-lg hover:bg-cyan-950/80 cursor-pointer"
          title="Operasyon Taskboard'u Aç"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <ClipboardList className="w-3.5 h-3.5" />
          TASKBOARD ({tasks.filter((t) => t.status !== 'done').length})
        </button>
      </div>
    );
  }

  return (
    <div className="w-72 h-full bg-[#02050D]/95 border-l border-[#00E5FF]/30 flex flex-col font-tactical z-30 shrink-0">
      {/* Header */}
      <div className="h-9 px-2.5 bg-[#040A18] border-b border-cyan-500/30 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <ClipboardList className="w-3.5 h-3.5 text-[#00E5FF]" />
          <span className="text-[11px] font-black tracking-wider text-white uppercase">
            TASKBOARD
          </span>
          <span className="text-[10px] font-mono text-[#00E5FF]">
            [{tasks.filter((t) => t.status === 'done').length}/{tasks.length}]
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowReport(!showReport)}
            className={`px-1.5 py-0.5 text-[9px] font-mono font-bold border cursor-pointer flex items-center gap-1 ${
              showReport
                ? 'bg-[#00E5FF] text-black border-[#00E5FF]'
                : 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40 hover:border-cyan-400'
            }`}
            title="Tıklama saatine göre otomatik rapor oluştur"
          >
            <FileText className="w-3 h-3" />
            RAPOR
          </button>
          <button
            onClick={() => setIsCollapsed(true)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            title="Taskboard'u Küçült"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Add Operational Note Form */}
      <form onSubmit={handleSubmit} className="p-2 border-b border-slate-800 bg-[#030713] space-y-1.5">
        <div className="grid grid-cols-2 gap-1">
          <input
            type="text"
            value={missionTitle}
            onChange={(e) => setMissionTitle(e.target.value)}
            placeholder="Görev Adı..."
            className="bg-[#040A18] border border-cyan-500/30 text-[10px] px-2 py-1 text-cyan-200 font-mono focus:outline-none focus:border-[#00E5FF]"
          />
          <input
            type="text"
            list="nexus-taskboard-teams"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Tim / Ekip Seç..."
            className="bg-[#040A18] border border-cyan-500/30 text-[10px] px-2 py-1 text-amber-300 font-mono focus:outline-none focus:border-[#00E5FF]"
          />
          <datalist id="nexus-taskboard-teams">
            {availableTeams.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="flex gap-1">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Operasyonel not girin..."
            className="flex-1 bg-[#040A18] border border-cyan-500/30 text-[11px] px-2 py-1 text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
          />
          <button
            type="submit"
            className="bg-[#00E5FF] hover:bg-cyan-300 text-black px-2 py-1 text-[10px] font-black flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            EKLE
          </button>
        </div>
      </form>

      {/* Auto Report View OR Task List */}
      {showReport ? (
        <div className="flex-1 flex flex-col p-2 bg-[#030816] overflow-hidden">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono font-bold text-[#00E5FF]">
              OTOMATİK OPERASYON RAPORU
            </span>
            <button
              onClick={handleCopyReport}
              className="text-[9px] font-mono bg-cyan-950 border border-cyan-500/40 text-cyan-200 px-1.5 py-0.5 flex items-center gap-1 cursor-pointer hover:bg-cyan-900"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copied ? 'KOPYALANDI' : 'KOPYALA'}
            </button>
          </div>
          <pre className="flex-1 overflow-y-auto text-[10px] font-mono text-slate-200 bg-[#040A18] border border-slate-800 p-2 whitespace-pre-wrap leading-relaxed custom-scrollbar">
            {generatedReport}
          </pre>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
          {tasks.length === 0 ? (
            <div className="text-center py-8 text-[10px] text-slate-500 font-mono">
              Henüz operasyonel not yok. Eklenen notlar Rota+ Emniyetteyim uygulamasına anlık yansır.
            </div>
          ) : (
            tasks.map((task) => {
              const isDone = task.status === 'done';
              return (
                <div
                  key={task.id}
                  className={`p-2 border transition-all ${
                    isDone
                      ? 'bg-emerald-950/25 border-emerald-500/30 opacity-80'
                      : 'bg-[#040A18] border-cyan-500/25 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      onClick={() => {
                        onToggleTask(task.id, !isDone);
                        soundFx.playSelect();
                      }}
                      className="mt-0.5 text-[#00E5FF] hover:text-white cursor-pointer shrink-0"
                      title={isDone ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak tikle'}
                    >
                      {isDone ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4 text-cyan-400" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-[9px] font-mono font-bold text-amber-300 bg-amber-950/40 border border-amber-500/30 px-1 truncate">
                          {task.teamName || 'A Timi'}
                        </span>
                        <span className="text-[9px] font-mono text-slate-400 shrink-0">
                          {isDone ? `✓ ${task.completedAtStr || ''}` : task.createdAtStr || ''}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] leading-snug break-words ${
                          isDone ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </div>
                      {isDone && task.completedBy && (
                        <div className="text-[9px] font-mono text-emerald-400 mt-0.5">
                          Onay: {task.completedBy}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => onDeleteTask(task.id)}
                      className="text-slate-600 hover:text-red-400 p-0.5 cursor-pointer shrink-0"
                      title="Notu sil"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
