import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { LegislationItem } from '../types';
import { JURISDICTION_COLORS } from '../constants';

export type ChartFilterDimension =
  | 'jurisdiction'
  | 'keyword'
  | 'clauseType'
  | 'ecosystemRealm'
  | 'spatialScale'
  | 'deonticModality'
  | 'igtStatementType';

export interface ActiveChartFilters {
  jurisdiction: string;
  clauseType: string;
  ecosystemRealm: string;
  spatialScale: string;
  deonticModality: string;
  igtStatementType: string;
  searchTerm: string;
}

interface VisualizationsProps {
  data: LegislationItem[];
  selectedDomain: string;
  expanded?: boolean;
  activeFilters?: ActiveChartFilters;
  onBarSelect?: (dimension: ChartFilterDimension, value: string) => void;
}

const matchesSelectedDomain = (item: LegislationItem, selectedDomain: string): boolean => {
  if (selectedDomain === 'All') return true;
  const target = selectedDomain.toLowerCase();
  return (item.management_domain || '')
    .split(';')
    .some(d => d.trim().toLowerCase() === target);
};

const extractBarName = (barData: unknown): string | undefined => {
  const entry = barData as { name?: string; payload?: { name?: string } } | null;
  return entry?.payload?.name ?? entry?.name;
};

interface ChartCardProps {
  title: string;
  subtitle?: string;
  height: number;
  data: Array<{ name: string; value: number }>;
  fill: string;
  yWidth: number;
  labelColor?: string;
  activeValue?: string;
  colorByName?: (name: string) => string;
  emptyText?: string;
  onClickBar?: (value: string) => void;
}

const ChartBlock: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  height,
  data,
  fill,
  yWidth,
  labelColor = '#475569',
  activeValue,
  colorByName,
  emptyText = 'No matching data in view',
  onClickBar
}) => {
  const isFiltered = !!activeValue && activeValue !== 'All' && activeValue !== '';
  return (
    <div>
      {(title || subtitle) && (
        <div className="flex items-baseline justify-between mb-1.5">
          <div className="text-[11px] font-bold text-gray-800 uppercase tracking-wider">{title}</div>
          {subtitle && <div className="text-[10px] text-gray-500">{subtitle}</div>}
        </div>
      )}
      {data.length === 0 ? (
        <div className="text-xs text-gray-400 py-8 text-center bg-gray-50 rounded border border-dashed border-gray-200">
          {emptyText}
        </div>
      ) : (
        <div style={{ height: `${height}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16, top: 2, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fontSize: 9, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={yWidth}
                tick={{ fontSize: 10, fontWeight: 600, fill: labelColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
              />
              <Bar
                dataKey="value"
                radius={[0, 4, 4, 0]}
                cursor={onClickBar ? 'pointer' : undefined}
                onClick={
                  onClickBar
                    ? (barData: unknown) => {
                        const name = extractBarName(barData);
                        if (name) onClickBar(name);
                      }
                    : undefined
                }
              >
                {data.map((entry) => {
                  const baseColor = colorByName ? colorByName(entry.name) : fill;
                  const isActive = isFiltered && entry.name.toLowerCase() === activeValue!.toLowerCase();
                  const opacity = isFiltered ? (isActive ? 1 : 0.35) : 1;
                  return <Cell key={entry.name} fill={baseColor} fillOpacity={opacity} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

const Visualizations: React.FC<VisualizationsProps> = ({
  data,
  selectedDomain,
  expanded = false,
  activeFilters,
  onBarSelect
}) => {
  const [activeTab, setActiveTab] = useState<'keywords' | 'iucn' | 'clause' | 'realm' | 'igt'>('keywords');

  const jurisdictionData = useMemo(() => {
    const statSets = {
      Federal: new Set<number>(),
      Provincial: new Set<number>(),
    };
    data.forEach(item => {
      if (!matchesSelectedDomain(item, selectedDomain)) return;
      if (item.jurisdiction === 'Federal') statSets.Federal.add(item.legislation_id);
      if (item.jurisdiction === 'Provincial') statSets.Provincial.add(item.legislation_id);
    });
    return [
      { name: 'Federal', value: statSets.Federal.size },
      { name: 'Provincial', value: statSets.Provincial.size },
    ].filter(d => d.value > 0);
  }, [data, selectedDomain]);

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
      .slice(0, expanded ? 12 : 8);
  }, [data, selectedDomain, expanded]);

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
      .sort((a, b) => b.value - a.value)
      .slice(0, expanded ? 12 : 10);
  }, [data, selectedDomain, expanded]);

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

  const deonticColor = (name: string) => {
    const lower = name.toLowerCase();
    if (lower === 'mandatory') return '#dc2626';
    if (lower === 'discretionary') return '#ca8a04';
    if (lower === 'prohibitive') return '#7c3aed';
    return '#475569';
  };

  if (data.length === 0) {
    return <div className="p-6 text-center text-gray-400 text-sm">No data to visualize for the current filters.</div>;
  }

  if (expanded) {
    return (
      <div className="space-y-4">
        {onBarSelect && (
          <p className="text-[11px] text-gray-500">
            Click any bar in the charts below to toggle that filter across all sections and KPIs.
          </p>
        )}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Federal vs. Provincial Split"
              subtitle="Unique statutes"
              height={160}
              data={jurisdictionData}
              fill="#2C3E50"
              yWidth={90}
              activeValue={activeFilters?.jurisdiction}
              colorByName={(name) => JURISDICTION_COLORS[name] || '#64748b'}
              onClickBar={onBarSelect ? (val) => onBarSelect('jurisdiction', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Top Management Keywords"
              subtitle="Clause mentions"
              height={260}
              data={keywordFreqData}
              fill="#2C3E50"
              yWidth={145}
              activeValue={activeFilters?.searchTerm}
              onClickBar={onBarSelect ? (val) => onBarSelect('keyword', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="IUCN-CMP Direct Threats"
              subtitle="Clause labels"
              height={260}
              data={threatData}
              fill="#15803d"
              yWidth={185}
              labelColor="#166534"
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Clause Types (IGT-Aligned)"
              subtitle="Click to filter"
              height={240}
              data={clauseTypeData}
              fill="#334155"
              yWidth={175}
              activeValue={activeFilters?.clauseType}
              colorByName={(name) => (name === 'Enforcement & Sanctions' ? '#be123c' : '#334155')}
              onClickBar={onBarSelect ? (val) => onBarSelect('clauseType', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Ecosystem Realm"
              subtitle="Clause labels"
              height={190}
              data={realmData}
              fill="#0f766e"
              yWidth={145}
              labelColor="#0f766e"
              activeValue={activeFilters?.ecosystemRealm}
              onClickBar={onBarSelect ? (val) => onBarSelect('ecosystemRealm', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Spatial Scale"
              subtitle="Clause labels"
              height={190}
              data={scaleData}
              fill="#4338ca"
              yWidth={165}
              labelColor="#4338ca"
              activeValue={activeFilters?.spatialScale}
              onClickBar={onBarSelect ? (val) => onBarSelect('spatialScale', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="Deontic Modality"
              subtitle="All clauses"
              height={170}
              data={deonticData}
              fill="#475569"
              yWidth={110}
              activeValue={activeFilters?.deonticModality}
              colorByName={deonticColor}
              onClickBar={onBarSelect ? (val) => onBarSelect('deonticModality', val) : undefined}
            />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <ChartBlock
              title="IGT Statement Type"
              subtitle="Actionable clauses"
              height={170}
              data={igtTypeData}
              fill="#059669"
              yWidth={100}
              labelColor="#065f46"
              activeValue={activeFilters?.igtStatementType}
              colorByName={(name) => (name === 'Rule' ? '#059669' : '#64748b')}
              emptyText="No actionable IGT statements in view"
              onClickBar={onBarSelect ? (val) => onBarSelect('igtStatementType', val) : undefined}
            />
          </div>
        </div>
      </div>
    );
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

        {onBarSelect && (
          <div className="text-[9px] text-gray-400 mb-1.5">Click any bar to filter</div>
        )}

        {activeTab === 'keywords' && (
          <ChartBlock
            title=""
            height={250}
            data={keywordFreqData}
            fill="#2C3E50"
            yWidth={115}
            activeValue={activeFilters?.searchTerm}
            onClickBar={onBarSelect ? (val) => onBarSelect('keyword', val) : undefined}
          />
        )}

        {activeTab === 'iucn' && (
          <ChartBlock
            title=""
            height={250}
            data={threatData}
            fill="#15803d"
            yWidth={135}
            labelColor="#166534"
          />
        )}

        {activeTab === 'clause' && (
          <ChartBlock
            title=""
            height={250}
            data={clauseTypeData}
            fill="#334155"
            yWidth={130}
            activeValue={activeFilters?.clauseType}
            colorByName={(name) => (name === 'Enforcement & Sanctions' ? '#be123c' : '#334155')}
            onClickBar={onBarSelect ? (val) => onBarSelect('clauseType', val) : undefined}
          />
        )}

        {activeTab === 'realm' && (
          <div className="space-y-3">
            <ChartBlock
              title="Ecosystem Realm"
              height={140}
              data={realmData}
              fill="#0f766e"
              yWidth={115}
              labelColor="#0f766e"
              activeValue={activeFilters?.ecosystemRealm}
              onClickBar={onBarSelect ? (val) => onBarSelect('ecosystemRealm', val) : undefined}
            />
            <ChartBlock
              title="Spatial Scale"
              height={140}
              data={scaleData}
              fill="#4338ca"
              yWidth={125}
              labelColor="#4338ca"
              activeValue={activeFilters?.spatialScale}
              onClickBar={onBarSelect ? (val) => onBarSelect('spatialScale', val) : undefined}
            />
          </div>
        )}

        {activeTab === 'igt' && (
          <div className="space-y-3">
            <ChartBlock
              title="Deontic Modality"
              height={130}
              data={deonticData}
              fill="#475569"
              yWidth={95}
              activeValue={activeFilters?.deonticModality}
              colorByName={deonticColor}
              onClickBar={onBarSelect ? (val) => onBarSelect('deonticModality', val) : undefined}
            />
            <ChartBlock
              title="IGT Statement Type"
              height={110}
              data={igtTypeData}
              fill="#059669"
              yWidth={90}
              labelColor="#065f46"
              activeValue={activeFilters?.igtStatementType}
              colorByName={(name) => (name === 'Rule' ? '#059669' : '#64748b')}
              emptyText="No actionable IGT statements in view"
              onClickBar={onBarSelect ? (val) => onBarSelect('igtStatementType', val) : undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(Visualizations);
