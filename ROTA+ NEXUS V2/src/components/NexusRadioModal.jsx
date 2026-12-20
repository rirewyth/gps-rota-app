import React, { useEffect, useRef, useState } from 'react';
import { X, Radio, Mic, Square, Send } from 'lucide-react';
import { subscribeToTeamRadio, sendNexusRadioMessage } from '../firebase';
import { soundFx } from '../audio';

export default function NexusRadioModal({
  isOpen = false,
  onClose = () => {},
  teams = [],
}) {
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [messages, setMessages] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [textMsg, setTextMsg] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recordStartRef = useRef(0);

  useEffect(() => {
    if (!selectedTeamId && teams.length > 0) {
      setSelectedTeamId(teams[0].id);
    }
  }, [teams, selectedTeamId]);

  useEffect(() => {
    if (!isOpen || !selectedTeamId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToTeamRadio(selectedTeamId, setMessages);
    return () => unsub();
  }, [isOpen, selectedTeamId]);

  if (!isOpen) return null;

  const startRecording = async () => {
    if (!selectedTeamId) {
      setStatusNote('Önce ekip seçin.');
      return;
    }
    setStatusNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';
      const rec = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recordStartRef.current = Date.now();
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          if (b64) {
            await sendNexusRadioMessage({
              teamId: selectedTeamId,
              audioBase64: b64,
              mimeType,
              durationSec,
            });
            soundFx.playSuccess();
            setStatusNote(`✓ Sesli telsiz anonsu gönderildi (${durationSec} sn).`);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setIsRecording(true);
      soundFx.playSelect();
    } catch (e) {
      setStatusNote(`Mikrofon hatası: ${e.message}`);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && isRecording) {
      recorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleSendText = async (e) => {
    e.preventDefault();
    if (!selectedTeamId || !textMsg.trim()) return;
    await sendNexusRadioMessage({ teamId: selectedTeamId, text: textMsg });
    setTextMsg('');
    soundFx.playSuccess();
    setStatusNote('✓ Telsiz anonsu seçili ekibe iletildi.');
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-tactical select-none">
      <div className="w-full max-w-2xl bg-[#040814] border border-[#00E5FF]/50 shadow-[0_0_40px_rgba(0,229,255,0.2)] flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-[#00E5FF]/30 bg-[#02050D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-[#00E5FF] animate-pulse" />
            <div>
              <h2 className="text-sm font-black tracking-widest text-white uppercase">
                ROTA+ NEXUS KOMUTA TELSİZİ (PTT)
              </h2>
              <p className="text-[10px] font-mono text-slate-400">
                Seçilen ekibin Rota+ Emniyetteyim Telsiz kanalına doğrudan yayın yapar (Gönderen: 📡 ROTA+ NEXUS)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white border border-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="text-[10px] text-[#00E5FF] block mb-1 font-bold">HEDEF EKİP KANALI SEÇ</label>
            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="w-full bg-[#02050D] border border-[#00E5FF]/40 px-3 py-2 text-xs text-white focus:outline-none"
            >
              {teams.length === 0 && <option value="">Kayıtlı ekip bulunamadı</option>}
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  📡 {t.name} (Kod: {t.code || t.id})
                </option>
              ))}
            </select>
          </div>

          {statusNote && (
            <div className="p-2 bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs">
              {statusNote}
            </div>
          )}

          {/* Push To Talk Button */}
          <div className="bg-[#02050D] border border-slate-800 p-4 flex flex-col items-center gap-3">
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`w-24 h-24 rounded-full border-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                isRecording
                  ? 'bg-red-600/30 border-red-500 text-red-300 animate-pulse'
                  : 'bg-[#00E5FF]/15 border-[#00E5FF] text-[#00E5FF] hover:bg-[#00E5FF]/25'
              }`}
            >
              {isRecording ? <Square className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
              <span className="text-[10px] font-black">{isRecording ? 'DURDUR & AT' : 'KONUŞ'}</span>
            </button>
            <span className="text-[10px] text-slate-400">
              {isRecording ? 'YAYIN KAYDEDİLİYOR... Bitirmek için tekrar tıklayın.' : 'Konuşmak için mikrofona tıklayın veya aşağıdan yazılı anons geçin.'}
            </span>
          </div>

          <form onSubmit={handleSendText} className="flex gap-2">
            <input
              value={textMsg}
              onChange={(e) => setTextMsg(e.target.value)}
              placeholder="Yazılı telsiz anonsu..."
              className="flex-1 bg-[#02050D] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#00E5FF] text-black font-black text-xs flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> ANONS GEÇ
            </button>
          </form>

          {/* Live Radio Feed */}
          <div className="space-y-2">
            <div className="text-[10px] text-amber-300 font-bold uppercase">KANAL TELSİZ GEÇMİŞİ</div>
            <div className="max-h-56 overflow-y-auto space-y-2 border border-slate-800 bg-[#02050D] p-2.5">
              {messages.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-6">Bu ekip kanalında telsiz yayını yok.</div>
              ) : (
                messages.map((m) => {
                  const isNexus = m.isNexusCommand || m.senderId === 'nexus_command';
                  const audioSrc =
                    m.audioUrl && m.audioUrl.startsWith('base64:')
                      ? `data:${m.audioMime || 'audio/mp4'};base64,${m.audioUrl.slice(7)}`
                      : m.audioUrl;
                  return (
                    <div
                      key={m.id}
                      className={`p-2.5 border text-xs space-y-1.5 ${
                        isNexus ? 'bg-cyan-950/30 border-[#00E5FF]/40' : 'bg-[#040814] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold ${isNexus ? 'text-[#00E5FF]' : 'text-amber-300'}`}>
                          {m.senderName || 'Operatör'}
                        </span>
                        {m.duration ? <span className="text-[10px] text-slate-400">{m.duration} sn</span> : null}
                      </div>
                      {m.text && <div className="text-slate-200">{m.text}</div>}
                      {audioSrc && (
                        <audio controls src={audioSrc} className="w-full h-8" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
