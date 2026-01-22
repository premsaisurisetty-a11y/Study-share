import { useState } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { StarRating } from '@/components/files/StarRating';
import { BookmarkButton } from '@/components/files/BookmarkButton';
import { FeedbackDialog } from '@/components/feedback/FeedbackDialog';
import { FileComments } from '@/components/files/FileComments';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StudyFile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow, format } from 'date-fns';
import { 
  FileText, Download, Star, Calendar, User, BookOpen, 
  Layers, Flag, ArrowLeft, Loader2 
} from 'lucide-react';

export default function FileDetails() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get('share');
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [reportReason, setReportReason] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const { data: file, isLoading, error } = useQuery({
    queryKey: ['file', id, shareToken],
    queryFn: async () => {
      if (!id) throw new Error('No file ID');

      // First try to get the file
      const { data, error } = await supabase
        .from('study_files')
        .select(`*`)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('File not found');

      // Check access: public files are always accessible
      // Private files need either owner access or valid share_link
      if (!data.is_public) {
        const isOwner = user && data.user_id === user.id;
        const hasValidShareLink = shareToken && data.share_link === shareToken;
        
        if (!isOwner && !hasValidShareLink) {
          throw new Error('Access denied');
        }
      }

      const [{ data: ratingData }, { data: profileData }] = await Promise.all([
        supabase.rpc('get_file_average_rating', { p_file_id: data.id }),
        supabase.from('profiles').select('username').eq('user_id', data.user_id).maybeSingle()
      ]);

      return { 
        ...data, 
        average_rating: ratingData || 0,
        profiles: profileData
      } as StudyFile;
    }
  });

  const { data: userRating } = useQuery({
    queryKey: ['user-rating', id, user?.id],
    queryFn: async () => {
      if (!user || !id) return null;

      const { data } = await supabase
        .from('file_ratings')
        .select('rating')
        .eq('file_id', id)
        .eq('user_id', user.id)
        .maybeSingle();

      return data?.rating || 0;
    },
    enabled: !!user && !!id
  });

  const rateMutation = useMutation({
    mutationFn: async (rating: number) => {
      if (!user || !id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('file_ratings')
        .upsert({
          file_id: id,
          user_id: user.id,
          rating
        }, { onConflict: 'file_id,user_id' });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['file', id] });
      queryClient.invalidateQueries({ queryKey: ['user-rating', id] });
      toast({ title: 'Rating submitted!' });
    }
  });

  const reportMutation = useMutation({
    mutationFn: async () => {
      if (!user || !id || !reportReason) throw new Error('Missing data');

      const { error } = await supabase
        .from('file_reports')
        .insert({
          file_id: id,
          reporter_id: user.id,
          reason: reportReason
        });

      if (error) throw error;
    },
    onSuccess: () => {
      setReportOpen(false);
      setReportReason('');
      toast({ 
        title: 'Report submitted',
        description: 'Thank you for helping keep the community safe.'
      });
    }
  });

  const handleDownload = async () => {
    if (!file) return;

    // Require authentication to download
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Please create an account or sign in to download files.',
        variant: 'destructive'
      });
      navigate('/auth?mode=signup');
      return;
    }

    try {
      // Increment download count
      await supabase.rpc('increment_download_count', { file_id: file.id });

      // Get download URL with download disposition
      const { data } = await supabase.storage
        .from('study-files')
        .createSignedUrl(file.file_path, 60, {
          download: file.original_file_name || file.file_name
        });

      if (data?.signedUrl) {
        // Create a hidden anchor to trigger actual download
        const link = document.createElement('a');
        link.href = data.signedUrl;
        link.download = file.original_file_name || file.file_name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        queryClient.invalidateQueries({ queryKey: ['file', id] });
        
        // Show feedback dialog after successful download
        setTimeout(() => {
          setFeedbackOpen(true);
        }, 1500);
      }
    } catch (error) {
      toast({
        title: 'Download failed',
        description: 'Could not download the file. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (!file || error) {
    const isAccessDenied = error?.message === 'Access denied';
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold mb-4">
            {isAccessDenied ? 'Access Denied' : 'File not found'}
          </h1>
          <p className="text-muted-foreground mb-6">
            {isAccessDenied 
              ? 'This is a private file. You need a valid share link to access it.'
              : 'This file may have been deleted or the link is invalid.'}
          </p>
          <Button asChild>
            <Link to="/browse">Browse Files</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Button variant="ghost" size="sm" className="mb-6" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start gap-4 mb-6">
                  <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="h-8 w-8 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h1 className="text-2xl font-bold mb-2">{file.file_name}</h1>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{file.subject}</Badge>
                      <Badge variant="outline">{file.topic}</Badge>
                      <Badge variant="outline">{file.semester}</Badge>
                    </div>
                  </div>
                </div>

                {file.description && (
                  <div className="mb-6">
                    <h3 className="font-medium mb-2">Description</h3>
                    <p className="text-muted-foreground">{file.description}</p>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="h-4 w-4" />
                    <span>Uploaded by {file.profiles?.username || 'Anonymous'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>{format(new Date(file.created_at), 'MMM d, yyyy')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Layers className="h-4 w-4" />
                    <span>{formatFileSize(file.file_size)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Download className="h-4 w-4" />
                    <span>{file.download_count} downloads</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Rating Section */}
            {user && (
              <Card>
                <CardContent className="p-6">
                  <h3 className="font-medium mb-3">Rate this file</h3>
                  <StarRating
                    rating={userRating || 0}
                    onRate={(rating) => rateMutation.mutate(rating)}
                    size="lg"
                  />
                  {userRating && (
                    <p className="text-sm text-muted-foreground mt-2">
                      You rated this {userRating} star{userRating !== 1 ? 's' : ''}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Comments Section */}
            <FileComments fileId={file.id} fileOwnerId={file.user_id} />
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 text-lg">
                  <Star className="h-5 w-5 fill-warning text-warning" />
                  <span className="font-semibold">{file.average_rating?.toFixed(1) || '0.0'}</span>
                  <span className="text-muted-foreground">rating</span>
                </div>

                <Button className="w-full" size="lg" onClick={handleDownload}>
                  <Download className="mr-2 h-5 w-5" />
                  {user ? 'Download' : 'Sign in to Download'}
                </Button>

                <BookmarkButton fileId={file.id} className="w-full" />

                {user && (
                  <Dialog open={reportOpen} onOpenChange={setReportOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="w-full">
                        <Flag className="mr-2 h-4 w-4" />
                        Report File
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Report File</DialogTitle>
                        <DialogDescription>
                          Help us keep StudyShare safe. Please explain why you're reporting this file.
                        </DialogDescription>
                      </DialogHeader>
                      <Textarea
                        placeholder="Describe the issue..."
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        rows={4}
                      />
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setReportOpen(false)}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={() => reportMutation.mutate()}
                          disabled={!reportReason || reportMutation.isPending}
                        >
                          {reportMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Submit Report
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </CardContent>
            </Card>

            {!user && (
              <Card className="bg-muted/50">
                <CardContent className="p-6 text-center">
                  <BookOpen className="h-8 w-8 text-primary mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground mb-4">
                    Sign in to rate files and access more features
                  </p>
                  <Button asChild size="sm">
                    <Link to="/auth">Sign In</Link>
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Feedback Dialog */}
        {file && (
          <FeedbackDialog
            open={feedbackOpen}
            onOpenChange={setFeedbackOpen}
            fileId={file.id}
            fileName={file.file_name}
          />
        )}
      </div>
    </div>
  );
}
