export interface LegislationItem {
  id: string;
  paragraph_id: number;
  legislation_id: number;
  jurisdiction: 'Federal' | 'Provincial';
  legislation_type: string;
  act_name: string;
  legislation_name: string;
  url: string;
  agencies: string;
  last_amended_date?: string;
  section: string;
  heading: string;
  paragraph: string;
  management_domain: string;
  mgmt_d_keyword: string;
  clause_type: string;
  clause_type_keyword: string;
  actionable_type?: string;
  responsible_official?: string;
  discretion_type?: string;
  iucn_threat: string;
  scope: string;
  h_category: string;
  element_type: string;
  parent_paragraph_id: number | null;
  root_paragraph_id: number | null;
  clause_depth: number;
  deontic_modality: string;
  ecosystem_realm: string;
  spatial_scale: string;
  igt_statement_type: string;
  has_condition: boolean;
  has_or_else: boolean;
  context_source: string;
  label_sources: string;
  is_parent_inherited_only: boolean;
  aggregate_keywords: string;
}

export interface ParagraphRow {
  paragraph_id: string;
  legislation_id: string;
  section: string;
  heading: string;
  paragraph: string;
  management_domain: string;
  mgmt_d_keyword: string;
  clause_type: string;
  clause_type_keyword: string;
  actionable_type: string;
  responsible_official: string;
  discretion_type: string;
  iucn_l2?: string;
  scope?: string;
  h_category?: string;
  element_type?: string;
  parent_paragraph_id?: string;
  root_paragraph_id?: string;
  clause_depth?: string;
  deontic_modality?: string;
  ecosystem_realm?: string;
  spatial_scale?: string;
  igt_statement_type?: string;
  has_condition?: string;
  has_or_else?: string;
  context_source?: string;
  label_sources?: string;
}

export interface LegislationRow {
  legislation_id: string;
  jurisdiction: string;
  legislation_type: string;
  act_name: string;
  legislation_name: string;
  url: string;
  agencies: string;
  instrument_id?: string;
  instrument_subtype?: string;
  consolidation_date?: string;
  last_amended_date?: string;
  enabling_act_id?: string;
}

export interface IucnKeywordRow {
  iucn_l2: string;
  keyword: string;
}

export interface GovernanceKeywordRow {
  management_domain: string;
  keyword: string;
  scope: string;
}

export interface FilterState {
  jurisdiction: 'All' | 'Federal' | 'Provincial';
  managementDomain: string;
  searchTerm: string;
  actName: string;
  legislationName: string;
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
}

export interface FilterOption {
  name: string;
  count: number;
}

export interface ChartData {
  name: string;
  value: number;
}

export interface LoadDataResult {
  data: LegislationItem[];
  lastProcessed: string;
}
