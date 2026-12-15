import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { LegislationItem } from '../types';

interface VisualizationsProps {
  data: LegislationItem[];
  selectedDomain: string;
}

const matchesSelectedDomain = (item: LegislationItem, selectedDomain: string): boolean => {
  if (selectedDomain === 'All') return true;
  const target = selectedDomain.toLowerCase();
  return (item.management_domain || '')
    .split(';')
    .some(d => d.trim().toLowerCase() === target);
};

const Visualizations: React.FC<VisualizationsProps> = ({ data, selectedDomain }) => {
  const [activeTab, setActiveTab] = useState<'keywords' | 'iucn' | 'clause' | 'realm' | 'igt'>('keywords');

  const keywordFreqData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const keywords = (item.mgmt_d_keyword?.split(';') || [])
        .map(k => k.trim())
        .filter(k => k.length > 2);
      keywords.forEach(k => { counts[k] = (counts[k] || 0) + 1; });
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [data, selectedDomain]);

  const threatData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const labels = (item.iucn_threat || '').split(';').map(t => t.trim()).filter(Boolean);
      labels.forEach(label => {
        if (label && label !== 'Unspecified') {
          counts[label] = (counts[label] || 0) + 1;
        }
      });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, selectedDomain]);

  const clauseTypeData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const types = (item.clause_type || '').split(';').map(c => c.trim()).filter(Boolean);
      types.forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [data, selectedDomain]);

  const realmData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const realms = (item.ecosystem_realm || '').split(';').map(r => r.trim()).filter(Boolean);
      realms.forEach(r => { counts[r] = (counts[r] || 0) + 1; });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, selectedDomain]);

  const scaleData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const scales = (item.spatial_scale || '').split(';').map(s => s.trim()).filter(Boolean);
      scales.forEach(s => { counts[s] = (counts[s] || 0) + 1; });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, selectedDomain]);

  const deonticData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const mods = (item.deontic_modality || '').split(';').map(m => m.trim()).filter(Boolean);
      mods.forEach(m => { counts[m] = (counts[m] || 0) + 1; });
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, selectedDomain]);

  const igtTypeData = useMemo(() => {
    const counts: Record<string, number> = {};
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      const val = (item.igt_statement_type || '').trim();
      if (val) {
        counts[val] = (counts[val] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [data, selectedDomain]);

  if (data.length === 0) {
    return <div className="p-6 text-center text-gray-400 text-sm">No data to visualize.</div>;
  }

  return (
    <div className="space-y-3">
      <div className="border-t border-gray-200 pt-3">
        <div className="flex flex-wrap gap-1.5 mb-2">
          <button
            onClick={() => setActiveTab('keywords')}
            className={`px-2.5 py-1 text-[10px] font-semibold rounded border ${activeTab === 'keywords' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            Keywords
          </button>
          <button
            onClick={() => setActiveTab('iucn')}
            className={`px-2.5 py-1 text-[10px] font-semibold rounded border ${activeTab === 'iucn' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            IUCN
          </button>
          <button
            onClick={() => setActiveTab('clause')}
            className={`px-2.5 py-1 text-[10px] font-semibold rounded border ${activeTab === 'clause' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            Clause Type
          </button>
          <button
            onClick={() => setActiveTab('realm')}
            className={`px-2.5 py-1 text-[10px] font-semibold rounded border ${activeTab === 'realm' ? 'bg-teal-800 text-white border-teal-800' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            Realm / Scale
          </button>
          <button
            onClick={() => setActiveTab('igt')}
            className={`px-2.5 py-1 text-[10px] font-semibold rounded border ${activeTab === 'igt' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            IGT / Deontic
          </button>
        </div>

        {activeTab === 'keywords' && (
          <div style={{ height: '260px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={keywordFreqData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 9, fontWeight: 600, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                />
                <Bar dataKey="value" fill="#2C3E50" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {activeTab === 'iucn' && (
          <div style={{ height: '260px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={threatData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={140}
                  tick={{ fontSize: 9, fontWeight: 600, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                />
                <Bar dataKey="value" fill="#2C3E50" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {activeTab === 'clause' && (
          <div style={{ height: '260px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clauseTypeData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 9, fontWeight: 600, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                />
                <Bar dataKey="value" fill="#2C3E50" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {activeTab === 'realm' && (
          <div className="space-y-3">
            <div>
              <div className="text-[10px] font-bold text-teal-800 uppercase tracking-wider mb-1">Ecosystem Realm</div>
              {realmData.length === 0 ? (
                <div className="text-xs text-gray-400 py-4 text-center">No ecosystem realm tags in view</div>
              ) : (
                <div style={{ height: '140px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={realmData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 9, fontWeight: 600, fill: '#0f766e' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      />
                      <Bar dataKey="value" fill="#0f766e" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div>
              <div className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider mb-1">Spatial Scale</div>
              {scaleData.length === 0 ? (
                <div className="text-xs text-gray-400 py-4 text-center">No spatial scale tags in view</div>
              ) : (
                <div style={{ height: '140px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scaleData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={130}
                        tick={{ fontSize: 9, fontWeight: 600, fill: '#4338ca' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      />
                      <Bar dataKey="value" fill="#4338ca" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'igt' && (
          <div className="space-y-3">
            <div>
              <div className="text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">Deontic Modality</div>
              {deonticData.length === 0 ? (
                <div className="text-xs text-gray-400 py-4 text-center">No deontic modality tags in view</div>
              ) : (
                <div style={{ height: '130px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deonticData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={100}
                        tick={{ fontSize: 9, fontWeight: 600, fill: '#334155' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      />
                      <Bar dataKey="value" fill="#475569" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div>
              <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-1">IGT Statement Type</div>
              {igtTypeData.length === 0 ? (
                <div className="text-xs text-gray-400 py-4 text-center">No actionable IGT statements in view</div>
              ) : (
                <div style={{ height: '110px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={igtTypeData} layout="vertical" margin={{ left: 0, right: 10, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={100}
                        tick={{ fontSize: 9, fontWeight: 600, fill: '#065f46' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                      />
                      <Bar dataKey="value" fill="#059669" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(Visualizations);
