import React, { useState, useMemo, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { LegislationItem, FilterState, FilterOption } from './types';
import Sidebar from './components/Sidebar';
import Visualizations, { ChartFilterDimension } from './components/Visualizations';
import LegislationList from './components/LegislationList';
import ClauseFilters from './components/ClauseFilters';
import * as dataService from './services/dataService';

const DEFAULT_FILTERS: FilterState = {
  jurisdiction: 'All',
  managementDomain: 'All',
  searchTerm: '',
  actName: 'All',
  legislationName: 'All',
  clauseType: 'All',
  actionableType: 'All',
  responsibleOfficial: 'All',
  discretionType: 'All',
  ecosystemRealm: 'All',
  spatialScale: 'All',
  scope: 'All',
  deonticModality: 'All',
  igtStatementType: 'All',
  includeInherited: true
};

const EXPORT_COLUMNS: Array<keyof LegislationItem> = [
  'legislation_id',
  'jurisdiction',
  'legislation_type',
  'act_name',
  'legislation_name',
  'agencies',
  'last_amended_date',
  'section',
  'heading',
  'paragraph_id',
  'parent_paragraph_id',
  'clause_depth',
  'element_type',
  'paragraph',
  'management_domain',
  'mgmt_d_keyword',
  'iucn_threat',
  'scope',
  'ecosystem_realm',
  'spatial_scale',
  'clause_type',
  'deontic_modality',
  'actionable_type',
  'responsible_official',
  'discretion_type',
  'igt_statement_type',
  'has_condition',
  'has_or_else',
  'context_source',
  'label_sources',
  'url'
];

const buildCleanExportRows = (rows: LegislationItem[]): Array<Record<string, unknown>> =>
  rows.map(item => {
    const out: Record<string, unknown> = {};
    EXPORT_COLUMNS.forEach(col => {
      out[col] = item[col] ?? '';
    });
    return out;
  });

const escapeCsvField = (val: unknown): string => {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

interface ActiveChip {
  key: keyof FilterState | 'includeInherited';
  label: string;
  value: string;
}

const App: React.FC = () => {
  const [data, setData] = useState<LegislationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState('Initializing...');
  const [loadingPercent, setLoadingPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dataLastProcessed, setDataLastProcessed] = useState<string>('Unknown');
  const [totalLegislation, setTotalLegislation] = useState<number>(0);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showDeployGuide, setShowDeployGuide] = useState(false);
  const [disclaimerCollapsed, setDisclaimerCollapsed] = useState(false);
  const [infoPanelCollapsed, setInfoPanelCollapsed] = useState(false);
  const [legislationCollapsed, setLegislationCollapsed] = useState(false);
  const [centerView, setCenterView] = useState<'list' | 'analytics'>('list');
  const [localSearchTerm, setLocalSearchTerm] = useState('');

  const [filters, setFilters] = useState<FilterState>({ ...DEFAULT_FILTERS });

  const basePath = import.meta.env.BASE_URL || '/';

  // 250ms debounced live search sync from input to active filter
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters(prev => (prev.searchTerm === localSearchTerm ? prev : { ...prev, searchTerm: localSearchTerm }));
    }, 250);
    return () => clearTimeout(timer);
  }, [localSearchTerm]);

  const applySearchTerm = useCallback(() => {
    setFilters(prev => ({ ...prev, searchTerm: localSearchTerm }));
  }, [localSearchTerm]);

  const clearSearchTerm = useCallback(() => {
    setLocalSearchTerm('');
    setFilters(prev => ({ ...prev, searchTerm: '' }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
    setLocalSearchTerm('');
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    setLoadingStatus('Starting data load...');
    setLoadingPercent(2);

    try {
      const result = await dataService.loadLegislationData((status, pct) => {
        setLoadingStatus(status);
        if (typeof pct === 'number') setLoadingPercent(pct);
      });
      const legislationData = result.data;
      const uniqueLegislationIds = new Set(legislationData.map(item => item.legislation_id));

      setData(legislationData);
      setTotalLegislation(uniqueLegislationIds.size);
      setDataLastProcessed(result.lastProcessed);
      setError(null);
      setIsLoading(false);
    } catch (err: unknown) {
      console.error('Error loading data:', err);
      setError('DATA_NOT_FOUND');
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const itemIndex = useMemo(() => {
    const splitLower = (val: string | undefined) =>
      (val || '').split(';').map(v => v.trim().toLowerCase()).filter(Boolean);

    const index = new Map<number, {
      searchText: string;
      domainValues: string[];
      clauseValues: string[];
      actionableValues: string[];
      officialValues: string[];
      discretionValues: string[];
      ecosystemRealmValues: string[];
      spatialScaleValues: string[];
      scopeValues: string[];
      deonticValues: string[];
      igtValues: string[];
    }>();

    data.forEach(item => {
      index.set(item.paragraph_id, {
        searchText: `${item.act_name} ${item.legislation_name} ${item.heading} ${item.paragraph}`.toLowerCase(),
        domainValues: splitLower(item.management_domain),
        clauseValues: splitLower(item.clause_type),
        actionableValues: splitLower(item.actionable_type),
        officialValues: splitLower(item.responsible_official),
        discretionValues: splitLower(item.discretion_type),
        ecosystemRealmValues: splitLower(item.ecosystem_realm),
        spatialScaleValues: splitLower(item.spatial_scale),
        scopeValues: splitLower(item.scope),
        deonticValues: splitLower(item.deontic_modality),
        igtValues: splitLower(item.igt_statement_type)
      });
    });

    return index;
  }, [data]);

  const groupedSections = useMemo(() => {
    const groups = new Map<string, LegislationItem[]>();
    data.forEach(item => {
      const sectionKey = item.section && item.section.trim() ? item.section.trim() : `para-${item.paragraph_id}`;
      const key = `${item.legislation_id}|${sectionKey}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    });
    return Array.from(groups.values());
  }, [data]);

  const contentMatches = useMemo(() => {
    const term = filters.searchTerm.toLowerCase().trim();
    const termRequired = !!term;
    const selectedDomain = filters.managementDomain;

    const clauseRequired = filters.clauseType !== 'All';
    const actionableRequired = filters.actionableType !== 'All';
    const officialRequired = filters.responsibleOfficial !== 'All';
    const discretionRequired = filters.discretionType !== 'All';
    const realmRequired = filters.ecosystemRealm !== 'All';
    const scaleRequired = filters.spatialScale !== 'All';
    const scopeRequired = filters.scope !== 'All';
    const deonticRequired = filters.deonticModality !== 'All';
    const igtRequired = filters.igtStatementType !== 'All';
    const inheritedFiltered = !filters.includeInherited;

    const noContentFilters =
      selectedDomain === 'All' &&
      !termRequired &&
      !clauseRequired &&
      !actionableRequired &&
      !officialRequired &&
      !discretionRequired &&
      !realmRequired &&
      !scaleRequired &&
      !scopeRequired &&
      !deonticRequired &&
      !igtRequired &&
      !inheritedFiltered;

    if (noContentFilters) {
      return null;
    }

    const matches = new Map<number, boolean>();
    data.forEach(item => {
      const idx = itemIndex.get(item.paragraph_id);
      if (!idx) return;

      if (inheritedFiltered && item.is_parent_inherited_only) {
        matches.set(item.paragraph_id, false);
        return;
      }

      const skipParentActionable = inheritedFiltered && item.context_source === 'parent_inherited';
      const domainMatch = selectedDomain === 'All' || idx.domainValues.some(d => d === selectedDomain.toLowerCase());
      const termMatch = !termRequired || idx.searchText.includes(term);

      const clauseMatch = !clauseRequired || idx.clauseValues.some(v => v === filters.clauseType.toLowerCase());
      const actionableMatch = !actionableRequired || (!skipParentActionable && idx.actionableValues.some(v => v === filters.actionableType.toLowerCase()));
      const officialMatch = !officialRequired || (!skipParentActionable && idx.officialValues.some(v => v === filters.responsibleOfficial.toLowerCase()));
      const discretionMatch = !discretionRequired || (!skipParentActionable && idx.discretionValues.some(v => v === filters.discretionType.toLowerCase()));
      const realmMatch = !realmRequired || idx.ecosystemRealmValues.some(v => v === filters.ecosystemRealm.toLowerCase());
      const scaleMatch = !scaleRequired || idx.spatialScaleValues.some(v => v === filters.spatialScale.toLowerCase());
      const scopeMatch = !scopeRequired || idx.scopeValues.some(v => v === filters.scope.toLowerCase());
      const deonticMatch = !deonticRequired || idx.deonticValues.some(v => v === filters.deonticModality.toLowerCase());
      const igtMatch = !igtRequired || (!skipParentActionable && idx.igtValues.some(v => v === filters.igtStatementType.toLowerCase()));

      matches.set(
        item.paragraph_id,
        domainMatch &&
          termMatch &&
          clauseMatch &&
          actionableMatch &&
          officialMatch &&
          discretionMatch &&
          realmMatch &&
          scaleMatch &&
          scopeMatch &&
          deonticMatch &&
          igtMatch
      );
    });

    return matches;
  }, [
    data,
    itemIndex,
    filters.searchTerm,
    filters.managementDomain,
    filters.clauseType,
    filters.actionableType,
    filters.responsibleOfficial,
    filters.discretionType,
    filters.ecosystemRealm,
    filters.spatialScale,
    filters.scope,
    filters.deonticModality,
    filters.igtStatementType,
    filters.includeInherited
  ]);

  const filteredData = useMemo(() => {
    const isItemInBase = (item: LegislationItem) => {
      const jMatch = filters.jurisdiction === 'All' || item.jurisdiction === filters.jurisdiction;
      const aMatch = filters.actName === 'All' || item.act_name === filters.actName;
      const lMatch = filters.legislationName === 'All' || item.legislation_name === filters.legislationName;
      const typeMatch = filters.legislationName !== 'All'
        ? true
        : filters.actName !== 'All'
        ? item.legislation_type === 'Act'
        : true;
      return jMatch && aMatch && lMatch && typeMatch;
    };

    const results: LegislationItem[] = [];
    groupedSections.forEach(group => {
      const baseItems = group.filter(isItemInBase);
      if (baseItems.length === 0) return;

      const hasMatchingItem = baseItems.some(item => {
        if (!contentMatches) return true;
        return contentMatches.get(item.paragraph_id) === true;
      });

      if (hasMatchingItem) {
        results.push(...baseItems);
      }
    });

    return results;
  }, [filters.jurisdiction, filters.actName, filters.legislationName, groupedSections, contentMatches]);

  const kpiStats = useMemo(() => {
    const statSet = new Set<number>();
    const fedSet = new Set<number>();
    const provSet = new Set<number>();
    const secSet = new Set<string>();
    let rules = 0;
    let norms = 0;

    filteredData.forEach(item => {
      statSet.add(item.legislation_id);
      if (item.jurisdiction === 'Federal') fedSet.add(item.legislation_id);
      if (item.jurisdiction === 'Provincial') provSet.add(item.legislation_id);
      const secKey = item.section && item.section.trim() ? item.section.trim() : `para-${item.paragraph_id}`;
      secSet.add(`${item.legislation_id}|${secKey}`);
      if (item.igt_statement_type === 'Rule') rules += 1;
      if (item.igt_statement_type === 'Norm') norms += 1;
    });

    const totalStat = statSet.size;
    const fedPct = totalStat > 0 ? Math.round((fedSet.size / totalStat) * 100) : 0;
    const provPct = totalStat > 0 ? Math.round((provSet.size / totalStat) * 100) : 0;

    return {
      statutes: totalStat,
      fedCount: fedSet.size,
      provCount: provSet.size,
      fedPct,
      provPct,
      sections: secSet.size,
      clauses: filteredData.length,
      rules,
      norms
    };
  }, [filteredData]);

  const activeChips = useMemo<ActiveChip[]>(() => {
    const chips: ActiveChip[] = [];
    if (filters.jurisdiction !== 'All') chips.push({ key: 'jurisdiction', label: 'Jurisdiction', value: filters.jurisdiction });
    if (filters.managementDomain !== 'All') chips.push({ key: 'managementDomain', label: 'Domain', value: filters.managementDomain });
    if (filters.searchTerm.trim()) chips.push({ key: 'searchTerm', label: 'Search', value: filters.searchTerm.trim() });
    if (filters.actName !== 'All') chips.push({ key: 'actName', label: 'Act', value: filters.actName });
    if (filters.legislationName !== 'All') chips.push({ key: 'legislationName', label: 'Instrument', value: filters.legislationName });
    if (filters.ecosystemRealm !== 'All') chips.push({ key: 'ecosystemRealm', label: 'Realm', value: filters.ecosystemRealm });
    if (filters.spatialScale !== 'All') chips.push({ key: 'spatialScale', label: 'Scale', value: filters.spatialScale });
    if (filters.scope !== 'All') chips.push({ key: 'scope', label: 'Scope', value: filters.scope });
    if (filters.clauseType !== 'All') chips.push({ key: 'clauseType', label: 'Clause Type', value: filters.clauseType });
    if (filters.deonticModality !== 'All') chips.push({ key: 'deonticModality', label: 'Deontic', value: filters.deonticModality });
    if (filters.igtStatementType !== 'All') chips.push({ key: 'igtStatementType', label: 'IGT', value: filters.igtStatementType });
    if (filters.actionableType !== 'All') chips.push({ key: 'actionableType', label: 'Actionable', value: filters.actionableType });
    if (filters.responsibleOfficial !== 'All') chips.push({ key: 'responsibleOfficial', label: 'Official', value: filters.responsibleOfficial });
    if (filters.discretionType !== 'All') chips.push({ key: 'discretionType', label: 'Discretion', value: filters.discretionType });
    if (!filters.includeInherited) chips.push({ key: 'includeInherited', label: 'Hierarchy', value: 'Direct labels only' });
    return chips;
  }, [filters]);

  const removeChip = useCallback((key: ActiveChip['key']) => {
    if (key === 'searchTerm') {
      clearSearchTerm();
      return;
    }
    if (key === 'includeInherited') {
      setFilters(prev => ({ ...prev, includeInherited: true }));
      return;
    }
    setFilters(prev => ({
      ...prev,
      [key]: 'All',
      ...(key === 'actName' ? { legislationName: 'All' } : {})
    }));
  }, [clearSearchTerm]);

  const availableActs = useMemo<FilterOption[]>(() => {
    const context = data.filter(item => {
      const jurisdictionMatch = filters.jurisdiction === 'All' || item.jurisdiction === filters.jurisdiction;
      const contentMatch = contentMatches ? contentMatches.get(item.paragraph_id) === true : true;
      return jurisdictionMatch && contentMatch;
    });
    const actCounts = new Map<string, number>();
    context.forEach(item => {
      if (item.act_name) {
        actCounts.set(item.act_name, (actCounts.get(item.act_name) || 0) + 1);
      }
    });
    const uniqueActs = Array.from(actCounts.keys()).sort((a, b) => a.localeCompare(b));
    const result = [
      { name: 'All', count: uniqueActs.length },
      ...uniqueActs.map(name => ({ name, count: actCounts.get(name) || 0 }))
    ];
    return result.map(item =>
      item.name === 'All'
        ? { name: 'All', displayName: 'None Selected', count: item.count }
        : { ...item, displayName: item.name }
    );
  }, [data, filters.jurisdiction, contentMatches]);

  const availableLegislation = useMemo<FilterOption[]>(() => {
    const context = data.filter(item => {
      const jurisdictionMatch = filters.jurisdiction === 'All' || item.jurisdiction === filters.jurisdiction;
      const contentMatch = contentMatches ? contentMatches.get(item.paragraph_id) === true : true;
      const actMatch = filters.actName === 'All' || item.act_name === filters.actName;
      const type = (item.legislation_type || '').toLowerCase();
      const isRegulation = type !== 'act' && (type.includes('regulation') || type.includes('code') || type.includes('order') || type.length > 0);
      return jurisdictionMatch && contentMatch && actMatch && isRegulation;
    });
    const regCounts = new Map<string, number>();
    context.forEach(item => {
      if (item.legislation_name) {
        regCounts.set(item.legislation_name, (regCounts.get(item.legislation_name) || 0) + 1);
      }
    });
    const uniqueRegs = Array.from(regCounts.keys()).sort((a, b) => a.localeCompare(b));
    const result = [
      { name: 'All', count: uniqueRegs.length },
      ...uniqueRegs.map(name => ({ name, count: regCounts.get(name) || 0 }))
    ];
    return result.map(item =>
      item.name === 'All'
        ? { name: 'All', displayName: 'None Selected', count: item.count }
        : { ...item, displayName: item.name }
    );
  }, [data, filters.jurisdiction, filters.actName, contentMatches]);

  const selectedLegislationUrl = useMemo(() => {
    if (filters.legislationName !== 'All') {
      const item = data.find(d => d.legislation_name === filters.legislationName);
      return item?.url;
    } else if (filters.actName !== 'All') {
      const item = data.find(d => d.act_name === filters.actName && d.legislation_type === 'Act');
      return item?.url;
    }
    return undefined;
  }, [data, filters.actName, filters.legislationName]);

  const filterContext = useMemo(() => {
    return data.filter(item => {
      if (!filters.includeInherited && item.is_parent_inherited_only) return false;
      const domainValues = (item.management_domain || '').split(';').map(d => d.trim()).filter(Boolean);
      const domainMatch = filters.managementDomain === 'All' || domainValues.some(d => d.toLowerCase() === filters.managementDomain.toLowerCase());
      const jurisdictionMatch = filters.jurisdiction === 'All' || item.jurisdiction === filters.jurisdiction;
      const actMatch = filters.actName === 'All' || item.act_name === filters.actName;
      const legMatch = filters.legislationName === 'All' || item.legislation_name === filters.legislationName;
      return domainMatch && jurisdictionMatch && actMatch && legMatch;
    });
  }, [data, filters.managementDomain, filters.jurisdiction, filters.actName, filters.legislationName, filters.includeInherited]);

  const buildOptionList = useCallback((
    extractor: (item: LegislationItem) => string | undefined
  ): FilterOption[] => {
    const counts = new Map<string, number>();
    const normalized = new Map<string, string>();
    filterContext.forEach(item => {
      const vals = (extractor(item) || '').split(';').map(v => v.trim()).filter(Boolean);
      vals.forEach(v => {
        const lower = v.toLowerCase();
        const canonical = normalized.get(lower) || v;
        normalized.set(lower, canonical);
        counts.set(canonical, (counts.get(canonical) || 0) + 1);
      });
    });
    const uniqueVals = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b));
    return [
      { name: 'All', count: uniqueVals.length },
      ...uniqueVals.map(name => ({ name, count: counts.get(name) || 0 }))
    ];
  }, [filterContext]);

  const availableClauseTypes = useMemo<FilterOption[]>(() => buildOptionList(i => i.clause_type), [buildOptionList]);
  const availableActionableTypes = useMemo<FilterOption[]>(() => buildOptionList(i => (!filters.includeInherited && i.context_source === 'parent_inherited') ? '' : i.actionable_type), [buildOptionList, filters.includeInherited]);
  const availableResponsibleOfficials = useMemo<FilterOption[]>(() => buildOptionList(i => (!filters.includeInherited && i.context_source === 'parent_inherited') ? '' : i.responsible_official), [buildOptionList, filters.includeInherited]);
  const availableDiscretionTypes = useMemo<FilterOption[]>(() => buildOptionList(i => (!filters.includeInherited && i.context_source === 'parent_inherited') ? '' : i.discretion_type), [buildOptionList, filters.includeInherited]);
  const availableEcosystemRealms = useMemo<FilterOption[]>(() => buildOptionList(i => i.ecosystem_realm), [buildOptionList]);
  const availableSpatialScales = useMemo<FilterOption[]>(() => buildOptionList(i => i.spatial_scale), [buildOptionList]);
  const availableScopes = useMemo<FilterOption[]>(() => buildOptionList(i => i.scope), [buildOptionList]);
  const availableDeonticModalities = useMemo<FilterOption[]>(() => buildOptionList(i => i.deontic_modality), [buildOptionList]);
  const availableIgtStatementTypes = useMemo<FilterOption[]>(() => buildOptionList(i => (!filters.includeInherited && i.context_source === 'parent_inherited') ? '' : i.igt_statement_type), [buildOptionList, filters.includeInherited]);

  const availableDomains = useMemo<Array<{ name: string; count: number }>>(() => {
    const context = data.filter(item => {
      const jurisdictionMatch = filters.jurisdiction === 'All' || item.jurisdiction === filters.jurisdiction;
      const actMatch = filters.actName === 'All' || item.act_name === filters.actName;
      const legMatch = filters.legislationName === 'All' || item.legislation_name === filters.legislationName;
      return jurisdictionMatch && actMatch && legMatch;
    });

    const domainCounts = new Map<string, number>();
    const normalized = new Map<string, string>();

    context.forEach(item => {
      const domains = (item.management_domain || '').split(';').map(d => d.trim()).filter(d => d.length > 0);
      domains.forEach(domain => {
        const lower = domain.toLowerCase();
        const canonical = normalized.get(lower) || domain;
        normalized.set(lower, canonical);

        const keywords = (item.mgmt_d_keyword || '').split(';').filter(k => k.trim().length > 0);
        domainCounts.set(canonical, (domainCounts.get(canonical) || 0) + keywords.length);
      });
    });

    return Array.from(domainCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.name.localeCompare(b.name)));
  }, [data, filters.jurisdiction, filters.actName, filters.legislationName]);

  const handleFilterChange = useCallback((key: keyof FilterState, value: string | boolean) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      ...(key === 'actName' ? { legislationName: 'All' } : {}),
      ...((key === 'managementDomain' || key === 'jurisdiction') ? { actName: 'All', legislationName: 'All' } : {})
    }));
  }, []);

  const handleChartBarSelect = useCallback((dimension: ChartFilterDimension, value: string) => {
    if (dimension === 'keyword') {
      setLocalSearchTerm(prev => {
        const next = prev.trim().toLowerCase() === value.toLowerCase() ? '' : value;
        setFilters(f => ({ ...f, searchTerm: next }));
        return next;
      });
      return;
    }

    setFilters(prev => {
      const current = prev[dimension];
      const nextValue = String(current).toLowerCase() === value.toLowerCase() ? 'All' : value;
      return {
        ...prev,
        [dimension]: nextValue,
        ...(dimension === 'jurisdiction' ? { actName: 'All', legislationName: 'All' } : {})
      };
    });
  }, []);

  const handleExportXlsx = () => {
    if (filteredData.length === 0) return;
    const cleanRows = buildCleanExportRows(filteredData);
    const worksheet = XLSX.utils.json_to_sheet(cleanRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'LAPSE_Filtered');

    const dateStr = new Date().toISOString().split('T')[0];
    const summaryRows: Array<Array<string | number>> = [
      ['LAPSE Query Summary', ''],
      ['Export Date', dateStr],
      ['Data Last Processed', dataLastProcessed],
      ['Matching Clauses', kpiStats.clauses],
      ['Matching Sections', kpiStats.sections],
      ['Matching Statutes', kpiStats.statutes],
      ['Federal Statutes', `${kpiStats.fedCount} (${kpiStats.fedPct}%)`],
      ['Provincial Statutes', `${kpiStats.provCount} (${kpiStats.provPct}%)`],
      ['IGT Rules (with Or Else)', kpiStats.rules],
      ['IGT Norms', kpiStats.norms],
      ['', ''],
      ['Active Filters', 'Value']
    ];

    if (activeChips.length === 0) {
      summaryRows.push(['(None)', 'Full corpus']);
    } else {
      activeChips.forEach(chip => summaryRows.push([chip.label, chip.value]));
    }

    summaryRows.push(['', '']);
    summaryRows.push([
      'Disclaimer',
      'None of the information presented in LAPSE qualifies as legal advice. Intended for research and informational purposes only.'
    ]);

    const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Query_Summary');
    XLSX.writeFile(workbook, `LAPSE_Export_${dateStr}.xlsx`);
  };

  const handleExportCsv = () => {
    if (filteredData.length === 0) return;
    const cleanRows = buildCleanExportRows(filteredData);
    const headerLine = EXPORT_COLUMNS.map(escapeCsvField).join(',');
    const bodyLines = cleanRows.map(row => EXPORT_COLUMNS.map(col => escapeCsvField(row[col])).join(','));
    const csvContent = [headerLine, ...bodyLines].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `LAPSE_Export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-gray-900 text-white text-center px-6">
        <div className="w-14 h-14 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-5"></div>
        <div className="tracking-widest uppercase text-xs font-bold mb-2">Loading LAPSE Dashboard</div>
        <div className="text-xs text-gray-300 mb-4">{loadingStatus}</div>
        <div className="w-64 h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 transition-all duration-200 ease-out"
            style={{ width: `${Math.max(4, loadingPercent)}%` }}
          />
        </div>
        <div className="text-[10px] text-gray-400 mt-1.5">{loadingPercent}%</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50 p-6 md:p-10 overflow-y-auto">
        <div className="bg-white p-8 md:p-12 rounded-[40px] shadow-2xl border border-gray-100 max-w-2xl w-full my-auto">
          <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mb-8 mx-auto shadow-inner">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </div>
          <h2 className="text-2xl font-black text-gray-900 mb-4 text-center uppercase tracking-tight">Data Access Error</h2>
          <p className="text-gray-500 mb-8 text-center text-sm leading-relaxed">
            The app is present, but the legislative dataset could not be parsed.
          </p>

          <div className="mb-8">
            <button onClick={loadData} className="w-full bg-gray-900 hover:bg-black text-white px-6 py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all active:scale-95">
              Retry Connection
            </button>
          </div>

          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 shadow-inner">
            <p className="text-xs text-gray-400">Please ensure the CSV data files (paragraph_output.csv, legislation_output.csv, iucn_l2_keywords.csv, governance_keywords.csv) are available in the public directory.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-gray-50 lg:overflow-hidden text-gray-900">
      {showDisclaimer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-10">
            <h2 className="text-2xl font-black mb-4 tracking-tight">Research Environment</h2>
            <p className="text-gray-600 mb-8 text-sm leading-relaxed">
              LAPSE (Legislation Applicable to Pacific Salmon and Ecosystems) is a synthesized dataset for academic and conservation research.
              Text summaries are derived from statutory language but do not replace legal counsel.
            </p>
            <button
              onClick={() => setShowDisclaimer(false)}
              className="w-full text-white font-black py-4 rounded-2xl transition-all shadow-xl active:scale-[0.98]"
              style={{ backgroundColor: '#5FA3D0' }}
            >
              Enter Dashboard
            </button>
          </div>
        </div>
      )}

      {(showAbout || showDeployGuide) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => { setShowAbout(false); setShowDeployGuide(false); }}>
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-10 overflow-y-auto max-h-[85vh]" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <h2 className="text-2xl font-black tracking-tight">{showDeployGuide ? 'Deployment Guide' : 'About LAPSE'}</h2>
              <button onClick={() => { setShowAbout(false); setShowDeployGuide(false); }} className="text-gray-400 hover:text-black">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>

            {showDeployGuide ? (
              <div className="space-y-6">
                <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                  <h3 className="font-black text-blue-900 text-sm uppercase mb-4">GitHub Pages Deployment (GitHub Actions)</h3>
                  <ol className="list-decimal pl-5 space-y-3 text-sm text-blue-800 font-medium">
                    <li>Open your repository on <strong>GitHub.com</strong>.</li>
                    <li>Navigate to <strong>Settings</strong> &rarr; <strong>Pages</strong>.</li>
                    <li>Under <strong>Build and deployment &rarr; Source</strong>, select <strong>&ldquo;GitHub Actions&rdquo;</strong>.</li>
                    <li>Go to the <strong>Actions</strong> tab &rarr; <strong>Deploy to GitHub Pages</strong> &rarr; <strong>Run workflow</strong> (or push to <span className="bg-blue-200 px-1.5 py-0.5 rounded">main</span>).</li>
                    <li>Wait 1–2 minutes for the build &amp; deploy jobs to turn green, then open your Pages URL.</li>
                  </ol>
                </div>
                <button onClick={() => setShowDeployGuide(false)} className="w-full py-3 rounded-xl font-bold text-xs uppercase transition-colors" style={{ backgroundColor: '#E8F0F5', color: '#5FA3D0' }}>Back to About</button>
              </div>
            ) : (
              <div className="space-y-4 text-sm text-gray-600 leading-relaxed">
                <p><strong>Version:</strong> 2.1.0-IGT-Hierarchy-Analytics</p>
                <p>LAPSE provides a centralized interface for exploring the complex legislative landscape surrounding Pacific Salmon ecosystems in Canada and British Columbia.</p>
                <h4 className="font-bold text-gray-900 pt-2">Data Dictionary</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Management Domain &amp; IUCN Threat:</strong> Regulatory topics mapped to IUCN-CMP Direct Threats and conservation/governance domains, with regex disambiguation guards.</li>
                  <li><strong>Ecosystem Realm &amp; Spatial Scale:</strong> Aquatic/riparian realms (Freshwater, Estuarine &amp; Coastal, Marine, Riparian &amp; Watershed) and governance scales (Site/Reach to National/EEZ).</li>
                  <li><strong>Clause Type &amp; IGT Alignment:</strong> Institutional Grammar Tool (ABDICO) alignment separating <em>Deontic Modality</em> (mandatory, discretionary, prohibitive), <em>Enforcement &amp; Sanctions</em> (Or Else), <em>Conditions</em>, and <em>Rule vs. Norm</em> statement types.</li>
                  <li><strong>Parent–Child Hierarchy:</strong> Nested statutory paragraphs, subparagraphs, and clauses inherit substantive context from parent chapeaus (toggleable in Clause Filters).</li>
                </ul>
                <div className="flex gap-3 pt-6">
                  <button
                    onClick={() => setShowDeployGuide(true)}
                    className="flex-1 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all"
                    style={{ backgroundColor: '#6FA577' }}
                  >
                    Deployment Help
                  </button>
                  <button
                    onClick={() => setShowAbout(false)}
                    className="flex-1 bg-gray-100 text-gray-900 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <header className="border-b border-gray-200 px-4 sm:px-6 py-3 shadow-sm flex items-center justify-between flex-shrink-0" style={{ backgroundColor: '#2C3E50' }}>
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base sm:text-xl font-black tracking-tight text-white truncate">
            Legislation Applicable to Pacific Salmon and Ecosystems (LAPSE)
          </h1>
        </div>
        <button
          onClick={() => setShowAbout(true)}
          className="text-white hover:text-gray-200 transition-all hover:scale-110 flex-shrink-0 ml-2"
          title="About LAPSE"
          aria-label="About LAPSE"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        </button>
      </header>

      {/* Info Panel Cluster */}
      <div className="px-4 sm:px-6 py-2.5 bg-gray-50 border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-gray-600 uppercase tracking-widest">Dashboard Info</h3>
          <button
            onClick={() => setInfoPanelCollapsed(!infoPanelCollapsed)}
            className="text-xs font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-1"
          >
            {infoPanelCollapsed ? 'Expand panel' : 'Collapse panel'}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {infoPanelCollapsed ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              )}
            </svg>
          </button>
        </div>

        {!infoPanelCollapsed && (
          <div className="flex flex-wrap gap-2.5">
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 px-3.5 py-2.5 rounded-xl shadow-sm w-full lg:flex-1 min-w-[260px]">
              <svg className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div className="flex-1 text-xs text-amber-900 leading-relaxed">
                <div className="font-black text-amber-800">Disclaimer</div>
                {!disclaimerCollapsed && (
                  <p className="mt-0.5">None of the information presented in LAPSE qualifies as legal advice. The authors are aquatic biologists with limited legal training. This tool is intended for research and informational purposes only. Always consult official government sources and qualified legal professionals for authoritative legal interpretation.</p>
                )}
                {disclaimerCollapsed && (
                  <div className="font-bold">Disclaimer (click arrow to expand)</div>
                )}
              </div>
              <button
                onClick={() => setDisclaimerCollapsed(!disclaimerCollapsed)}
                className="text-amber-600 hover:text-amber-800 transition-colors flex-shrink-0"
                aria-label={disclaimerCollapsed ? 'Expand disclaimer' : 'Collapse disclaimer'}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {disclaimerCollapsed ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  )}
                </svg>
              </button>
            </div>

            <div className="flex items-center gap-3 bg-sky-50 border border-sky-200 px-3.5 py-2.5 rounded-xl shadow-sm w-full sm:w-auto lg:flex-1 min-w-[240px]">
              <svg className="w-4 h-4 text-sky-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
              </svg>
              <div className="text-xs text-sky-900">
                <div className="font-black uppercase tracking-widest text-[10px] text-sky-700">Data Last Processed</div>
                <div className="mt-0.5">{dataLastProcessed}</div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-sky-900">
                <svg className="w-4 h-4 text-sky-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span><strong className="text-sky-700">Total:</strong> {totalLegislation} statutes</span>
              </div>
            </div>

            <a
              className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl shadow-sm w-full sm:w-auto lg:flex-1 min-w-[200px] hover:shadow-md transition-shadow"
              href={`${basePath}LAPSE-Dashboard-About.html`}
              target="_blank"
              rel="noreferrer"
            >
              <svg className="w-4 h-4 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M12 19a7 7 0 110-14 7 7 0 010 14z" />
              </svg>
              <div className="text-xs text-emerald-900">
                <div className="font-black uppercase tracking-widest text-[10px] text-emerald-700">About LAPSE</div>
                <div className="mt-0.5 text-emerald-800">Project information hub</div>
              </div>
            </a>

            <a
              className="flex items-center gap-2.5 bg-blue-50 border border-blue-200 px-3.5 py-2.5 rounded-xl shadow-sm w-full sm:w-auto lg:flex-1 min-w-[200px] hover:shadow-md transition-shadow"
              href={`${basePath}LAPSE-Technical-Brief.html`}
              target="_blank"
              rel="noreferrer"
            >
              <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <div className="text-xs text-blue-900">
                <div className="font-black uppercase tracking-widest text-[10px] text-blue-700">Technical Brief</div>
                <div className="mt-0.5 text-blue-800">User manual &amp; guide</div>
              </div>
            </a>
          </div>
        )}
      </div>

      {/* Main content: stacks on mobile/tablet, 3-column on lg+ */}
      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Left column: Domain sidebar - hidden below lg */}
        <div className="hidden lg:flex h-full">
          <Sidebar
            activeDomain={filters.managementDomain}
            onDomainSelect={(d) => handleFilterChange('managementDomain', d)}
            searchTerm={localSearchTerm}
            onSearchChange={setLocalSearchTerm}
            onSearchSubmit={applySearchTerm}
            onSearchClear={clearSearchTerm}
            availableDomains={availableDomains}
          />
        </div>

        {/* Center column: Filters, KPIs, Active Chips, and List / Analytics */}
        <div className="flex-1 flex flex-col lg:overflow-hidden border-r border-gray-200 min-w-0">
          <div className="border-b border-gray-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-3">
              <h3 className="font-bold text-gray-800 text-sm">Legislation Panel</h3>
              {/* View mode toggle */}
              <div className="inline-flex bg-gray-100 rounded-lg p-0.5 border border-gray-200">
                <button
                  onClick={() => setCenterView('list')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    centerView === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Sections &amp; Paragraphs
                </button>
                <button
                  onClick={() => setCenterView('analytics')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    centerView === 'analytics' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Analytics
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {selectedLegislationUrl && (
                <a
                  href={selectedLegislationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded transition-colors inline-flex items-center gap-1"
                >
                  View Full Legislation
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              )}
              <button
                onClick={() => setLegislationCollapsed(!legislationCollapsed)}
                className="text-xs font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-1"
              >
                {legislationCollapsed ? 'Expand filters' : 'Collapse filters'}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {legislationCollapsed ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  )}
                </svg>
              </button>
            </div>
          </div>

          {!legislationCollapsed && (
            <div className="border-b border-gray-200 bg-white px-4 py-3 space-y-3 flex-shrink-0">
              {/* Mobile/tablet search & management domain selector */}
              <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">Search Keywords</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={localSearchTerm}
                      onChange={(e) => setLocalSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applySearchTerm();
                        }
                      }}
                      placeholder="Search keywords..."
                      className="w-full bg-gray-50 border border-gray-200 rounded px-2.5 py-1.5 pr-7 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    {localSearchTerm && (
                      <button
                        type="button"
                        onClick={clearSearchTerm}
                        className="absolute right-2 top-1.5 text-gray-400 hover:text-gray-700"
                        aria-label="Clear search"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">Management Domain</label>
                  <select
                    value={filters.managementDomain}
                    onChange={(e) => handleFilterChange('managementDomain', e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="All">All Domains</option>
                    {availableDomains.map(domain => (
                      <option key={domain.name} value={domain.name}>
                        {domain.name} ({domain.count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3 space-y-1">
                  <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider">Jurisdiction</label>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleFilterChange('jurisdiction', 'All')}
                      className={`flex-1 px-2 py-1.5 text-xs font-semibold rounded transition-all ${
                        filters.jurisdiction === 'All' ? 'text-white' : 'text-gray-600'
                      }`}
                      style={filters.jurisdiction === 'All' ? { backgroundColor: '#A8B5C7' } : { backgroundColor: '#f3f4f6' }}
                    >
                      All
                    </button>
                    <button
                      onClick={() => handleFilterChange('jurisdiction', 'Federal')}
                      className={`flex-1 px-2 py-1.5 text-xs font-semibold rounded transition-all ${
                        filters.jurisdiction === 'Federal' ? 'text-white' : 'text-gray-600'
                      }`}
                      style={filters.jurisdiction === 'Federal' ? { backgroundColor: '#996666' } : { backgroundColor: '#f3f4f6' }}
                    >
                      Federal
                    </button>
                    <button
                      onClick={() => handleFilterChange('jurisdiction', 'Provincial')}
                      className={`flex-1 px-2 py-1.5 text-xs font-semibold rounded transition-all ${
                        filters.jurisdiction === 'Provincial' ? 'text-white' : 'text-gray-600'
                      }`}
                      style={filters.jurisdiction === 'Provincial' ? { backgroundColor: '#668899' } : { backgroundColor: '#f3f4f6' }}
                    >
                      Provincial
                    </button>
                  </div>
                </div>

                <div className="md:col-span-4 space-y-1">
                  <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block">Acts</label>
                  <select
                    value={filters.actName}
                    onChange={(e) => handleFilterChange('actName', e.target.value)}
                    className="w-full bg-gray-50 border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {availableActs.map(a => (
                      <option key={a.name} value={a.name}>
                        {(a as FilterOption & { displayName?: string }).displayName || a.name} ({a.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4 space-y-1">
                  <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block">Regulations / Codes / Orders</label>
                  <select
                    value={filters.legislationName}
                    onChange={(e) => handleFilterChange('legislationName', e.target.value)}
                    className="w-full bg-gray-50 border border-gray-300 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {availableLegislation.map(l => (
                      <option key={l.name} value={l.name}>
                        {(l as FilterOption & { displayName?: string }).displayName || l.name} ({l.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-1">
                  <button
                    onClick={resetFilters}
                    className="w-full px-2 py-1.5 text-[11px] font-bold text-gray-600 hover:text-blue-600 bg-gray-100 hover:bg-gray-200 rounded transition-colors whitespace-nowrap"
                    title="Reset all filters"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Active Filter Chips Bar */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-slate-50 border-b border-gray-200 flex-shrink-0">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mr-1">Active:</span>
              {activeChips.map(chip => (
                <button
                  key={`${chip.key}-${chip.value}`}
                  onClick={() => removeChip(chip.key)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-gray-300 hover:border-red-300 hover:bg-red-50 rounded-full text-[11px] text-gray-700 transition-colors"
                  title={`Remove ${chip.label} filter`}
                >
                  <span className="font-semibold text-gray-500">{chip.label}:</span>
                  <span className="font-bold text-gray-800 max-w-[160px] truncate">{chip.value}</span>
                  <span className="text-gray-400 hover:text-red-600 ml-0.5">×</span>
                </button>
              ))}
              <button
                onClick={resetFilters}
                className="text-[10px] font-bold text-blue-600 hover:text-blue-800 ml-auto"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Scrollable main results area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Compact KPI Strip */}
            {(activeChips.length > 0 || centerView === 'analytics') && (
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Matching Statutes</div>
                  <div className="text-lg font-black text-gray-800">{kpiStats.statutes.toLocaleString()}</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Federal / Provincial</div>
                  <div className="text-xs font-bold mt-1 flex items-center gap-2">
                    <span style={{ color: '#996666' }}>{kpiStats.fedCount} Fed ({kpiStats.fedPct}%)</span>
                    <span className="text-gray-300">|</span>
                    <span style={{ color: '#668899' }}>{kpiStats.provCount} Prov ({kpiStats.provPct}%)</span>
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Matching Sections</div>
                  <div className="text-lg font-black text-gray-800">
                    {kpiStats.sections.toLocaleString()}
                    <span className="text-[10px] font-normal text-gray-400 ml-1">({kpiStats.clauses.toLocaleString()} clauses)</span>
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">IGT Rules / Norms</div>
                  <div className="text-xs font-bold mt-1 flex items-center gap-2">
                    <span className="text-emerald-700">{kpiStats.rules.toLocaleString()} Rules</span>
                    <span className="text-gray-300">|</span>
                    <span className="text-slate-600">{kpiStats.norms.toLocaleString()} Norms</span>
                  </div>
                </div>
              </div>
            )}

            {centerView === 'list' ? (
              <LegislationList
                items={filteredData}
                searchTerm={filters.searchTerm}
                activeDomain={filters.managementDomain}
                selectedActName={filters.actName}
                selectedLegislationName={filters.legislationName}
                selectedClauseType={filters.clauseType}
                selectedEcosystemRealm={filters.ecosystemRealm}
                selectedSpatialScale={filters.spatialScale}
                selectedScope={filters.scope}
                selectedDeonticModality={filters.deonticModality}
                selectedIgtStatementType={filters.igtStatementType}
                onClear={resetFilters}
              />
            ) : (
              <Visualizations
                data={filteredData}
                selectedDomain={filters.managementDomain}
                expanded={true}
                activeFilters={{
                  jurisdiction: filters.jurisdiction,
                  clauseType: filters.clauseType,
                  ecosystemRealm: filters.ecosystemRealm,
                  spatialScale: filters.spatialScale,
                  deonticModality: filters.deonticModality,
                  igtStatementType: filters.igtStatementType,
                  searchTerm: filters.searchTerm
                }}
                onBarSelect={handleChartBarSelect}
              />
            )}
          </div>
        </div>

        {/* Right column: Exports, Analytics Shortcut, & Filters */}
        <div className="w-full lg:w-80 flex flex-col bg-white lg:overflow-hidden border-t lg:border-t-0 border-gray-200 flex-shrink-0">
          <div className="border-b border-gray-200 px-4 py-2.5 font-bold text-gray-700 text-sm flex-shrink-0">
            Filters &amp; Export
          </div>
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleExportXlsx}
                disabled={filteredData.length === 0}
                className="py-2 px-2.5 text-xs font-bold text-white rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
                style={{ backgroundColor: '#6FA577' }}
                title="Download briefing-ready XLSX with Query Summary sheet"
              >
                Download XLSX
              </button>
              <button
                onClick={handleExportCsv}
                disabled={filteredData.length === 0}
                className="py-2 px-2.5 text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                title="Download filtered clauses as CSV"
              >
                Download CSV
              </button>
            </div>

            <button
              onClick={() => setCenterView(centerView === 'analytics' ? 'list' : 'analytics')}
              className="w-full py-2 px-3 text-xs font-semibold rounded border transition-colors flex items-center justify-center gap-1.5"
              style={
                centerView === 'analytics'
                  ? { backgroundColor: '#eef2ff', borderColor: '#c7d2fe', color: '#3730a3' }
                  : { backgroundColor: '#f8fafc', borderColor: '#e2e8f0', color: '#334155' }
              }
            >
              {centerView === 'analytics' ? '← Back to Sections & Paragraphs' : 'Open Full Analytics View →'}
            </button>

            <ClauseFilters
              clauseType={filters.clauseType}
              actionableType={filters.actionableType}
              responsibleOfficial={filters.responsibleOfficial}
              discretionType={filters.discretionType}
              ecosystemRealm={filters.ecosystemRealm}
              spatialScale={filters.spatialScale}
              scope={filters.scope}
              deonticModality={filters.deonticModality}
              igtStatementType={filters.igtStatementType}
              includeInherited={filters.includeInherited}
              clauseTypeOptions={availableClauseTypes}
              actionableTypeOptions={availableActionableTypes}
              responsibleOfficialOptions={availableResponsibleOfficials}
              discretionTypeOptions={availableDiscretionTypes}
              ecosystemRealmOptions={availableEcosystemRealms}
              spatialScaleOptions={availableSpatialScales}
              scopeOptions={availableScopes}
              deonticModalityOptions={availableDeonticModalities}
              igtStatementTypeOptions={availableIgtStatementTypes}
              onFilterChange={handleFilterChange}
              onToggleInherited={(checked) => handleFilterChange('includeInherited', checked)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
