import React from 'react';
import { MANAGEMENT_DOMAINS } from '../constants';

interface SidebarProps {
  activeDomain: string;
  onDomainSelect: (domain: string) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit?: () => void;
  onSearchClear?: () => void;
  availableDomains?: Array<{ name: string; count: number }>;
}

const Sidebar: React.FC<SidebarProps> = ({
  activeDomain,
  onDomainSelect,
  searchTerm,
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  availableDomains
}) => {
  const domainsToDisplay = availableDomains && availableDomains.length > 0
    ? availableDomains.map(d => d.name)
    : MANAGEMENT_DOMAINS;

  const handleClear = () => {
    onSearchChange('');
    if (onSearchClear) {
      onSearchClear();
    }
  };

  return (
    <aside className="w-48 lg:w-56 h-full border-r border-gray-200 flex flex-col shadow-sm text-white overflow-hidden" style={{ backgroundColor: '#2C3E50' }}>
      {/* Search section */}
      <div className="px-3 py-3 border-b border-gray-200 flex-shrink-0">
        <label className="block text-[10px] font-bold text-white uppercase tracking-widest mb-2">
          Search Keywords
        </label>
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => onSearchSubmit?.()}
            className="absolute left-2 text-gray-400 hover:text-gray-700 transition-colors"
            title="Run search"
            aria-label="Run search"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onSearchSubmit?.();
              } else if (e.key === 'Escape' && searchTerm) {
                e.preventDefault();
                handleClear();
              }
            }}
            placeholder="Search keywords..."
            className="w-full bg-white border border-gray-300 rounded-lg pl-7 pr-7 py-2 text-xs text-gray-800 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 outline-none transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-2 text-gray-400 hover:text-gray-700 transition-colors"
              title="Clear search"
              aria-label="Clear search"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        <p className="text-[9px] text-gray-300 mt-1.5">Live filter · press Enter for instant</p>
      </div>

      <div className="px-4 py-3 border-b border-gray-200 flex-shrink-0">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">Management Domains</h3>
      </div>

      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-1">
        <button
          onClick={() => onDomainSelect('All')}
          className={`w-full text-left px-3 py-2.5 rounded text-sm transition-all font-semibold text-white hover:bg-white/10 ${
            activeDomain === 'All' ? 'bg-white/15' : ''
          }`}
        >
          ↺ All Domains
        </button>

        <div className="border-t border-white/20 my-2"></div>

        {domainsToDisplay
          .filter(domain => activeDomain === 'All' || activeDomain === domain)
          .map((domain) => {
            const domainInfo = availableDomains?.find(d => d.name === domain);
            const count = domainInfo?.count || 0;
            return (
              <button
                key={domain}
                onClick={() => onDomainSelect(domain)}
                className={`w-full text-left px-3 py-2.5 rounded text-sm transition-all break-words ${
                  activeDomain === domain
                    ? 'text-white font-semibold bg-white/15 shadow-sm'
                    : 'text-white hover:bg-white/10 font-normal'
                }`}
                title={domain}
              >
                <span>{domain}</span>
                {count > 0 && <span className="text-xs text-gray-300 ml-2">[{count}]</span>}
              </button>
            );
          })}
      </nav>
    </aside>
  );
};

export default Sidebar;
