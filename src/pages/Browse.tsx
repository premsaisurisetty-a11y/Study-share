import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { SearchBar } from '@/components/files/SearchBar';
import { FileCard } from '@/components/files/FileCard';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { StudyFile, SortOption } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, Filter, X } from 'lucide-react';

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [subject, setSubject] = useState('');
  const [semester, setSemester] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [showFilters, setShowFilters] = useState(false);

  const { data: files = [], isLoading, refetch } = useQuery({
    queryKey: ['browse-files', search, subject, semester, sortBy],
    queryFn: async () => {
      let query = supabase
        .from('study_files')
        .select(`*`)
        .eq('is_public', true);

      if (search) {
        query = query.or(`file_name.ilike.%${search}%,subject.ilike.%${search}%,topic.ilike.%${search}%,description.ilike.%${search}%`);
      }

      if (subject) {
        query = query.ilike('subject', `%${subject}%`);
      }

      if (semester) {
        query = query.ilike('semester', `%${semester}%`);
      }

      if (sortBy === 'downloads') {
        query = query.order('download_count', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false });
      }

      const { data, error } = await query.limit(50);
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

  const handleSearch = (query: string) => {
    setSearch(query);
    setSearchParams(query ? { search: query } : {});
  };

  const clearFilters = () => {
    setSearch('');
    setSubject('');
    setSemester('');
    setSortBy('recent');
    setSearchParams({});
  };

  const hasActiveFilters = search || subject || semester;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Browse Study Materials</h1>
          <p className="text-muted-foreground">
            Discover quality notes and documents shared by students
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Filters Sidebar */}
          <div className="lg:w-64 flex-shrink-0">
            <div className="lg:sticky lg:top-24">
              <div className="flex items-center justify-between mb-4 lg:hidden">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <Filter className="h-4 w-4 mr-2" />
                  Filters
                </Button>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                )}
              </div>

              <div className={`space-y-6 ${showFilters ? 'block' : 'hidden lg:block'}`}>
                <div>
                  <Label className="mb-2 block">Search</Label>
                  <SearchBar onSearch={handleSearch} placeholder="Search..." />
                </div>

                <div>
                  <Label htmlFor="subject" className="mb-2 block">Subject</Label>
                  <Input
                    id="subject"
                    placeholder="e.g. Mathematics"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="semester" className="mb-2 block">Semester/Class</Label>
                  <Input
                    id="semester"
                    placeholder="e.g. Semester 1"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                  />
                </div>

                <div>
                  <Label className="mb-2 block">Sort By</Label>
                  <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Most Recent</SelectItem>
                      <SelectItem value="downloads">Most Downloaded</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {hasActiveFilters && (
                  <Button variant="outline" className="w-full hidden lg:flex" onClick={clearFilters}>
                    <X className="h-4 w-4 mr-2" />
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Files Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : files.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-muted-foreground mb-4">No files found matching your criteria</p>
                {hasActiveFilters && (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters and try again
                  </Button>
                )}
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground mb-4">
                  {files.length} file{files.length !== 1 ? 's' : ''} found
                </p>
                <div className="grid md:grid-cols-2 gap-6">
                  {files.map((file) => (
                    <FileCard key={file.id} file={file} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
