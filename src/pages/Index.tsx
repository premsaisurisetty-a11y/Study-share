import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Navbar } from '@/components/layout/Navbar';
import { SearchBar } from '@/components/files/SearchBar';
import { FileCard } from '@/components/files/FileCard';
import { HeroUpdatesBanner } from '@/components/updates/HeroUpdatesBanner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { StudyFile } from '@/lib/types';
import { BookOpen, Upload, Users, Star, ArrowRight, TrendingUp, Linkedin } from 'lucide-react';
import heroBg from '@/assets/hero-bg.jpg';

export default function Index() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: popularFiles = [] } = useQuery({
    queryKey: ['popular-files'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('study_files')
        .select(`*`)
        .eq('is_public', true)
        .order('download_count', { ascending: false })
        .limit(6);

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
    navigate(`/browse?search=${encodeURIComponent(query)}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-background" />
        
        <div className="container relative mx-auto px-4 py-20 md:py-32">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
              Share Knowledge,
              <span className="text-primary block">Ace Together</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-6 max-w-2xl mx-auto">
              A community-driven platform where students help each other by sharing quality study notes, 
              PDFs, and materials from the best teachers.
            </p>
            
            <HeroUpdatesBanner />
            
            <SearchBar 
              onSearch={handleSearch} 
              placeholder="Search for notes by subject, topic, or keyword..."
              className="max-w-xl mx-auto mb-8"
            />

            <div className="flex flex-wrap gap-4 justify-center">
              <Button size="lg" asChild>
                <Link to="/browse">
                  <BookOpen className="mr-2 h-5 w-5" />
                  Browse Files
                </Link>
              </Button>
              {user ? (
                <Button size="lg" variant="outline" asChild>
                  <Link to="/upload">
                    <Upload className="mr-2 h-5 w-5" />
                    Upload Notes
                  </Link>
                </Button>
              ) : (
                <Button size="lg" variant="outline" asChild>
                  <Link to="/auth?mode=signup">
                    Get Started Free
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center p-6">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Upload className="h-7 w-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Easy Uploads</h3>
              <p className="text-muted-foreground">
                Upload PDFs, docs, and presentations up to 5MB with detailed metadata
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-7 w-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Community Driven</h3>
              <p className="text-muted-foreground">
                Rate files, discover popular content, and help others succeed
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Star className="h-7 w-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Quality Content</h3>
              <p className="text-muted-foreground">
                Find the best notes from top-rated teachers and students
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Files Section */}
      {popularFiles.length > 0 && (
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <TrendingUp className="h-6 w-6 text-primary" />
                <h2 className="text-2xl font-bold">Popular Files</h2>
              </div>
              <Button variant="ghost" asChild>
                <Link to="/browse">
                  View All
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {popularFiles.map((file) => (
                <FileCard key={file.id} file={file} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA Section */}
      {!user && (
        <section className="py-16 bg-primary text-primary-foreground">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Share Your Notes?</h2>
            <p className="text-primary-foreground/80 mb-8 max-w-xl mx-auto">
              Join thousands of students helping each other succeed. Upload your notes and access 
              quality study materials from your peers.
            </p>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/auth?mode=signup">
                Create Free Account
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="py-8 border-t border-border">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p className="mb-2">© 2026 StudyShare. Built with ❤️ for students.</p>
          <p className="flex items-center justify-center gap-2 flex-wrap">
            <span>Made by</span>
            <a 
              href="https://www.linkedin.com/in/jithinreddygurrala/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:text-primary/80 transition-colors"
            >
              Jithin Reddy
              <Linkedin className="h-4 w-4 ml-1" />
            </a>
            <span>,</span>
            <a 
              href="https://www.linkedin.com/in/jayavarapu-sri-charan-43273137b/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:text-primary/80 transition-colors"
            >
              Sri Charan
              <Linkedin className="h-4 w-4 ml-1" />
            </a>
            <span>&</span>
            <a 
              href="https://www.linkedin.com/in/surisetti-prem-sai-872003382/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center text-primary hover:text-primary/80 transition-colors"
            >
              Prem
              <Linkedin className="h-4 w-4 ml-1" />
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
