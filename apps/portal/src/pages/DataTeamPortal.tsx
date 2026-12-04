import { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ComposedChart,
  Line,
} from 'recharts';
import {
  BarChart3,
  Map as MapIcon,
  TrendingUp,
  MessageSquare,
  Award,
  FileSpreadsheet,
  Download,
  Lock,
} from 'lucide-react';
import { portalFetch } from '@/lib/api';
import { toast } from 'sonner';

export default function DataTeamPortal({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [tab, setTab] = useState<'KPI' | 'HEATMAP' | 'TRENDS' | 'VOICE' | 'PRODUCTS' | 'REPORTS'>('KPI');

  const [kpiData, setKpiData] = useState<any>(null);
  const [heatmap, setHeatmap] = useState<any[]>([]);
  const [selectedGov, setSelectedGov] = useState<any>(null);
  const [heatmapSkinFilter, setHeatmapSkinFilter] = useState('ALL');

  const [trends, setTrends] = useState<any>(null);
  const [horizon, setHorizon] = useState('3m');
  const [trendCategory, setTrendCategory] = useState('SKINCARE');

  const [voiceInsights, setVoiceInsights] = useState<any>(null);
  const [prodPerf, setProdPerf] = useState<any>(null);
  const [customReport, setCustomReport] = useState<any>(null);
  const [reportRegion, setReportRegion] = useState('ALL');

  useEffect(() => {
    if (tab === 'KPI') void portalFetch('/analytics/kpis').then(setKpiData);
    if (tab === 'HEATMAP') {
      void portalFetch(`/analytics/heatmap?skinType=${heatmapSkinFilter}`).then((res) => {
        setHeatmap(res.regions || []);
        if (res.regions?.length) setSelectedGov(res.regions[0]);
      });
    }
    if (tab === 'TRENDS') {
      void portalFetch(`/analytics/trends?horizon=${horizon}&category=${trendCategory}`).then(setTrends);
    }
    if (tab === 'VOICE') void portalFetch('/analytics/voice-insights').then(setVoiceInsights);
    if (tab === 'PRODUCTS') void portalFetch('/analytics/product-performance').then(setProdPerf);
    if (tab === 'REPORTS') {
      void portalFetch('/analytics/custom-report', {
        method: 'POST',
        body: JSON.stringify({ region: reportRegion }),
      }).then(setCustomReport);
    }
  }, [tab, heatmapSkinFilter, horizon, trendCategory, reportRegion]);

  const exportCsv = () => {
    if (!customReport?.summaryRows) return;
    const header = 'SKU,Product Name,Category,SubCategory,Price EGP,Recommended Count,Units Ordered\n';
    const rows = customReport.summaryRows
      .map(
        (r: any) =>
          `"${r.sku}","${r.productName}","${r.category}","${r.subCategory}",${r.priceEgp},${r.recommendedCount},${r.unitsOrdered}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Evalyzer_Market_Report_${reportRegion}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported CSV market report');
  };

  const densityColor = (val: number) => {
    if (val >= 85) return '#DC2626'; // High demand crimson
    if (val >= 72) return '#D4AF37'; // Strong demand gold
    return '#2563EB'; // Moderate demand blue
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#111214] text-stone-100">
      {/* Command Center Top Bar (Web_DataTeam.pdf Section 5: Dark analytical command center feel) */}
      <header className="bg-stone-950 border-b border-stone-800 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-xl text-white">Evalyzer Data Team Portal</span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-300 text-[11px] font-semibold">
            <Lock className="w-3 h-3" /> Anonymized Aggregate Stream
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-stone-400">{user.name}</span>
          <button
            onClick={onLogout}
            className="px-4 py-1.5 rounded-xl gold-btn font-bold text-xs cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Navigation Bar */}
        <div className="flex flex-wrap gap-2 bg-stone-900 p-2 rounded-2xl border border-stone-800">
          {[
            { id: 'KPI', label: 'Main KPI Dashboard', icon: BarChart3 },
            { id: 'HEATMAP', label: 'National Heatmap (Egypt)', icon: MapIcon },
            { id: 'TRENDS', label: 'Trend Prediction', icon: TrendingUp },
            { id: 'VOICE', label: 'Voice & Sentiment Insights', icon: MessageSquare },
            { id: 'PRODUCTS', label: 'Product & Affinity Matrix', icon: Award },
            { id: 'REPORTS', label: 'Custom Report Builder', icon: FileSpreadsheet },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                  tab === t.id ? 'gold-btn' : 'text-stone-400 hover:bg-stone-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. MAIN DASHBOARD */}
        {tab === 'KPI' && kpiData && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-stone-900 rounded-2xl border border-stone-800 p-5">
                <div className="text-xs uppercase text-stone-400 font-bold">Total Consultations</div>
                <div className="font-display text-3xl font-bold text-white mt-1">
                  {kpiData.kpis.totalConsultations}
                </div>
              </div>
              <div className="bg-stone-900 rounded-2xl border border-stone-800 p-5">
                <div className="text-xs uppercase text-stone-400 font-bold">Consumer Cohort Size</div>
                <div className="font-display text-3xl font-bold text-white mt-1">{kpiData.kpis.newUsers}</div>
              </div>
              <div className="bg-stone-900 rounded-2xl border border-stone-800 p-5">
                <div className="text-xs uppercase text-stone-400 font-bold">Top Performing Category</div>
                <div className="font-display text-3xl font-bold text-[#D4AF37] mt-1">
                  {kpiData.kpis.topPerformingCategory}
                </div>
              </div>
              <div className="bg-stone-900 rounded-2xl border border-stone-800 p-5">
                <div className="text-xs uppercase text-stone-400 font-bold">Recommendation Accuracy</div>
                <div className="font-display text-3xl font-bold text-emerald-400 mt-1">
                  {kpiData.kpis.recommendationAccuracy}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
                <h2 className="font-display text-xl font-bold">Daily Consultation & Conversion Volume</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={kpiData.dailyVolume}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="day" stroke="#a8a29e" />
                      <YAxis stroke="#a8a29e" />
                      <Tooltip contentStyle={{ backgroundColor: '#1c1917', borderColor: '#444' }} />
                      <Area type="monotone" dataKey="consultations" stroke="#D4AF37" fill="#D4AF37" fillOpacity={0.25} />
                      <Area type="monotone" dataKey="conversions" stroke="#10B981" fill="#10B981" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
                <h2 className="font-display text-xl font-bold">Top Trending Active Ingredients</h2>
                <div className="space-y-3">
                  {kpiData.topTrendingIngredients.map((ing: any, i: number) => (
                    <div key={ing.name} className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                      <span className="text-xs font-bold">
                        #{i + 1} · {ing.name}
                      </span>
                      <span className="text-xs font-mono text-[#D4AF37]">{ing.score} matches</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. NATIONAL HEATMAP (Interactive Egypt Governorate Map) */}
        {tab === 'HEATMAP' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold">Egypt National Demand Heatmap</h2>
                <select
                  value={heatmapSkinFilter}
                  onChange={(e) => setHeatmapSkinFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-stone-950 border border-stone-700 text-xs"
                >
                  <option value="ALL">All Skin Types</option>
                  <option value="OILY">Oily Skin</option>
                  <option value="DRY">Dry Skin</option>
                  <option value="COMBINATION">Combination Skin</option>
                </select>
              </div>

              {/* Stylized Interactive Map of Egypt */}
              <div className="relative w-full h-96 rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {/* Stylized Nile & Coastline Outline */}
                  <polygon
                    points="22,8 72,10 82,62 74,92 24,92 18,35"
                    fill="#18181b"
                    stroke="#3f3f46"
                    strokeWidth="0.8"
                  />
                  <path
                    d="M 54,12 Q 52,32 54,50 T 62,88"
                    fill="none"
                    stroke="#1d4ed8"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                  />

                  {heatmap.map((reg) => {
                    const isSelected = selectedGov?.code === reg.code;
                    return (
                      <g
                        key={reg.code}
                        onClick={() => setSelectedGov(reg)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={reg.x}
                          cy={reg.y}
                          r={Math.max(4, reg.demandDensity / 13)}
                          fill={densityColor(reg.demandDensity)}
                          fillOpacity={0.78}
                          stroke={isSelected ? '#FFFFFF' : 'none'}
                          strokeWidth={1.2}
                        />
                        <text
                          x={reg.x}
                          y={reg.y - 6}
                          textAnchor="middle"
                          fontSize="3.2"
                          fill="#e7e5e4"
                          fontWeight="bold"
                        >
                          {reg.nameEn}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="absolute bottom-3 left-4 flex items-center gap-4 text-[11px] bg-stone-900/90 px-3 py-1.5 rounded-xl border border-stone-800">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> High Demand (85+)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]" /> Strong (72–84)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Emerging (&lt;72)
                  </span>
                </div>
              </div>
            </div>

            {/* Regional Drilldown Sidebar */}
            <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
              {selectedGov ? (
                <>
                  <span className="text-xs font-bold uppercase text-[#D4AF37]">Regional Intelligence</span>
                  <h3 className="font-display text-2xl font-bold">
                    {selectedGov.nameEn} ({selectedGov.nameAr})
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-stone-950 flex justify-between">
                      <span className="text-stone-400">Demand Density Score</span>
                      <strong>{selectedGov.demandDensity} / 100</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-stone-950 flex justify-between">
                      <span className="text-stone-400">Anonymized Consultations</span>
                      <strong>{selectedGov.consultationsCount}</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-stone-950 flex justify-between">
                      <span className="text-stone-400">Top Local Concern</span>
                      <strong className="text-[#D4AF37]">{selectedGov.topConcern}</strong>
                    </div>
                    <div className="p-3 rounded-xl bg-stone-950 flex justify-between">
                      <span className="text-stone-400">Regional Revenue</span>
                      <strong>{selectedGov.revenueEgp} EGP</strong>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {/* 3. TREND PREDICTION WITH CONFIDENCE INTERVALS */}
        {tab === 'TRENDS' && trends && (
          <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">Market Trend Forecasts</h2>
                <p className="text-xs text-stone-400">
                  Historical trajectory + AI demand forecast with 92% confidence band
                </p>
              </div>
              <div className="flex gap-2">
                {['1m', '3m', '6m'].map((h) => (
                  <button
                    key={h}
                    onClick={() => setHorizon(h)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      horizon === h ? 'gold-btn' : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    {h.toUpperCase()}
                  </button>
                ))}
                <select
                  value={trendCategory}
                  onChange={(e) => setTrendCategory(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-stone-950 border border-stone-700 text-xs"
                >
                  <option value="SKINCARE">Skincare</option>
                  <option value="HAIRCARE">Haircare</option>
                </select>
              </div>
            </div>

            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trends.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="period" stroke="#a8a29e" />
                  <YAxis stroke="#a8a29e" />
                  <Tooltip contentStyle={{ backgroundColor: '#1c1917', borderColor: '#444' }} />
                  <Area type="monotone" dataKey="upperBound" stroke="none" fill="#D4AF37" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="lowerBound" stroke="none" fill="#111214" fillOpacity={0.8} />
                  <Line type="monotone" dataKey="predicted" stroke="#D4AF37" strokeWidth={3} />
                  <Line type="monotone" dataKey="actual" stroke="#10B981" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 4. VOICE & SENTIMENT INSIGHTS */}
        {tab === 'VOICE' && voiceInsights && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold">Consumer Voice Analysis (Word Cloud)</h2>
              <div className="flex flex-wrap gap-3 pt-2">
                {voiceInsights.wordCloud.map((w: any) => (
                  <span
                    key={w.text}
                    className="px-3.5 py-1.5 rounded-full bg-stone-950 border border-stone-700 text-[#D4AF37] font-bold"
                    style={{ fontSize: `${Math.min(22, 11 + w.weight * 1.5)}px` }}
                  >
                    {w.text}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold">Consumer Sentiment Breakdown</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={voiceInsights.sentiment}>
                    <XAxis dataKey="label" stroke="#a8a29e" />
                    <YAxis stroke="#a8a29e" />
                    <Tooltip contentStyle={{ backgroundColor: '#1c1917', borderColor: '#444' }} />
                    <Bar dataKey="count" fill="#D4AF37" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* 5. PRODUCT PERFORMANCE & AFFINITY MATRIX */}
        {tab === 'PRODUCTS' && prodPerf && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-3">
                <h2 className="font-display text-xl font-bold">Top Performing Products</h2>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {prodPerf.top10.map((p: any, idx: number) => (
                    <div key={p.id} className="p-3 rounded-xl bg-stone-950 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[#D4AF37] font-bold mr-2">#{idx + 1}</span>
                        <span className="font-semibold">{p.name}</span>
                      </div>
                      <span className="font-mono text-stone-400">
                        {p.timesRecommended} recs · {p.unitsSold} sold
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-3">
                <h2 className="font-display text-xl font-bold">Product Co-Purchase Affinity Matrix</h2>
                <div className="space-y-2">
                  {prodPerf.affinityMatrix.map((pair: any, i: number) => (
                    <div key={i} className="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs flex items-center justify-between gap-2">
                      <span className="truncate">
                        {pair.productA} <strong>+</strong> {pair.productB}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-950 text-[#D4AF37] font-bold shrink-0">
                        {pair.coPurchases}x paired
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-3">
              <h3 className="font-display text-xl font-bold">Optimization Candidates</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {prodPerf.underperforming.map((u: any) => (
                  <div key={u.id} className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-1.5 text-xs">
                    <div className="font-bold text-white">{u.name}</div>
                    <div className="text-stone-400">{u.diagnosticReason}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. CUSTOM REPORT BUILDER & EXPORT */}
        {tab === 'REPORTS' && customReport && (
          <div className="bg-stone-900 rounded-3xl border border-stone-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">Custom Market Report Builder</h2>
                <p className="text-xs text-stone-400">
                  AnonymizedConsultations: {customReport.totals.anonymizedConsultations} · Revenue:{' '}
                  {customReport.totals.grossRevenueEgp} EGP
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <select
                  value={reportRegion}
                  onChange={(e) => setReportRegion(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-stone-950 border border-stone-700 text-xs"
                >
                  <option value="ALL">All Egypt Regions</option>
                  <option value="CAIRO">Cairo</option>
                  <option value="ALEXANDRIA">Alexandria</option>
                  <option value="GIZA">Giza</option>
                </select>
                <button
                  onClick={exportCsv}
                  className="px-4 py-2 rounded-xl gold-btn font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl border border-stone-700 text-xs font-bold cursor-pointer"
                >
                  Print / PDF
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-stone-400 uppercase">
                    <th className="py-2.5">SKU</th>
                    <th className="py-2.5">Product</th>
                    <th className="py-2.5">Category</th>
                    <th className="py-2.5">Price</th>
                    <th className="py-2.5">Recommended</th>
                    <th className="py-2.5">Units Sold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800">
                  {customReport.summaryRows.map((r: any) => (
                    <tr key={r.sku}>
                      <td className="py-3 font-mono">{r.sku}</td>
                      <td className="py-3 font-bold">{r.productName}</td>
                      <td className="py-3">{r.category} · {r.subCategory}</td>
                      <td className="py-3">{r.priceEgp} EGP</td>
                      <td className="py-3">{r.recommendedCount}</td>
                      <td className="py-3 font-bold text-[#D4AF37]">{r.unitsOrdered}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
