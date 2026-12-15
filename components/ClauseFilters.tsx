import React from 'react';
import { FilterOption } from '../types';

type FilterChangeKey =
  | 'clauseType'
  | 'actionableType'
  | 'responsibleOfficial'
  | 'discretionType'
  | 'ecosystemRealm'
  | 'spatialScale'
  | 'scope'
  | 'deonticModality'
  | 'igtStatementType';

interface ClauseFiltersProps {
  clauseType: string;
  actionableType: string;
  responsibleOfficial: string;
  discretionType: string;
  ecosystemRealm: string;
  spatialScale: string;
  scope: string;
  deonticModality: string;
  igtStatementType: string;
  includeInherited: boolean;
  clauseTypeOptions: FilterOption[];
  actionableTypeOptions: FilterOption[];
  responsibleOfficialOptions: FilterOption[];
  discretionTypeOptions: FilterOption[];
  ecosystemRealmOptions: FilterOption[];
  spatialScaleOptions: FilterOption[];
  scopeOptions: FilterOption[];
  deonticModalityOptions: FilterOption[];
  igtStatementTypeOptions: FilterOption[];
  onFilterChange: (key: FilterChangeKey, value: string) => void;
  onToggleInherited: (checked: boolean) => void;
}

const formatDeonticOption = (option: FilterOption): string => {
  const displayName = option.name === 'All' ? 'None Selected' : option.name;
  const lowerName = option.name.toLowerCase();
  let prefix = '';
  if (lowerName === 'mandatory') {
    prefix = '🔴 ';
  } else if (lowerName === 'discretionary') {
    prefix = '🟡 ';
  } else if (lowerName === 'prohibitive') {
    prefix = '🟣 ';
  }
  return `${prefix}${displayName} (${option.count})`;
};

const ClauseFilters: React.FC<ClauseFiltersProps> = ({
  clauseType,
  actionableType,
  responsibleOfficial,
  discretionType,
  ecosystemRealm,
  spatialScale,
  scope,
  deonticModality,
  igtStatementType,
  includeInherited,
  clauseTypeOptions,
  actionableTypeOptions,
  responsibleOfficialOptions,
  discretionTypeOptions,
  ecosystemRealmOptions,
  spatialScaleOptions,
  scopeOptions,
  deonticModalityOptions,
  igtStatementTypeOptions,
  onFilterChange,
  onToggleInherited,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-3 p-4 border-t border-gray-200 bg-teal-50/40 rounded-lg">
        <h4 className="text-xs font-bold text-teal-900 uppercase tracking-widest">
          Ecosystem &amp; Scope Filters
        </h4>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Ecosystem Realm</label>
          <select
            value={ecosystemRealm}
            onChange={(e) => onFilterChange('ecosystemRealm', e.target.value)}
            className="w-full bg-white border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-teal-500 outline-none"
          >
            {ecosystemRealmOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Spatial Scale</label>
          <select
            value={spatialScale}
            onChange={(e) => onFilterChange('spatialScale', e.target.value)}
            className="w-full bg-white border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            {spatialScaleOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Salmon Scope</label>
          <select
            value={scope}
            onChange={(e) => onFilterChange('scope', e.target.value)}
            className="w-full bg-white border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {scopeOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-3 p-4 border-t border-gray-200 bg-gray-100 rounded-lg">
        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-widest">
          Clause &amp; IGT Filters
        </h4>

        <label className="flex items-center gap-2 text-[11px] text-gray-700 cursor-pointer bg-white px-2.5 py-2 rounded border border-gray-200">
          <input
            type="checkbox"
            checked={includeInherited}
            onChange={(e) => onToggleInherited(e.target.checked)}
            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="font-semibold">Include parent-inherited labels</span>
        </label>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Clause Type</label>
          <select
            value={clauseType}
            onChange={(e) => onFilterChange('clauseType', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {clauseTypeOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">
            Deontic Modality (All Clauses)
          </label>
          <select
            value={deonticModality}
            onChange={(e) => onFilterChange('deonticModality', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {deonticModalityOptions.map(option => (
              <option key={option.name} value={option.name}>
                {formatDeonticOption(option)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">
            IGT Statement Type
          </label>
          <select
            value={igtStatementType}
            onChange={(e) => onFilterChange('igtStatementType', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            {igtStatementTypeOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All'
                  ? `None Selected (${option.count})`
                  : option.name === 'Rule'
                  ? `Rule (with Or Else) (${option.count})`
                  : `${option.name} (${option.count})`}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Actionable Type</label>
          <select
            value={actionableType}
            onChange={(e) => onFilterChange('actionableType', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {actionableTypeOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Responsible Official</label>
          <select
            value={responsibleOfficial}
            onChange={(e) => onFilterChange('responsibleOfficial', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {responsibleOfficialOptions.map(option => (
              <option key={option.name} value={option.name}>
                {option.name === 'All' ? 'None Selected' : option.name} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">
            Discretion Type (Actionable){' '}
            <span className="inline-flex items-center gap-1">
              <span className="text-[9px] normal-case">[</span>
              <svg className="w-2.5 h-2.5 text-red-500 inline" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              <svg className="w-2.5 h-2.5 text-yellow-500 inline" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              <svg className="w-2.5 h-2.5 text-purple-600 inline" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              <span className="text-[9px] normal-case">]</span>
            </span>
          </label>
          <select
            value={discretionType}
            onChange={(e) => onFilterChange('discretionType', e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {discretionTypeOptions.map(option => (
              <option key={option.name} value={option.name}>
                {formatDeonticOption(option)}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export default ClauseFilters;
