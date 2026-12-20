import React, { useMemo, useState } from 'react';
import { CalendarRange, History } from 'lucide-react';
import { HISTORICAL_EARTHQUAKES } from '../data/scientificData';

export const HistoricalArchive: React.FC = () => {
  const [faultFilter, setFaultFilter] = useState<string>('all');
  const [rangeAStart, setRangeAStart] = useState<number>(1930);
  const [rangeAEnd, setRangeAEnd] = useState<number>(2000);
  const [rangeBStart, setRangeBStart] = useState<number>(2001);
  const [rangeBEnd, setRangeBEnd] = useState<number>(2025);

  const faultSystems = useMemo(
    () => Array.from(new Set(HISTORICAL_EARTHQUAKES.map((h) => h.faultSystem))),
    []
  );

  const filtered = useMemo(() => {
    if (faultFilter === 'all') return HISTORICAL_EARTHQUAKES;
    return HISTORICAL_EARTHQUAKES.filter((h) => h.faultSystem === faultFilter);
  }, [faultFilter]);

  const compareStats = useMemo(() => {
    const inA = HISTORICAL_EARTHQUAKES.filter(
      (h) => h.year >= rangeAStart && h.year <= rangeAEnd
    );
    const inB = HISTORICAL_EARTHQUAKES.filter(
      (h) => h.year >= rangeBStart && h.year <= rangeBEnd
    );
    const maxA = inA.reduce((m, x) => Math.max(m, x.mag), 0);
    const maxB = inB.reduce((m, x) => Math.max(m, x.mag), 0);
    return {
      countA: inA.length,
      maxA,
      countB: inB.length,
      maxB,
    };
  }, [rangeAStart, rangeAEnd, rangeBStart, rangeBEnd]);

  return (
    <div className="space-y-4">
      {/* Two-Period Comparison */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <CalendarRange className="w-4 h-4 text-[#FF5500]" />
          İki Farklı Tarih Aralığını Karşılaştır
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-lg bg-[#0B0D10] border border-gray-800 space-y-2">
            <div className="font-semibold text-[#00FFCC]">1. Dönem</div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={rangeAStart}
                onChange={(e) => setRangeAStart(Number(e.target.value))}
                className="w-24 px-2 py-1 rounded bg-[#15191F] border border-gray-700 text-white"
              />
              <span className="text-gray-500">-</span>
              <input
                type="number"
                value={rangeAEnd}
                onChange={(e) => setRangeAEnd(Number(e.target.value))}
                className="w-24 px-2 py-1 rounded bg-[#15191F] border border-gray-700 text-white"
              />
            </div>
            <div className="text-gray-300">
              Kayıtlı Büyük Deprem: <strong className="text-white">{compareStats.countA}</strong> |
              En Büyük: <strong className="text-[#00FFCC]">{compareStats.maxA || '-'}</strong>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#0B0D10] border border-gray-800 space-y-2">
            <div className="font-semibold text-[#FF5500]">2. Dönem</div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={rangeBStart}
                onChange={(e) => setRangeBStart(Number(e.target.value))}
                className="w-24 px-2 py-1 rounded bg-[#15191F] border border-gray-700 text-white"
              />
              <span className="text-gray-500">-</span>
              <input
                type="number"
                value={rangeBEnd}
                onChange={(e) => setRangeBEnd(Number(e.target.value))}
                className="w-24 px-2 py-1 rounded bg-[#15191F] border border-gray-700 text-white"
              />
            </div>
            <div className="text-gray-300">
              Kayıtlı Büyük Deprem: <strong className="text-white">{compareStats.countB}</strong> |
              En Büyük: <strong className="text-[#FF5500]">{compareStats.maxB || '-'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Historical List */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#00FFCC]" />
            Tarihsel Büyük Deprem Arşivi
          </h3>
          <select
            value={faultFilter}
            onChange={(e) => setFaultFilter(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-gray-700 text-gray-200"
          >
            <option value="all">Tüm Fay Sistemleri</option>
            {faultSystems.map((fs) => (
              <option key={fs} value={fs}>
                {fs}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="py-2 pr-3">Tarih</th>
                <th className="py-2 pr-3">Deprem</th>
                <th className="py-2 pr-3">Büyüklük</th>
                <th className="py-2 pr-3">Derinlik</th>
                <th className="py-2 pr-3">Fay Sistemi</th>
                <th className="py-2">Etkilenen Bölgeler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {filtered.map((h) => (
                <tr key={h.id} className="hover:bg-white/5">
                  <td className="py-2.5 pr-3 text-gray-400 whitespace-nowrap">{h.dateStr}</td>
                  <td className="py-2.5 pr-3 font-medium text-white">{h.name}</td>
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#FF5500]">
                    M {h.mag.toFixed(1)}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-gray-300">{h.depthKm} km</td>
                  <td className="py-2.5 pr-3 text-[#00FFCC]">{h.faultSystem}</td>
                  <td className="py-2.5 text-gray-400">{h.affectedAreas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
