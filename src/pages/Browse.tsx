import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { FileCard } from '@/components/files/FileCard';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { StudyFile, SortOption } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Loader2, Filter, X, Search, SlidersHorizontal, 
  ChevronLeft, ChevronRight, Sparkles, TrendingUp, Clock, Star 
} from 'lucide-react';

const ITEMS_PER_PAGE = 12;

const BRANCHES = [
  { value: 'all', label: 'All Branches' },
  { value: 'KLH - Bachupally', label: 'KLH - Bachupally' },
  { value: 'KLH - AZIZ NAGAR', label: 'KLH - Aziz Nagar' },
  { value: 'KLU - VIJAYAWADA', label: 'KLU - Vijayawada' },
];

const YEARS = [
  { value: 'all', label: 'All Years' },
  { value: '1st Year', label: '1st Year' },
  { value: '2nd Year', label: '2nd Year' },
  { value: '3rd Year', label: '3rd Year' },
  { value: '4th Year', label: '4th Year' },
];

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [subject, setSubject] = useState('');
  const [semester, setSemester] = useState('');
  const [branch, setBranch] = useState('all');
  const [yearOfStudy, setYearOfStudy] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  // Debounce search
  useState(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  });

  const { data: allFiles = [], isLoading } = useQuery({
    queryKey: ['browse-files', debouncedSearch, subject, semester, branch, yearOfStudy, sortBy],
    queryFn: async () => {
      let query = supabase
        .from('study_files')
        .select(`*`)
        .eq('is_public', true);

      if (debouncedSearch) {
        // Match any part of the search term for better UX
        const searchTerms = debouncedSearch.toLowerCase().split(' ').filter(t => t.length > 0);
        if (searchTerms.length > 0) {
          const searchConditions = searchTerms.map(term => 
            `file_name.ilike.%${term}%,subject.ilike.%${term}%,topic.ilike.%${term}%,description.ilike.%${term}%`
          ).join(',');
          query = query.or(searchConditions);
        }
      }

      if (subject) {
        query = query.ilike('subject', `%${subject}%`);
      }

      if (semester) {
        query = query.ilike('semester', `%${semester}%`);
      }

      if (branch && branch !== 'all') {
        query = query.eq('branch', branch);
      }

      if (yearOfStudy && yearOfStudy !== 'all') {
        query = query.eq('year_of_study', yearOfStudy);
      }

      const { data, error } = await query;
      if (error) throw error;

      const filesWithDetails = await Promise.all(
        (data || []).map(async (file) => {
          const [{ data: ratingData }, { data: profileData }] = await Promise.all([
            supabase.rpc('get_file_average_rating', { p_file_id: file.id }),
            supabase.from('profiles').select('username').eq('user_id', file.user_id).maybeSingle()
          ]);
          return { 
            ...file, 
            average_rating: ratingData || 0,
            profiles: profileData
          } as StudyFile;
        })
      );

      return filesWithDetails;
    }
  });

  // Sort files client-side for rating support
  const sortedFiles = useMemo(() => {
    const files = [...allFiles];
    switch (sortBy) {
      case 'downloads':
        return files.sort((a, b) => b.download_count - a.download_count);
      case 'rating':
        return files.sort((a, b) => (b.average_rating || 0) - (a.average_rating || 0));
      case 'recent':
      default:
        return files.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
  }, [allFiles, sortBy]);

  // Pagination
  const totalPages = Math.ceil(sortedFiles.length / ITEMS_PER_PAGE);
  const paginatedFiles = sortedFiles.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
    const timer = setTimeout(() => {
      setDebouncedSearch(value);
      setSearchParams(value ? { search: value } : {});
    }, 300);
    return () => clearTimeout(timer);
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSubject('');
    setSemester('');
    setBranch('all');
    setYearOfStudy('all');
    setSortBy('recent');
    setPage(1);
    setSearchParams({});
  };

  const hasActiveFilters = search || subject || semester || branch !== 'all' || yearOfStudy !== 'all';

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <div className="border-b border-border bg-gradient-to-b from-primary/5 to-background">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
              <Sparkles className="h-4 w-4" />
              {sortedFiles.length} Study Materials Available
            </div>
            <h1 className="text-4xl font-bold mb-3 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              Find Your Study Materials
            </h1>
            <p className="text-muted-foreground text-lg">
              Discover quality notes, documents, and resources shared by fellow students
            </p>
          </div>

          {/* Search Bar */}
          <div className="max-w-2xl mx-auto">
            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground transition-colors group-focus-within:text-primary" />
              <Input
                type="text"
                placeholder="Search files, subjects, topics..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-12 pr-4 h-14 text-lg rounded-2xl border-2 transition-all focus:ring-4 focus:ring-primary/20 focus:border-primary"
              />
              {search && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                  onClick={() => handleSearch('')}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Filters Sidebar */}
          <div className="lg:w-72 flex-shrink-0">
            <div className="lg:sticky lg:top-24 space-y-6">
              {/* Mobile Filter Toggle */}
              <div className="flex items-center justify-between lg:hidden">
                <Button 
                  variant="outline" 
                  onClick={() => setShowFilters(!showFilters)}
                  className="gap-2"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                  {hasActiveFilters && (
                    <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 justify-center">
                      !
                    </Badge>
                  )}
                </Button>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    Clear All
                  </Button>
                )}
              </div>

              <div className={`space-y-5 ${showFilters ? 'block' : 'hidden lg:block'}`}>
                <Card className="overflow-hidden">
                  <CardContent className="p-5 space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Filter className="h-4 w-4" />
                        Filters
                      </h3>
                      {hasActiveFilters && (
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearFilters}>
                          Clear
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs uppercase text-muted-foreground tracking-wide">Branch</Label>
                      <Select value={branch} onValueChange={(v) => { setBranch(v); setPage(1); }}>
                        <SelectTrigger className="h-10">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {BRANCHES.map(b => (
                            <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs uppercase text-muted-foreground tracking-wide">Year</Label>
                      <Select value={yearOfStudy} onValueChange={(v) => { setYearOfStudy(v); setPage(1); }}>
                        <SelectTrigger className="h-10">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {YEARS.map(y => (
                            <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs uppercase text-muted-foreground tracking-wide">Subject</Label>
                      <Input
                        placeholder="e.g. Mathematics"
                        value={subject}
                        onChange={(e) => { setSubject(e.target.value); setPage(1); }}
                        className="h-10"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs uppercase text-muted-foreground tracking-wide">Semester</Label>
                      <Input
                        placeholder="e.g. Semester 1"
                        value={semester}
                        onChange={(e) => { setSemester(e.target.value); setPage(1); }}
                        className="h-10"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Sort Options */}
                <Card>
                  <CardContent className="p-5 space-y-3">
                    <h3 className="font-semibold text-sm">Sort By</h3>
                    <div className="grid gap-2">
                      <Button
                        variant={sortBy === 'recent' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="justify-start gap-2 h-9"
                        onClick={() => setSortBy('recent')}
                      >
                        <Clock className="h-4 w-4" />
                        Most Recent
                      </Button>
                      <Button
                        variant={sortBy === 'downloads' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="justify-start gap-2 h-9"
                        onClick={() => setSortBy('downloads')}
                      >
                        <TrendingUp className="h-4 w-4" />
                        Most Downloaded
                      </Button>
                      <Button
                        variant={sortBy === 'rating' ? 'secondary' : 'ghost'}
                        size="sm"
                        className="justify-start gap-2 h-9"
                        onClick={() => setSortBy('rating')}
                      >
                        <Star className="h-4 w-4" />
                        Highest Rated
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>

          {/* Files Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Loading study materials...</p>
              </div>
            ) : sortedFiles.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-20">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Search className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">No files found</h3>
                  <p className="text-muted-foreground text-center mb-4 max-w-sm">
                    We couldn't find any files matching your criteria. Try adjusting your filters.
                  </p>
                  {hasActiveFilters && (
                    <Button variant="outline" onClick={clearFilters}>
                      Clear all filters
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Results Header */}
                <div className="flex items-center justify-between mb-6">
                  <p className="text-sm text-muted-foreground">
                    Showing <span className="font-medium text-foreground">{((page - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(page * ITEMS_PER_PAGE, sortedFiles.length)}</span> of{' '}
                    <span className="font-medium text-foreground">{sortedFiles.length}</span> files
                  </p>
                  {hasActiveFilters && (
                    <div className="hidden sm:flex items-center gap-2">
                      {branch !== 'all' && (
                        <Badge variant="secondary" className="gap-1">
                          {branch}
                          <X className="h-3 w-3 cursor-pointer" onClick={() => setBranch('all')} />
                        </Badge>
                      )}
                      {yearOfStudy !== 'all' && (
                        <Badge variant="secondary" className="gap-1">
                          {yearOfStudy}
                          <X className="h-3 w-3 cursor-pointer" onClick={() => setYearOfStudy('all')} />
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                {/* Files Grid */}
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {paginatedFiles.map((file) => (
                    <FileCard key={file.id} file={file} />
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-10">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="h-10 w-10"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (page <= 3) {
                          pageNum = i + 1;
                        } else if (page >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = page - 2 + i;
                        }
                        return (
                          <Button
                            key={pageNum}
                            variant={page === pageNum ? 'default' : 'ghost'}
                            size="icon"
                            onClick={() => setPage(pageNum)}
                            className="h-10 w-10"
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>

                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="h-10 w-10"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}