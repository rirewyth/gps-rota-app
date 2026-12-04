import React, { useState } from 'react';
import { X, MapPin, Flame, Trash2, Plus } from 'lucide-react';
import { createNexusPin, deleteNexusPin } from '../firebase';
import { soundFx } from '../audio';

const PIN_TYPES = [
  { id: 'Yangın', label: '🔥 Yangın (Ateş Pini)' },
  { id: 'Kayıp / Mahsur', label: '📍 Kayıp / Mahsur' },
  { id: 'Sel / Su Baskını', label: '🌊 Sel / Su Baskını' },
  { id: 'Deprem', label: '🏚️ Deprem / Enkaz' },
  { id: 'Çığ', label: '❄️ Çığ' },
  { id: 'Heyelan', label: '⛰️ Heyelan' },
  { id: 'Diğer', label: '⚠️ Diğer Afet' },
];

export default function PinModal({
  isOpen = false,
  onClose = () => {},
  pins = [],
  onCenterPin = () => {},
}) {
  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState('Yangın');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    const parsedLat = parseFloat(lat);
    const parsedLng = parseFloat(lng);
    if (isNaN(parsedLat) || isNaN(parsedLng)) {
      setErr('Geçerli Enlem (Lat) ve Boylam (Lng) koordinatı girin.');
      return;
    }
    setSaving(true);
    try {
      await createNexusPin({
        title: title.trim() || disasterType,
        disasterType,
        lat: parsedLat,
        lng: parsedLng,
        note,
      });
      soundFx.playSuccess();
      setTitle('');
      setLat('');
      setLng('');
      setNote('');
      onCenterPin([parsedLat, parsedLng]);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-tactical select-none">
      <div className="w-full max-w-3xl bg-[#040814] border border-[#FF4D26]/60 shadow-[0_0_40px_rgba(255,77,38,0.2)] flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-[#FF4D26]/30 bg-[#02050D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-[#FF4D26]" />
            <div>
              <h2 className="text-sm font-black tracking-widest text-white uppercase">
                NEXUS PİN &amp; AFET İŞARETLEME ({pins.length})
              </h2>
              <p className="text-[10px] font-mono text-slate-400">
                Eklenen pinler Rota+ Emniyetteyim uygulamasındaki Ekip Canlı Haritasına anında düşer (Yangın = 🔥).
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white border border-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid gap-5 md:grid-cols-2">
          <form onSubmit={handleSubmit} className="space-y-3 bg-[#02050D] border border-slate-800 p-4 h-fit">
            <div className="text-xs font-bold text-[#00E5FF] uppercase">YENİ PİN EKLE</div>
            {err && <div className="p-2 bg-red-950/60 border border-red-500 text-red-300 text-xs">{err}</div>}

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">AFET / ACİL DURUM TÜRÜ</label>
              <select
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value)}
                className="w-full bg-[#040814] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
              >
                {PIN_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">BAŞLIK / ETİKET</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Kuzey Orman Yangını / Kayıp Dağcı"
                className="w-full bg-[#040814] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">ENLEM (LAT)</label>
                <input
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="38.43120"
                  className="w-full bg-[#040814] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">BOYLAM (LNG)</label>
                <input
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="27.18450"
                  className="w-full bg-[#040814] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">NOT / DETAY</label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Saha ekiplerine not..."
                className="w-full bg-[#040814] border border-slate-700 px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <button
              disabled={saving}
              type="submit"
              className="w-full py-2.5 bg-[#FF4D26] hover:bg-orange-500 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {saving ? 'EKLENİYOR...' : 'HARİTAYA & EKİPLERE PİN EKLE'}
            </button>
          </form>

          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-300 uppercase">AKTİF SAHA PİNLERİ ({pins.length})</div>
            <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
              {pins.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center border border-slate-800">Henüz aktif pin yok.</div>
              ) : (
                pins.map((p) => {
                  const isFire = p.disasterType === 'Yangın';
                  return (
                    <div key={p.id} className="bg-[#02050D] border border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold flex items-center gap-1 ${isFire ? 'text-orange-400' : 'text-cyan-300'}`}>
                          {isFire ? <Flame className="w-3.5 h-3.5 text-orange-500" /> : <MapPin className="w-3.5 h-3.5" />}
                          {p.title || p.disasterType}
                        </span>
                        <button
                          onClick={() => deleteNexusPin(p.id)}
                          className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                          title="Pini Kaldır"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[10px] text-amber-300 uppercase">{p.disasterType}</div>
                      {p.note && <p className="text-[11px] text-slate-300">{p.note}</p>}
                      <button
                        onClick={() => {
                          onCenterPin([p.lat, p.lng]);
                          onClose();
                        }}
                        className="text-[10px] text-[#00E5FF] hover:underline cursor-pointer"
                      >
                        📍 {Number(p.lat).toFixed(5)}, {Number(p.lng).toFixed(5)} (Haritada Odakla)
                      </button>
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
