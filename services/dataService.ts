import Papa from 'papaparse';
import { 
  LegislationItem, 
  ParagraphRow, 
  LegislationRow, 
  IucnKeywordRow, 
  GovernanceKeywordRow,
  LoadDataResult
} from '../types';

// Cache for loaded data
let dataCacheResult: LoadDataResult | null = null;
let governanceKeywordCache: Map<string, string[]> | null = null;

/**
 * Parse CSV file from URL
 */
async function parseCSV<T>(url: string): Promise<T[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url}: ${response.statusText}`);
  }
  
  const csvText = await response.text();
  
  return new Promise((resolve, reject) => {
    Papa.parse<T>(csvText, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      complete: (results) => {
        if (results.errors.length > 0) {
          console.warn(`CSV parsing warnings for ${url}:`, results.errors);
        }
        resolve(results.data);
      },
      error: (error) => reject(error),
    });
  });
}

/**
 * Get the last modified date of a CSV file from HTTP headers
 */
async function getCSVLastModifiedDate(url: string): Promise<string> {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    const lastModified = response.headers.get('Last-Modified');
    if (lastModified) {
      const date = new Date(lastModified);
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    }
    return 'Unknown';
  } catch (error) {
    console.warn('Could not read Last-Modified header via HEAD:', error);
    return 'Unknown';
  }
}

/**
 * Extract IUCN threats from paragraph text using keyword matching
 */
function extractIucnThreats(
  paragraphText: string,
  iucnKeywordMap: Map<string, string>
): string {
  const lowerText = paragraphText.toLowerCase();
  const matchedThreats = new Set<string>();
  
  iucnKeywordMap.forEach((threat, keyword) => {
    if (lowerText.includes(keyword.toLowerCase())) {
      matchedThreats.add(threat);
    }
  });
  
  return Array.from(matchedThreats).join('; ');
}

/**
 * Extract governance keywords from paragraph text for specific management domains
 */
function extractGovernanceKeywords(
  paragraphText: string,
  managementDomain: string,
  governanceKeywordMap: Map<string, string[]>
): string {
  const lowerText = paragraphText.toLowerCase();
  const domainsToCheck = managementDomain.split(';').map(d => d.trim());
  const matchedKeywords = new Set<string>();
  
  // For each domain in this paragraph, check if it has governance keywords defined
  domainsToCheck.forEach(domain => {
    const keywords = governanceKeywordMap.get(domain.toLowerCase());
    if (keywords) {
      keywords.forEach(keyword => {
        // Use word boundary matching for more accurate results
        const regex = new RegExp(`\\b${keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
        if (regex.test(lowerText)) {
          matchedKeywords.add(keyword);
        }
      });
    }
  });
  
  return Array.from(matchedKeywords).join('; ');
}

/**
 * Load all CSV files and join them into LegislationItem array
 */
export async function loadLegislationData(): Promise<LoadDataResult> {
  // Return cached data ONLY if we have both data and a valid last processed date
  // We don't cache if lastProcessed is 'Unknown' to allow retries
  if (dataCacheResult && dataCacheResult.lastProcessed !== 'Unknown') {
    console.log('Returning cached data with last processed date:', dataCacheResult.lastProcessed);
    return dataCacheResult;
  }

  console.log('Loading CSV files...');
  
  // Determine the base path based on environment
  // In development: files are at /filename.csv
  // In production with GitHub Pages: files are at /LAPSE_dashboard/filename.csv
  const basePath = import.meta.env.BASE_URL || '/';
  const paragraphUrl = `${basePath}paragraph_output.csv`;
  
  // Check HTTP Last-Modified via HEAD on small legislation_output.csv, fallback to build date
  const legUrl = `${basePath}legislation_output.csv`;
  const [paragraphRows, legislationRows, iucnKeywordRows, governanceKeywordRows, headerDate] = await Promise.all([
    parseCSV<ParagraphRow>(paragraphUrl),
    parseCSV<LegislationRow>(legUrl),
    parseCSV<IucnKeywordRow>(`${basePath}iucn_l2_keywords.csv`),
    parseCSV<GovernanceKeywordRow>(`${basePath}governance_keywords.csv`),
    getCSVLastModifiedDate(legUrl),
  ]);

  const lastProcessedDate = headerDate !== 'Unknown' ? headerDate : 'December 15, 2026';
  
  console.log(`Loaded ${paragraphRows.length} paragraphs, ${legislationRows.length} legislation records`);
  console.log(`Loaded ${iucnKeywordRows.length} IUCN keywords, ${governanceKeywordRows.length} governance keywords`);
  console.log(`Data last processed: ${lastProcessedDate}`);

  // Create lookup maps
  const legislationMap = new Map<string, LegislationRow>();
  legislationRows.forEach(leg => {
    legislationMap.set(leg.legislation_id, leg);
  });

  // Create IUCN keyword map (keyword -> IUCN L2 category)
  const iucnKeywordMap = new Map<string, string>();
  iucnKeywordRows.forEach(row => {
    iucnKeywordMap.set(row.keyword.toLowerCase(), row.iucn_l2);
  });

  // Create governance keyword map (management_domain -> array of keywords)
  const governanceKeywordMap = new Map<string, string[]>();
  governanceKeywordRows.forEach(row => {
    const domain = row.management_domain.toLowerCase();
    if (!governanceKeywordMap.has(domain)) {
      governanceKeywordMap.set(domain, []);
    }
    governanceKeywordMap.get(domain)!.push(row.keyword);
  });

  // Cache governance keywords for use in filtering
  governanceKeywordCache = governanceKeywordMap;

  // Join paragraphs with legislation data
  const joinedData: LegislationItem[] = paragraphRows.map((para, index) => {
    const legislation = legislationMap.get(para.legislation_id);
    
    if (!legislation) {
      console.warn(`No legislation found for paragraph ${para.paragraph_id}, legislation_id: ${para.legislation_id}`);
    }

    // Use pipeline-computed IUCN L2 & governance labels directly when present so
    // exclude_pattern guards and parent-child inheritance are preserved intact.
    const hasPipelineIucn = Object.prototype.hasOwnProperty.call(para, 'iucn_l2');
    const iucnThreat = hasPipelineIucn
      ? (para.iucn_l2 || '')
      : (para.paragraph ? extractIucnThreats(para.paragraph, iucnKeywordMap) : '');

    const hasPipelineLabelSources = Object.prototype.hasOwnProperty.call(para, 'label_sources');
    const combinedMgmtKeywords = hasPipelineLabelSources
      ? (para.mgmt_d_keyword || '')
      : [
          para.mgmt_d_keyword,
          (para.paragraph && para.management_domain
            ? extractGovernanceKeywords(para.paragraph, para.management_domain, governanceKeywordMap)
            : '')
        ].filter(Boolean).join('; ');

    // Combine all keywords for aggregate display
    const allKeywords = [
      combinedMgmtKeywords,
      para.clause_type_keyword,
    ].filter(Boolean).join('; ');

    const parsedParentId = para.parent_paragraph_id ? parseInt(para.parent_paragraph_id, 10) : NaN;
    const parsedRootId = para.root_paragraph_id ? parseInt(para.root_paragraph_id, 10) : NaN;
    const parsedDepth = para.clause_depth ? parseInt(para.clause_depth, 10) : 0;
    const labelSources = para.label_sources || '';
    const sourceTokens = labelSources.split(';').map(s => s.trim().toLowerCase()).filter(Boolean);
    const isParentInheritedOnly = sourceTokens.length > 0 && sourceTokens.every(s => s === 'parent_clause');

    return {
      id: String(index + 1),
      paragraph_id: parseInt(para.paragraph_id, 10) || 0,
      legislation_id: parseInt(para.legislation_id, 10) || 0,
      jurisdiction: (legislation?.jurisdiction || 'Federal') as 'Federal' | 'Provincial',
      legislation_type: legislation?.legislation_type || '',
      act_name: legislation?.act_name || '',
      legislation_name: legislation?.legislation_name || '',
      url: legislation?.url || '',
      agencies: legislation?.agencies || '',
      last_amended_date: legislation?.last_amended_date || '',
      section: para.section || '',
      heading: para.heading || '',
      paragraph: para.paragraph || '',
      management_domain: para.management_domain || '',
      mgmt_d_keyword: combinedMgmtKeywords,
      clause_type: para.clause_type || '',
      clause_type_keyword: para.clause_type_keyword || '',
      actionable_type: para.actionable_type || '',
      responsible_official: para.responsible_official || '',
      discretion_type: para.discretion_type || '',
      iucn_threat: iucnThreat,
      scope: para.scope || '',
      h_category: para.h_category || '',
      element_type: para.element_type || '',
      parent_paragraph_id: Number.isNaN(parsedParentId) ? null : parsedParentId,
      root_paragraph_id: Number.isNaN(parsedRootId) ? null : parsedRootId,
      clause_depth: Number.isNaN(parsedDepth) ? 0 : parsedDepth,
      deontic_modality: para.deontic_modality || '',
      ecosystem_realm: para.ecosystem_realm || '',
      spatial_scale: para.spatial_scale || '',
      igt_statement_type: para.igt_statement_type || '',
      has_condition: (para.has_condition || '').toLowerCase() === 'true',
      has_or_else: (para.has_or_else || '').toLowerCase() === 'true',
      context_source: para.context_source || '',
      label_sources: labelSources,
      is_parent_inherited_only: isParentInheritedOnly,
      aggregate_keywords: allKeywords,
    };
  });

  // Create the result object with data and last processed date
  const result: LoadDataResult = {
    data: joinedData,
    lastProcessed: lastProcessedDate
  };
  
  // Cache the result
  dataCacheResult = result;
  
  console.log(`Successfully joined ${joinedData.length} legislation items`);
  
  return result;
}

/**
 * Get governance keywords for a specific management domain
 */
export function getGovernanceKeywordsForDomain(domain: string): string[] {
  if (!governanceKeywordCache) {
    return [];
  }
  return governanceKeywordCache.get(domain.toLowerCase()) || [];
}

/**
 * Filter keywords by matching against governance keywords for a specific domain
 */
export function filterKeywordsByDomain(
  allKeywords: string,
  paragraphText: string,
  targetDomain: string
): string[] {
  if (!targetDomain || targetDomain === 'All' || !governanceKeywordCache) {
    // If no specific domain selected, return all keywords
    return allKeywords.split(';').map(k => k.trim()).filter(k => k.length > 0);
  }

  // Check if this domain has governance keywords defined
  const domainKeywords = governanceKeywordCache.get(targetDomain.toLowerCase());
  const isGovernanceDomain = domainKeywords && domainKeywords.length > 0;
  
  if (!isGovernanceDomain) {
    // Not a governance domain, return all keywords
    return allKeywords.split(';').map(k => k.trim()).filter(k => k.length > 0);
  }

  // For governance domains, filter keywords to only those belonging to the target domain
  const lowerText = paragraphText.toLowerCase();
  const matchedKeywords: string[] = [];

  domainKeywords.forEach(keyword => {
    const regex = new RegExp(`\\b${keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (regex.test(lowerText)) {
      matchedKeywords.push(keyword);
    }
  });

  return matchedKeywords;
}

/**
 * Clear the data cache (useful for testing or reloading)
 */
export function clearCache(): void {
  dataCacheResult = null;
  governanceKeywordCache = null;
}
