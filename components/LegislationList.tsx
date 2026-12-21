import React, { useEffect, useMemo, useState } from 'react';
import { LegislationItem } from '../types';
import { JURISDICTION_COLORS } from '../constants';
import { filterKeywordsByDomain } from '../services/dataService';

const PAGE_SIZE = 50;

interface ParagraphBlock {
  heading: string;
  text: string;
  mgmt_d_keyword: string;
  management_domain: string;
  clause_type: string;
  clause_type_keyword: string;
  clause_depth: number;
  element_type: string;
  is_parent_inherited_only: boolean;
  context_source: string;
  igt_statement_type: string;
  has_condition: boolean;
  has_or_else: boolean;
  deontic_modality: string;
}

interface AggregatedLegislationItem extends LegislationItem {
  paragraphBlocks?: ParagraphBlock[];
}

interface LegislationListProps {
  items: LegislationItem[];
  searchTerm: string;
  selectedActName: string;
  selectedLegislationName: string;
  activeDomain: string;
  selectedClauseType?: string;
  selectedEcosystemRealm?: string;
  selectedSpatialScale?: string;
  selectedScope?: string;
  selectedDeonticModality?: string;
  selectedIgtStatementType?: string;
  onClear?: () => void;
}

const escapeRegExp = (str: string): string =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface RichTextHighlightProps {
  text: string;
  searchTerm?: string;
  domainKeywords?: string[];
  clauseKeywords?: string[];
}

const RichTextHighlight: React.FC<RichTextHighlightProps> = ({
  text,
  searchTerm = '',
  domainKeywords = [],
  clauseKeywords = []
}) => {
  if (!text) return <></>;

  const cleanSearch = searchTerm.trim();
  const cleanDomain = domainKeywords.map(k => k.trim()).filter(Boolean);
  const cleanClause = clauseKeywords.map(k => k.trim()).filter(Boolean);

  if (!cleanSearch && cleanDomain.length === 0 && cleanClause.length === 0) {
    return <>{text}</>;
  }

  const domainSet = new Set(cleanDomain.map(k => k.toLowerCase()));
  const clauseSet = new Set(cleanClause.map(k => k.toLowerCase()));
  const lowerSearch = cleanSearch.toLowerCase();

  // Build unique term list sorted longest-first to avoid partial truncation
  const wordTerms = Array.from(new Set([...cleanDomain, ...cleanClause]))
    .sort((a, b) => b.length - a.length)
    .map(k => `\\b${escapeRegExp(k)}\\b`);

  const allPatterns: string[] = [];
  if (cleanSearch) {
    allPatterns.push(escapeRegExp(cleanSearch));
  }
  allPatterns.push(...wordTerms);

  if (allPatterns.length === 0) return <>{text}</>;

  // Re-sort combined patterns roughly by length (descending) while keeping word boundary safe
  const combinedTerms = new Map<string, string>();
  if (cleanSearch) combinedTerms.set(cleanSearch.toLowerCase(), escapeRegExp(cleanSearch));
  cleanDomain.forEach(k => combinedTerms.set(k.toLowerCase(), `\\b${escapeRegExp(k)}\\b`));
  cleanClause.forEach(k => {
    const key = k.toLowerCase();
    if (!combinedTerms.has(key)) combinedTerms.set(key, `\\b${escapeRegExp(k)}\\b`);
  });

  const sortedPatterns = Array.from(combinedTerms.entries())
    .sort((a, b) => b[0].length - a[0].length)
    .map(([, pat]) => pat);

  const regex = new RegExp(`(${sortedPatterns.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        const lower = part.toLowerCase();
        const isDomain = domainSet.has(lower);
        const isClause = clauseSet.has(lower);
        const isSearch = !!lowerSearch && (lower === lowerSearch || lower.includes(lowerSearch));

        if (!isDomain && !isClause && !isSearch) {
          return <React.Fragment key={i}>{part}</React.Fragment>;
        }

        const classes: string[] = [];
        if (isDomain) {
          classes.push('bg-blue-200 text-blue-900 px-0.5 rounded font-semibold');
          if (isSearch) {
            classes.push('ring-1 ring-yellow-500');
          }
        } else if (isSearch) {
          classes.push('bg-yellow-200 text-gray-900 px-0.5 rounded font-medium');
        }
        if (isClause) {
          classes.push('underline decoration-2 decoration-orange-500 underline-offset-2');
        }

        return (
          <span key={i} className={classes.join(' ')}>
            {part}
          </span>
        );
      })}
    </>
  );
};

const getIndentClass = (depth: number): string => {
  if (depth <= 0) return '';
  if (depth === 1) return 'ml-3 pl-2 border-l-2 border-gray-200';
  if (depth === 2) return 'ml-6 pl-2 border-l-2 border-gray-200';
  return 'ml-9 pl-2 border-l-2 border-gray-200';
};

const LegislationList: React.FC<LegislationListProps> = ({
  items,
  searchTerm,
  activeDomain,
  selectedActName,
  selectedLegislationName,
  selectedClauseType,
  selectedEcosystemRealm,
  selectedSpatialScale,
  selectedScope,
  selectedDeonticModality,
  selectedIgtStatementType,
  onClear
}) => {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Reset pagination and expansion state whenever the filtered item set changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setExpandedItems(new Set());
  }, [items]);

  const toggleExpanded = (idx: number) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(idx)) {
        newSet.delete(idx);
      } else {
        newSet.add(idx);
      }
      return newSet;
    });
  };

  const shouldHighlightKeywords = activeDomain && activeDomain !== 'All';

  const parseSectionForSort = (section: string): { isNumeric: boolean; value: number | string } => {
    if (!section) return { isNumeric: false, value: '' };

    const trimmed = section.trim();
    const numericMatch = trimmed.match(/^(\d+(?:\.\d+)*)$/);

    if (numericMatch) {
      return { isNumeric: true, value: parseFloat(numericMatch[1]) };
    }

    return { isNumeric: false, value: trimmed };
  };

  const groupedItems = useMemo(() => {
    const groups = new Map<string, LegislationItem[]>();

    items.forEach(item => {
      const sectionKey = item.section && item.section.trim() ? item.section.trim() : `para-${item.paragraph_id}`;
      const key = `${item.legislation_id}|${sectionKey}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(item);
    });

    const groupedArray: AggregatedLegislationItem[] = Array.from(groups.values()).map(group => {
      const sortedGroup = [...group].sort((a, b) => a.paragraph_id - b.paragraph_id);

      const headingCandidates = sortedGroup.map(g => g.heading).filter(Boolean).map(h => h.trim());
      const uniqueHeadings = Array.from(new Set(headingCandidates.filter(Boolean)));
      const displayHeading = uniqueHeadings.length > 0 ? uniqueHeadings.join(' | ') : (sortedGroup[0].heading || '');

      const splitSemi = (vals: (string | undefined)[]) => Array.from(new Set(
        vals.flatMap(v => (v || '').split(';').map(s => s.trim()).filter(Boolean))
      ));

      const allDomains = splitSemi(sortedGroup.map(p => p.management_domain));
      const allKeywords = splitSemi(sortedGroup.map(p => p.mgmt_d_keyword));
      const allIucnThreats = splitSemi(sortedGroup.map(p => p.iucn_threat));
      const allClauseTypes = splitSemi(sortedGroup.map(p => p.clause_type));
      const allDiscretionTypes = splitSemi(sortedGroup.map(p => p.discretion_type));
      const allDeonticModalities = splitSemi(sortedGroup.map(p => p.deontic_modality));
      const allRealms = splitSemi(sortedGroup.map(p => p.ecosystem_realm));
      const allScales = splitSemi(sortedGroup.map(p => p.spatial_scale));
      const allIgtTypes = splitSemi(sortedGroup.map(p => p.igt_statement_type));
      const anyCondition = sortedGroup.some(p => p.has_condition);
      const anyOrElse = sortedGroup.some(p => p.has_or_else);

      return {
        ...sortedGroup[0],
        heading: displayHeading,
        management_domain: allDomains.join(';'),
        mgmt_d_keyword: allKeywords.join('; '),
        iucn_threat: allIucnThreats.join(';'),
        clause_type: allClauseTypes.join(';'),
        discretion_type: allDiscretionTypes.join(';'),
        deontic_modality: allDeonticModalities.join(';'),
        ecosystem_realm: allRealms.join(';'),
        spatial_scale: allScales.join(';'),
        igt_statement_type: allIgtTypes.includes('Rule') ? 'Rule' : (allIgtTypes[0] || ''),
        has_condition: anyCondition,
        has_or_else: anyOrElse,
        paragraph: sortedGroup
          .map(item => item.paragraph)
          .filter(p => p && p.trim())
          .join('\n\n'),
        paragraphBlocks: sortedGroup.map(p => ({
          heading: p.heading,
          text: p.paragraph,
          mgmt_d_keyword: p.mgmt_d_keyword,
          management_domain: p.management_domain,
          clause_type: p.clause_type,
          clause_type_keyword: p.clause_type_keyword,
          clause_depth: p.clause_depth,
          element_type: p.element_type,
          is_parent_inherited_only: p.is_parent_inherited_only,
          context_source: p.context_source,
          igt_statement_type: p.igt_statement_type,
          has_condition: p.has_condition,
          has_or_else: p.has_or_else,
          deontic_modality: p.deontic_modality
        }))
      };
    });

    const isDomainOnlySelected = activeDomain !== 'All' && selectedActName === 'All' && selectedLegislationName === 'All';
    if (isDomainOnlySelected) {
      const legislationGroups = new Map<number, { items: typeof groupedArray; count: number }>();
      groupedArray.forEach(item => {
        if (!legislationGroups.has(item.legislation_id)) {
          legislationGroups.set(item.legislation_id, { items: [], count: 0 });
        }
        const group = legislationGroups.get(item.legislation_id)!;
        group.items.push(item);
        const keywordCount = (item.mgmt_d_keyword || '')
          .split(';')
          .map(k => k.trim())
          .filter(k => k.length > 0).length;
        group.count += keywordCount;
      });

      const sortedLegislations = Array.from(legislationGroups.entries())
        .sort((a, b) => b[1].count - a[1].count);

      return sortedLegislations.flatMap(([_, group]) => group.items);
    }

    groupedArray.sort((a, b) => {
      const aParsed = parseSectionForSort(a.section);
      const bParsed = parseSectionForSort(b.section);

      if (aParsed.isNumeric && bParsed.isNumeric) {
        return (aParsed.value as number) - (bParsed.value as number);
      }

      if (aParsed.isNumeric) return -1;
      if (bParsed.isNumeric) return 1;

      return String(aParsed.value).localeCompare(String(bParsed.value));
    });

    return groupedArray;
  }, [items, activeDomain, selectedActName, selectedLegislationName]);

  const visibleItems = useMemo(
    () => groupedItems.slice(0, visibleCount),
    [groupedItems, visibleCount]
  );

  const allVisibleExpanded =
    visibleItems.length > 0 && visibleItems.every((_, idx) => expandedItems.has(idx));

  const showHeadingAsTitle =
    (selectedActName && selectedActName !== 'All') ||
    (selectedLegislationName && selectedLegislationName !== 'All');

  const getLegislationDisplayName = (item: LegislationItem) => {
    const type = (item.legislation_type || '').toLowerCase();
    const isAct = type.includes('act');
    if (!isAct && item.legislation_name && item.legislation_name.trim()) {
      return item.legislation_name;
    }
    if (item.act_name && item.act_name.trim()) {
      return item.act_name;
    }
    return item.legislation_name || '';
  };

  const handleExpandAllVisible = () => {
    if (allVisibleExpanded) {
      setExpandedItems(new Set());
    } else {
      setExpandedItems(new Set(visibleItems.map((_, idx) => idx)));
    }
  };

  const noFiltersSelected =
    activeDomain === 'All' &&
    selectedActName === 'All' &&
    selectedLegislationName === 'All' &&
    !searchTerm &&
    (!selectedClauseType || selectedClauseType === 'All') &&
    (!selectedEcosystemRealm || selectedEcosystemRealm === 'All') &&
    (!selectedSpatialScale || selectedSpatialScale === 'All') &&
    (!selectedScope || selectedScope === 'All') &&
    (!selectedDeonticModality || selectedDeonticModality === 'All') &&
    (!selectedIgtStatementType || selectedIgtStatementType === 'All');

  if (noFiltersSelected) {
    return (
      <div className="py-16 text-center bg-gray-100 rounded-xl border border-dashed border-gray-300">
        <svg className="w-12 h-12 mx-auto text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <p className="text-gray-700 font-bold text-sm mb-2">Select a Starting Point</p>
        <p className="text-gray-600 text-xs max-w-md mx-auto">
          Choose a Management Domain, Ecosystem Realm, Clause/IGT filter, an Act, or enter a search term to view sections and paragraphs — or switch to <strong>Analytics</strong> above to explore the full corpus.
        </p>
      </div>
    );
  }

  if (groupedItems.length === 0) {
    return (
      <div className="py-16 text-center bg-gray-50 rounded-xl border border-gray-200">
        <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 9.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <p className="text-gray-700 font-bold text-sm mb-2">No Matches Found</p>
        <p className="text-gray-500 text-xs mb-4">Try broadening your filters or re-enabling parent-inherited labels.</p>
        {onClear && (
          <button
            onClick={onClear}
            className="text-white px-4 py-2 rounded text-xs font-bold uppercase"
            style={{ backgroundColor: '#6FA577' }}
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Compact Visual Key */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 bg-gray-100 rounded-lg border border-gray-200 text-[10px] text-gray-600">
        <span className="font-bold text-gray-500 uppercase tracking-wider">Key:</span>
        <span className="inline-flex items-center gap-1">
          <span className="bg-blue-200 text-blue-900 px-1 rounded font-semibold">term</span>
          Domain kw
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="underline decoration-2 decoration-orange-500 underline-offset-2 font-medium text-gray-800">term</span>
          Clause kw
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="bg-yellow-200 text-gray-900 px-1 rounded font-medium">term</span>
          Search
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-red-500">★</span> Mandatory
          <span className="text-yellow-500 ml-1">★</span> Discretionary
          <span className="text-purple-600 ml-1">★</span> Prohibitive
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[9px] text-slate-500 bg-white border border-slate-200 px-1 rounded">inherited</span>
          From parent chapeau
        </span>
      </div>

      {/* Count & Expand All */}
      <div className="flex justify-between items-center">
        <span className="text-[11px] font-semibold text-gray-600">
          Showing {visibleItems.length.toLocaleString()} of {groupedItems.length.toLocaleString()} section{groupedItems.length === 1 ? '' : 's'}
        </span>
        <button
          onClick={handleExpandAllVisible}
          className="text-[10px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded px-3 py-1 transition-colors"
        >
          {allVisibleExpanded ? 'Collapse Visible' : 'Expand Visible'}
        </button>
      </div>

      {visibleItems.map((item, idx) => {
        const combinedDiscretion = [item.discretion_type, item.deontic_modality]
          .filter(Boolean)
          .join(';')
          .split(';')
          .map(d => d.trim().toLowerCase())
          .filter(Boolean);
        const hasMandatory = combinedDiscretion.some(d => d === 'mandatory');
        const hasDiscretionary = combinedDiscretion.some(d => d === 'discretionary');
        const hasProhibitive = combinedDiscretion.some(d => d === 'prohibitive');
        const headingDomainKeywords = shouldHighlightKeywords
          ? filterKeywordsByDomain(item.mgmt_d_keyword || '', item.paragraph || item.heading, activeDomain)
          : [];

        return (
          <div
            key={`${item.legislation_id}-${item.section}-${item.paragraph_id}`}
            className="bg-white rounded-lg border border-gray-200 p-3 hover:shadow-md transition-all relative"
            style={{ borderLeftColor: JURISDICTION_COLORS[item.jurisdiction], borderLeftWidth: '3px' }}
          >
            {/* Discretion / Deontic Stars */}
            {(hasMandatory || hasDiscretionary || hasProhibitive) && (
              <div className="absolute bottom-2 right-2 flex gap-1">
                {hasMandatory && (
                  <span title="Mandatory language (must / shall)">
                    <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </span>
                )}
                {hasDiscretionary && (
                  <span title="Discretionary language (may / authorized)">
                    <svg className="w-4 h-4 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </span>
                )}
                {hasProhibitive && (
                  <span title="Prohibitive language (must not / shall not / may not)">
                    <svg className="w-4 h-4 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </span>
                )}
              </div>
            )}

            {/* Header row */}
            <div className="flex items-start gap-2 mb-2">
              <span
                className="px-2 py-0.5 rounded text-[8px] font-bold uppercase text-white flex-shrink-0 mt-0.5"
                style={{ backgroundColor: JURISDICTION_COLORS[item.jurisdiction] }}
                title={item.jurisdiction}
              >
                {item.jurisdiction[0]}
              </span>
              <div className="flex-1 min-w-0">
                {showHeadingAsTitle ? (
                  <div className="text-xs font-bold text-gray-800 line-clamp-2">
                    <RichTextHighlight
                      text={item.heading}
                      searchTerm={searchTerm}
                      domainKeywords={headingDomainKeywords}
                    />
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-bold text-gray-800 truncate">
                      <RichTextHighlight text={getLegislationDisplayName(item)} searchTerm={searchTerm} />
                    </div>
                    <div className="text-[11px] text-gray-600 truncate">
                      <RichTextHighlight
                        text={item.heading}
                        searchTerm={searchTerm}
                        domainKeywords={headingDomainKeywords}
                      />
                    </div>
                  </>
                )}
                {(item.agencies || item.last_amended_date) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-gray-400">
                    {item.agencies && (
                      <span className="truncate max-w-[360px]" title={`Responsible ministry/agency: ${item.agencies}`}>
                        {item.agencies}
                      </span>
                    )}
                    {item.agencies && item.last_amended_date && <span>·</span>}
                    {item.last_amended_date && (
                      <span className="flex-shrink-0">Amended {item.last_amended_date}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="text-[11px] font-mono font-bold text-gray-600">Section {item.section}</span>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open official statute"
                    aria-label={`Open official text for ${getLegislationDisplayName(item)}`}
                    className="text-blue-500 hover:text-blue-700 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
              </div>
            </div>

            {/* Body paragraphs */}
            <div className="mb-2">
              <div className={`space-y-2 ${!expandedItems.has(idx) ? 'line-clamp-2' : ''}`}>
                {(() => {
                  let lastHeading = '';
                  const shouldUnderlineClause = Boolean(selectedClauseType && selectedClauseType !== 'All');
                  const blocks: ParagraphBlock[] = item.paragraphBlocks || [{
                    heading: item.heading,
                    text: item.paragraph,
                    mgmt_d_keyword: item.mgmt_d_keyword,
                    management_domain: item.management_domain,
                    clause_type: item.clause_type,
                    clause_type_keyword: item.clause_type_keyword,
                    clause_depth: item.clause_depth || 0,
                    element_type: item.element_type || '',
                    is_parent_inherited_only: item.is_parent_inherited_only || false,
                    context_source: item.context_source || '',
                    igt_statement_type: item.igt_statement_type || '',
                    has_condition: item.has_condition || false,
                    has_or_else: item.has_or_else || false,
                    deontic_modality: item.deontic_modality || ''
                  }];

                  return blocks.map((block, blockIdx) => {
                    const headingText = (block.heading || '').trim();
                    const paraText = block.text || 'Text summary unavailable';

                    const blockDomain = block.management_domain || '';
                    const domainMatch =
                      activeDomain === 'All' ||
                      blockDomain.split(';').some(d => d.trim().toLowerCase() === activeDomain.toLowerCase());

                    const blockKeywords = shouldHighlightKeywords && domainMatch
                      ? filterKeywordsByDomain(block.mgmt_d_keyword || '', paraText, activeDomain)
                      : [];

                    const blockClauseType = block.clause_type || '';
                    const blockClauseTypes = blockClauseType.split(';').map(t => t.trim()).filter(Boolean);
                    const clauseMatch = shouldUnderlineClause && blockClauseTypes.some(
                      t => t.toLowerCase() === selectedClauseType!.toLowerCase()
                    );
                    const clauseKeywords = clauseMatch
                      ? (block.clause_type_keyword || '').split(';').map(k => k.trim()).filter(Boolean)
                      : [];

                    const showHeading = headingText && headingText !== lastHeading;
                    if (headingText) lastHeading = headingText;

                    const indentClass = expandedItems.has(idx) ? getIndentClass(block.clause_depth || 0) : '';

                    return (
                      <div key={blockIdx} className={`whitespace-pre-line text-[11px] text-gray-600 leading-tight ${indentClass}`}>
                        {showHeading && (
                          <div className="text-[10px] font-semibold text-gray-700 mb-0.5 mt-1">{headingText}</div>
                        )}
                        <RichTextHighlight
                          text={paraText}
                          searchTerm={searchTerm}
                          domainKeywords={blockKeywords}
                          clauseKeywords={clauseKeywords}
                        />
                        {expandedItems.has(idx) && block.is_parent_inherited_only && (
                          <span
                            className="inline-block text-[9px] text-slate-500 bg-slate-100 border border-slate-200 px-1 rounded ml-1.5 align-middle"
                            title="Labels inherited from parent statutory chapeau"
                          >
                            inherited
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
              {item.paragraph && item.paragraph.length > 150 && (
                <button
                  onClick={() => toggleExpanded(idx)}
                  className="text-[10px] text-blue-600 hover:text-blue-800 font-semibold mt-1 flex items-center gap-1"
                >
                  {expandedItems.has(idx) ? (
                    <>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
                      </svg>
                      Show less
                    </>
                  ) : (
                    <>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                      Read full text
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Badges row */}
            <div className="flex flex-wrap gap-1 text-[9px] pr-14">
              {item.management_domain && item.management_domain.split(';').filter(s => s.trim()).map((domain, i) => (
                <span key={`domain-${i}`} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100">{domain.trim()}</span>
              ))}
              {item.iucn_threat && item.iucn_threat.split(';').filter(s => s.trim()).map((threat, i) => (
                <span key={`threat-${i}`} className="px-1.5 py-0.5 bg-green-50 text-green-700 rounded border border-green-100">{threat.trim()}</span>
              ))}
              {item.ecosystem_realm && item.ecosystem_realm.split(';').filter(s => s.trim()).map((realm, i) => (
                <span key={`realm-${i}`} className="px-1.5 py-0.5 bg-teal-50 text-teal-700 rounded border border-teal-200">{realm.trim()}</span>
              ))}
              {item.spatial_scale && item.spatial_scale.split(';').filter(s => s.trim()).map((scale, i) => (
                <span key={`scale-${i}`} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded border border-indigo-200">{scale.trim()}</span>
              ))}
              {item.clause_type && item.clause_type.split(';').filter(s => s.trim()).map((type, i) => {
                const trimmed = type.trim();
                const isEnforcement = trimmed === 'Enforcement & Sanctions';
                return (
                  <span
                    key={`type-${i}`}
                    className={`px-1.5 py-0.5 rounded border ${
                      isEnforcement
                        ? 'bg-rose-50 text-rose-700 border-rose-200 font-semibold'
                        : 'bg-gray-100 text-gray-700 border-gray-200'
                    }`}
                  >
                    {trimmed}
                  </span>
                );
              })}
              {item.igt_statement_type && (
                <span
                  className={`px-1.5 py-0.5 rounded border font-semibold ${
                    item.igt_statement_type === 'Rule'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  IGT: {item.igt_statement_type}
                </span>
              )}
              {item.has_condition && (
                <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-200">
                  Condition
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Pagination Footer */}
      {visibleCount < groupedItems.length && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-lg px-4 py-3 mt-2">
          <span className="text-xs text-gray-600">
            Showing <strong>{visibleItems.length.toLocaleString()}</strong> of{' '}
            <strong>{groupedItems.length.toLocaleString()}</strong> sections
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setVisibleCount(prev => Math.min(groupedItems.length, prev + PAGE_SIZE))}
              className="px-3 py-1.5 text-xs font-semibold text-white rounded transition-colors hover:opacity-90"
              style={{ backgroundColor: '#2C3E50' }}
            >
              Show {Math.min(PAGE_SIZE, groupedItems.length - visibleCount)} more
            </button>
            <button
              onClick={() => setVisibleCount(groupedItems.length)}
              className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded transition-colors"
            >
              Show all ({groupedItems.length.toLocaleString()})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(LegislationList);
