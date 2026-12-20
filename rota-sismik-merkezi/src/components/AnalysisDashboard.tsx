import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import { Activity, AlertTriangle, ArrowDownCircle, Flame } from 'lucide-react';
import type { EarthquakeEvent, RegionFilter } from '../types/seismic';
import { isInRegion } from '../services/seismicApi';

interface AnalysisDashboardProps {
  events: EarthquakeEvent[];
}

export const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({ events }) => {
  const stats = useMemo(() => {
    const now = Date.now();
    const c24h = events.filter((e) => now - e.time <= 24 * 3600 * 1000).length;
    const c7d = events.filter((e) => now - e.time <= 7 * 24 * 3600 * 1000).length;
    const c30d = events.length;

    let maxMag: EarthquakeEvent | null = null;
    let maxDepth: EarthquakeEvent | null = null;

    for (const ev of events) {
      if (!maxMag || ev.mag > maxMag.mag) maxMag = ev;
      if (!maxDepth || ev.depthKm > maxDepth.depthKm) maxDepth = ev;
    }

    const magBuckets = [
      { name: '< 2.0', count: 0 },
      { name: '2.0 - 2.9', count: 0 },
      { name: '3.0 - 3.9', count: 0 },
      { name: '4.0 - 4.9', count: 0 },
      { name: '5.0+', count: 0 },
    ];
    const depthBuckets = [
      { name: '0-10 km', count: 0 },
      { name: '10-30 km', count: 0 },
      { name: '30-70 km', count: 0 },
      { name: '70+ km', count: 0 },
    ];

    const timelineMap = new Map<string, number>();
    for (const ev of events) {
      if (ev.mag < 2) magBuckets[0].count++;
      else if (ev.mag < 3) magBuckets[1].count++;
      else if (ev.mag < 4) magBuckets[2].count++;
      else if (ev.mag < 5) magBuckets[3].count++;
      else magBuckets[4].count++;

      if (ev.depthKm <= 10) depthBuckets[0].count++;
      else if (ev.depthKm <= 30) depthBuckets[1].count++;
      else if (ev.depthKm <= 70) depthBuckets[2].count++;
      else depthBuckets[3].count++;

      const dayKey = new Date(ev.time).toISOString().slice(0, 10);
      timelineMap.set(dayKey, (timelineMap.get(dayKey) || 0) + 1);
    }

    const timeSeries = Array.from(timelineMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date: date.slice(5), count }));

    return { c24h, c7d, c30d, maxMag, maxDepth, magBuckets, depthBuckets, timeSeries };
  }, [events]);

  return (
    <div className="space-y-4">
      {/* Scientific Disclaimer */}
      <div className="flex items-start gap-3 p-3 rounded-lg bg-[#15191F] border border-[#FF5500]/40 text-xs text-gray-300">
        <AlertTriangle className="w-4 h-4 text-[#FF5500] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">Bilimsel Değerlendirme Notu:</span> Deprem
          sayısındaki bölgesel artışlar tek başına büyük bir depremin habercisi olarak
          yorumlanamaz. Sismik kümelenmeler ve artçı dizileri istatistiksel olarak izlenir;
          kesin deprem tahmini yapılamaz.
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800">
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#00FFCC]" /> Son 24 Saat
          </div>
          <div className="text-2xl font-bold text-white mt-1">{stats.c24h}</div>
        </div>
        <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800">
          <div className="text-xs text-gray-400">Son 7 Gün</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.c7d}</div>
        </div>
        <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800">
          <div className="text-xs text-gray-400">Seçili Katalog</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.c30d}</div>
        </div>
        <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800">
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#FF5500]" /> En Büyük Deprem
          </div>
          <div className="text-xl font-bold text-[#FF5500] mt-1">
            {stats.maxMag ? `M ${stats.maxMag.mag.toFixed(1)}` : '-'}
          </div>
          <div className="text-[11px] text-gray-400 truncate">
            {stats.maxMag?.place || 'Veri yok'}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#15191F] border border-gray-800 col-span-2 lg:col-span-1">
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <ArrowDownCircle className="w-3.5 h-3.5 text-[#00FFCC]" /> En Derin Deprem
          </div>
          <div className="text-xl font-bold text-[#00FFCC] mt-1">
            {stats.maxDepth ? `${stats.maxDepth.depthKm.toFixed(1)} km` : '-'}
          </div>
          <div className="text-[11px] text-gray-400 truncate">
            {stats.maxDepth?.place || 'Veri yok'}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300 mb-3">
            Büyüklük Dağılımı
          </h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.magBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222831" />
                <XAxis dataKey="name" stroke="#9CA3AF" fontSize={11} />
                <YAxis stroke="#9CA3AF" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0D10', border: '1px solid #374151', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#FF5500" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300 mb-3">
            Derinlik Dağılımı
          </h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.depthBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222831" />
                <XAxis dataKey="name" stroke="#9CA3AF" fontSize={11} />
                <YAxis stroke="#9CA3AF" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0D10', border: '1px solid #374151', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#00FFCC" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300 mb-3">
            Zaman Bazlı Sismik Aktivite
          </h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222831" />
                <XAxis dataKey="date" stroke="#9CA3AF" fontSize={11} />
                <YAxis stroke="#9CA3AF" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0D10', border: '1px solid #374151', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#00FFCC"
                  fill="#00FFCC"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      {/* Regional Comparison */}
      <div className="p-4 rounded-xl bg-[#15191F] border border-gray-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300 mb-3">
          Bölgesel Sismik Aktivite Karşılaştırması
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(
            [
              { id: 'marmara', label: 'Marmara Bölgesi' },
              { id: 'ege', label: 'Ege Bölgesi' },
              { id: 'dogu_anadolu', label: 'Doğu Anadolu' },
            ] as { id: RegionFilter; label: string }[]
          ).map((reg) => {
            const list = events.filter((e) => isInRegion(e.lat, e.lon, reg.id));
            const maxM = list.reduce((m, x) => Math.max(m, x.mag), 0);
            const avgD =
              list.length > 0
                ? list.reduce((s, x) => s + x.depthKm, 0) / list.length
                : 0;
            return (
              <div
                key={reg.id}
                className="p-3 rounded-lg bg-[#0B0D10] border border-gray-800 space-y-1"
              >
                <div className="font-semibold text-[#00FFCC]">{reg.label}</div>
                <div className="text-gray-300">
                  Deprem Sayısı: <strong className="text-white">{list.length}</strong>
                </div>
                <div className="text-gray-300">
                  En Büyük: <strong className="text-[#FF5500]">{maxM ? `M ${maxM.toFixed(1)}` : '-'}</strong>
                </div>
                <div className="text-gray-400">
                  Ort. Derinlik: {avgD ? `${avgD.toFixed(1)} km` : '-'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
