import { Search, Filter, SortAsc, SortDesc, RefreshCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { TIER_LEVELS, TIER_META } from "@/lib/tiers";

interface FilterState {
  search: string;
  status: string;
  role: string;
  tier: string;
  sortBy: 'name' | 'email' | 'created_at' | 'status';
  sortOrder: 'asc' | 'desc';
}

interface StatusCounts {
  all: number;
  pending_approval: number;
  approved: number;
  active: number;
  suspended: number;
  rejected: number;
}

interface EnhancedUserFiltersProps {
  filters: FilterState;
  statusCounts: StatusCounts;
  onFiltersChange: (filters: FilterState) => void;
  onRefresh: () => void;
}

export function EnhancedUserFilters({ 
  filters, 
  statusCounts, 
  onFiltersChange, 
  onRefresh 
}: EnhancedUserFiltersProps) {
  
  const updateFilter = (key: keyof FilterState, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearFilters = () => {
    onFiltersChange({
      search: '',
      status: 'all',
      role: 'all',
      tier: 'all',
      sortBy: 'created_at',
      sortOrder: 'desc'
    });
  };

  const activeFiltersCount = [
    filters.search && 'search',
    filters.status !== 'all' && 'status',
    filters.role !== 'all' && 'role',
    filters.tier !== 'all' && 'tier'
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Search and Primary Filters */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <div className="relative flex-1 sm:min-w-[12rem]">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            enterKeyHint="search"
            aria-label="Search users"
            placeholder="Search users"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-3">
          <Select value={filters.status} onValueChange={(value) => updateFilter('status', value)}>
            <SelectTrigger className="w-full sm:w-48">
              <Filter className="h-4 w-4 mr-2 flex-shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status ({statusCounts.all})</SelectItem>
              <SelectItem value="pending_approval">
                Pending ({statusCounts.pending_approval})
              </SelectItem>
              <SelectItem value="approved">Approved ({statusCounts.approved})</SelectItem>
              <SelectItem value="active">Active ({statusCounts.active})</SelectItem>
              <SelectItem value="suspended">Suspended ({statusCounts.suspended})</SelectItem>
              <SelectItem value="rejected">Rejected ({statusCounts.rejected})</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filters.role} onValueChange={(value) => updateFilter('role', value)}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="All Roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="master_admin">Master Admin</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="basic">Basic</SelectItem>
              <SelectItem value="user">Standard User</SelectItem>
              <SelectItem value="no_roles">No Roles</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filters.tier} onValueChange={(value) => updateFilter('tier', value)}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All Tiers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tiers</SelectItem>
              {TIER_LEVELS.map((tier) => (
                <SelectItem key={tier} value={tier}>
                  {TIER_META[tier].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Sort and Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Select 
            value={`${filters.sortBy}-${filters.sortOrder}`} 
            onValueChange={(value) => {
              const [sortBy, sortOrder] = value.split('-') as [FilterState['sortBy'], FilterState['sortOrder']];
              onFiltersChange({ ...filters, sortBy, sortOrder });
            }}
          >
            <SelectTrigger className="w-full sm:w-48">
              {filters.sortOrder === 'asc' ? (
                <SortAsc className="h-4 w-4 mr-2" />
              ) : (
                <SortDesc className="h-4 w-4 mr-2" />
              )}
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Name (A-Z)</SelectItem>
              <SelectItem value="name-desc">Name (Z-A)</SelectItem>
              <SelectItem value="email-asc">Email (A-Z)</SelectItem>
              <SelectItem value="email-desc">Email (Z-A)</SelectItem>
              <SelectItem value="created_at-desc">Newest First</SelectItem>
              <SelectItem value="created_at-asc">Oldest First</SelectItem>
              <SelectItem value="status-asc">Status (A-Z)</SelectItem>
              <SelectItem value="status-desc">Status (Z-A)</SelectItem>
            </SelectContent>
          </Select>
          
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-micro">
                {activeFiltersCount} filter{activeFiltersCount > 1 ? 's' : ''} active
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-7 px-2 text-micro"
              >
                Clear all
              </Button>
            </div>
          )}
        </div>
        
        <Button variant="outline" onClick={onRefresh} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Status Overview Cards */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pb-3">
        {[
          { key: 'pending_approval', label: 'Pending' },
          { key: 'approved', label: 'Approved' },
          { key: 'active', label: 'Active' },
          { key: 'suspended', label: 'Suspended' },
          { key: 'rejected', label: 'Rejected' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => updateFilter('status', key)}
            className={`text-center py-2.5 rounded-lg border transition-colors bg-muted/40 hover:bg-muted/80 ${
              filters.status === key ? 'ring-2 ring-primary bg-primary/5' : ''
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <div className="font-semibold text-base sm:text-lg text-foreground">
                {statusCounts[key as keyof StatusCounts]}
              </div>
              <div className="text-[10px] sm:text-xs text-muted-foreground font-medium leading-tight">
                {label}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}