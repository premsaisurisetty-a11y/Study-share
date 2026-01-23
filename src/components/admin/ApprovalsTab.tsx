import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, X, FileText, Loader2, Clock, Eye } from 'lucide-react';
import { format } from 'date-fns';

interface PendingFile {
  id: string;
  file_name: string;
  file_path: string;
  subject: string;
  topic: string;
  semester: string;
  file_type: string;
  file_size: number;
  created_at: string;
  user_id: string;
  description: string | null;
  branch: string | null;
  username?: string;
}

export function ApprovalsTab() {
  const { toast } = useToast();
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const fetchPendingFiles = async () => {
    const { data: filesData, error } = await supabase
      .from('study_files')
      .select('id, file_name, file_path, subject, topic, semester, file_type, file_size, created_at, user_id, description, branch')
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching pending files:', error);
      setLoading(false);
      return;
    }

    if (filesData && filesData.length > 0) {
      const userIds = [...new Set(filesData.map(f => f.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, username')
        .in('user_id', userIds);
      
      const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);
      setPendingFiles(filesData.map(f => ({ ...f, username: profileMap.get(f.user_id) || 'Unknown' })));
    } else {
      setPendingFiles([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPendingFiles();
  }, []);

  const handleViewFile = async (file: PendingFile) => {
    setViewingId(file.id);
    try {
      const { data, error } = await supabase.storage
        .from('study-files')
        .createSignedUrl(file.file_path, 3600); // 1 hour expiry

      if (error) throw error;

      window.open(data.signedUrl, '_blank');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to open file for preview',
        variant: 'destructive'
      });
    } finally {
      setViewingId(null);
    }
  };

  const handleApproval = async (fileId: string, approve: boolean, filePath?: string) => {
    setProcessingId(fileId);
    
    if (approve) {
      const { error } = await supabase
        .from('study_files')
        .update({ approval_status: 'approved' })
        .eq('id', fileId);

      if (error) {
        toast({
          title: 'Error',
          description: 'Failed to approve file',
          variant: 'destructive'
        });
      } else {
        toast({
          title: 'File Approved',
          description: 'The file is now visible to all users'
        });
        fetchPendingFiles();
      }
    } else {
      // For rejection: delete from storage AND database
      if (filePath) {
        await supabase.storage.from('study-files').remove([filePath]);
      }
      
      const { error } = await supabase
        .from('study_files')
        .delete()
        .eq('id', fileId);

      if (error) {
        toast({
          title: 'Error',
          description: 'Failed to reject file',
          variant: 'destructive'
        });
      } else {
        toast({
          title: 'File Rejected',
          description: 'The file has been removed from the system'
        });
        fetchPendingFiles();
      }
    }
    
    setProcessingId(null);
  };

  const formatFileSize = (bytes: number) => {
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (pendingFiles.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Check className="h-12 w-12 text-primary mb-4" />
          <p className="text-lg font-medium">All caught up!</p>
          <p className="text-muted-foreground">No pending files to review</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="h-5 w-5 text-primary" />
        <span className="font-medium">{pendingFiles.length} pending approval{pendingFiles.length !== 1 ? 's' : ''}</span>
      </div>

      {pendingFiles.map((file) => (
        <Card key={file.id}>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <FileText className="h-5 w-5" />
                <div>
                  <CardTitle className="text-lg">{file.file_name}</CardTitle>
                  <CardDescription>
                    Uploaded by {file.username || 'Unknown'} • {format(new Date(file.created_at), 'MMM d, yyyy h:mm a')}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                Pending
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
              <div>
                <span className="text-muted-foreground">Subject:</span>
                <p className="font-medium">{file.subject}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Topic:</span>
                <p className="font-medium">{file.topic}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Semester:</span>
                <p className="font-medium">{file.semester}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Size:</span>
                <p className="font-medium">{formatFileSize(file.file_size)}</p>
              </div>
            </div>
            
            {file.description && (
              <p className="text-sm text-muted-foreground mb-4 bg-muted/50 p-3 rounded-lg">
                {file.description}
              </p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => handleViewFile(file)}
                disabled={viewingId === file.id}
              >
                {viewingId === file.id ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Eye className="h-4 w-4 mr-2" />
                )}
                View File
              </Button>
              <Button
                onClick={() => handleApproval(file.id, true)}
                disabled={processingId === file.id}
                className="flex-1"
              >
                {processingId === file.id ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Check className="h-4 w-4 mr-2" />
                )}
                Approve
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleApproval(file.id, false, file.file_path)}
                disabled={processingId === file.id}
                className="flex-1"
              >
                {processingId === file.id ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <X className="h-4 w-4 mr-2" />
                )}
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
