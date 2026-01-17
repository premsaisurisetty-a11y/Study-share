import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StudyFile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { FileCard } from '@/components/files/FileCard';
import { PlatformUpdates } from '@/components/updates/PlatformUpdates';
import { 
  Upload, Download, Star, FileText, Trash2, Copy, 
  ExternalLink, Loader2, Plus, Eye, Lock, Globe, Shield,
  Bookmark, BookmarkCheck
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('files');

  if (!user) {
    navigate('/auth');
    return null;
  }

  // Fetch user profile
  const { data: profile } = useQuery({
    queryKey: ['profile', user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('user_id', user.id)
        .single();
      if (error) throw error;
      return data;
    }
  });

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['user-files', user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('study_files')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const filesWithRatings = await Promise.all(
        (data || []).map(async (file) => {
          const { data: ratingData } = await supabase
            .rpc('get_file_average_rating', { p_file_id: file.id });
          return { ...file, average_rating: ratingData || 0 } as StudyFile;
        })
      );

      return filesWithRatings;
    }
  });

  // Fetch bookmarked files
  const { data: bookmarkedFiles = [], isLoading: bookmarksLoading } = useQuery({
    queryKey: ['bookmarks', user.id],
    queryFn: async () => {
      const { data: bookmarks, error } = await supabase
        .from('bookmarks')
        .select('file_id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!bookmarks || bookmarks.length === 0) return [];

      const fileIds = bookmarks.map(b => b.file_id);
      const { data: filesData, error: filesError } = await supabase
        .from('study_files')
        .select('*')
        .in('id', fileIds);

      if (filesError) throw filesError;

      const filesWithDetails = await Promise.all(
        (filesData || []).map(async (file) => {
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

  const deleteMutation = useMutation({
    mutationFn: async (fileId: string) => {
      const file = files.find(f => f.id === fileId);
      if (!file) throw new Error('File not found');

      await supabase.storage
        .from('study-files')
        .remove([file.file_path]);

      const { error } = await supabase
        .from('study_files')
        .delete()
        .eq('id', fileId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-files'] });
      toast({ title: 'File deleted successfully' });
      setDeleteId(null);
    },
    onError: () => {
      toast({
        title: 'Failed to delete file',
        description: 'Please try again.',
        variant: 'destructive'
      });
    }
  });

  const copyShareLink = (file: StudyFile) => {
    const link = file.share_link 
      ? `${window.location.origin}/file/${file.id}?share=${file.share_link}`
      : `${window.location.origin}/file/${file.id}`;
    
    navigator.clipboard.writeText(link);
    toast({ title: 'Link copied to clipboard!' });
  };

  const totalDownloads = files.reduce((sum, file) => sum + file.download_count, 0);
  const publicFiles = files.filter(f => f.is_public).length;
  const privateFiles = files.filter(f => !f.is_public).length;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">
              Hello, {profile?.username || 'User'}!
            </h1>
            <p className="text-muted-foreground">Manage your uploaded study materials</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin">
                <Shield className="h-4 w-4 mr-2" />
                Admin
              </Link>
            </Button>
            <Button asChild>
              <Link to="/upload">
                <Plus className="h-4 w-4 mr-2" />
                Upload New
              </Link>
            </Button>
          </div>
        </div>

        {/* Platform Updates */}
        <div className="mb-8">
          <PlatformUpdates />
        </div>

        {/* Stats Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Files
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{files.length}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Downloads
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Download className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{totalDownloads}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Public Files
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{publicFiles}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Private Files
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-muted-foreground" />
                <span className="text-2xl font-bold">{privateFiles}</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Saved Files
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-primary" />
                <span className="text-2xl font-bold">{bookmarkedFiles.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="files" className="gap-2">
              <FileText className="h-4 w-4" />
              My Files
            </TabsTrigger>
            <TabsTrigger value="library" className="gap-2">
              <BookmarkCheck className="h-4 w-4" />
              My Library
              {bookmarkedFiles.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1">
                  {bookmarkedFiles.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="files">
            <Card>
              <CardHeader>
                <CardTitle>Your Uploaded Files</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : files.length === 0 ? (
                  <div className="text-center py-10">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground mb-4">You haven't uploaded any files yet</p>
                    <Button asChild>
                      <Link to="/upload">
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Your First File
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>File</TableHead>
                          <TableHead className="hidden md:table-cell">Subject</TableHead>
                          <TableHead className="hidden sm:table-cell">Visibility</TableHead>
                          <TableHead className="text-center">Downloads</TableHead>
                          <TableHead className="text-center hidden sm:table-cell">Rating</TableHead>
                          <TableHead className="hidden lg:table-cell">Uploaded</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {files.map((file) => (
                          <TableRow key={file.id}>
                            <TableCell>
                              <Link 
                                to={`/file/${file.id}`}
                                className="font-medium hover:text-primary transition-colors line-clamp-1 max-w-[200px]"
                              >
                                {file.file_name}
                              </Link>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="secondary">{file.subject}</Badge>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              {file.is_public ? (
                                <Badge variant="outline" className="gap-1">
                                  <Globe className="h-3 w-3" />
                                  Public
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="gap-1 text-muted-foreground">
                                  <Lock className="h-3 w-3" />
                                  Private
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-center">{file.download_count}</TableCell>
                            <TableCell className="text-center hidden sm:table-cell">
                              <div className="flex items-center justify-center gap-1">
                                <Star className="h-4 w-4 fill-warning text-warning" />
                                <span>{file.average_rating?.toFixed(1) || '0.0'}</span>
                              </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-muted-foreground">
                              {format(new Date(file.created_at), 'MMM d, yyyy')}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="icon" asChild>
                                  <Link to={`/file/${file.id}`}>
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  onClick={() => copyShareLink(file)}
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  onClick={() => setDeleteId(file.id)}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="library">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Your Saved Files</h2>
                  <p className="text-sm text-muted-foreground">Quick access to your bookmarked study materials</p>
                </div>
              </div>

              {bookmarksLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : bookmarkedFiles.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Bookmark className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">No saved files yet</h3>
                    <p className="text-muted-foreground text-center mb-4 max-w-sm">
                      Save files you want to access later. They'll appear here for quick access.
                    </p>
                    <Button asChild>
                      <Link to="/browse">Browse Files</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {bookmarkedFiles.map((file) => (
                    <FileCard key={file.id} file={file} />
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete File</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this file? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}