import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Check, X, Eye, Loader2, Clock, FileText, ExternalLink } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface PendingFile {
  id: string;
  file_name: string;
  original_file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  subject: string;
  topic: string;
  description: string | null;
  user_id: string;
  created_at: string;
  approval_status: string;
  username?: string;
}

export function ApprovalsTab() {
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [approvedFiles, setApprovedFiles] = useState<PendingFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [actionDialog, setActionDialog] = useState<{
    type: 'approve' | 'reject';
    file: PendingFile;
  } | null>(null);

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      // Fetch pending files
      const { data: pendingData, error: pendingError } = await supabase
        .from('study_files')
        .select('id, file_name, original_file_name, file_path, file_type, file_size, subject, topic, description, user_id, created_at, approval_status')
        .eq('approval_status', 'pending')
        .order('created_at', { ascending: false });

      if (pendingError) throw pendingError;

      // Fetch recently approved/rejected files
      const { data: processedData, error: processedError } = await supabase
        .from('study_files')
        .select('id, file_name, original_file_name, file_path, file_type, file_size, subject, topic, description, user_id, created_at, approval_status')
        .in('approval_status', ['approved', 'rejected'])
        .order('created_at', { ascending: false })
        .limit(20);

      if (processedError) throw processedError;

      // Get usernames
      const allFiles = [...(pendingData || []), ...(processedData || [])];
      if (allFiles.length > 0) {
        const userIds = [...new Set(allFiles.map(f => f.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, username')
          .in('user_id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);

        setPendingFiles((pendingData || []).map(f => ({
          ...f,
          username: profileMap.get(f.user_id) || 'Unknown'
        })));

        setApprovedFiles((processedData || []).map(f => ({
          ...f,
          username: profileMap.get(f.user_id) || 'Unknown'
        })));
      } else {
        setPendingFiles([]);
        setApprovedFiles([]);
      }
    } catch (error) {
      console.error('Error fetching files:', error);
      toast({ title: 'Error', description: 'Failed to fetch pending files', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async (file: PendingFile) => {
    try {
      const { data, error } = await supabase.storage
        .from('study-files')
        .createSignedUrl(file.file_path, 3600); // 1 hour expiry

      if (error) throw error;
      
      setPreviewFileName(file.file_name);
      setPreviewUrl(data.signedUrl);
    } catch (error) {
      console.error('Error generating preview:', error);
      toast({ title: 'Error', description: 'Failed to generate preview', variant: 'destructive' });
    }
  };

  const handleApprove = async (file: PendingFile) => {
    setProcessing(file.id);
    try {
      const { error } = await supabase
        .from('study_files')
        .update({ approval_status: 'approved' })
        .eq('id', file.id);

      if (error) throw error;

      toast({ title: 'File Approved', description: `"${file.file_name}" is now live on StudyShare` });
      fetchFiles();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to approve file', variant: 'destructive' });
    } finally {
      setProcessing(null);
      setActionDialog(null);
    }
  };

  const handleReject = async (file: PendingFile) => {
    setProcessing(file.id);
    try {
      // Delete file from storage
      const { error: storageError } = await supabase.storage
        .from('study-files')
        .remove([file.file_path]);

      if (storageError) {
        console.error('Storage deletion error:', storageError);
      }

      // Delete the file record from database
      const { error: dbError } = await supabase
        .from('study_files')
        .delete()
        .eq('id', file.id);

      if (dbError) throw dbError;

      toast({ title: 'File Rejected', description: `"${file.file_name}" has been rejected and deleted` });
      fetchFiles();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to reject file', variant: 'destructive' });
    } finally {
      setProcessing(null);
      setActionDialog(null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const getFileTypeLabel = (type: string) => {
    if (type.includes('pdf')) return 'PDF';
    if (type.includes('word') || type.includes('document')) return 'DOC';
    if (type.includes('presentation') || type.includes('powerpoint')) return 'PPT';
    return 'File';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pending Approvals */}
      <Card className="border-primary/50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <CardTitle>Pending Approvals ({pendingFiles.length})</CardTitle>
          </div>
          <CardDescription>Files waiting for admin review</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingFiles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Check className="h-8 w-8 mx-auto mb-2 text-green-500" />
              <p>No pending files - all caught up!</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Uploader</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingFiles.map((file) => (
                  <TableRow key={file.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {getFileTypeLabel(file.file_type)}
                        </Badge>
                        <span className="font-medium">{file.file_name}</span>
                      </div>
                      {file.description && (
                        <p className="text-xs text-muted-foreground mt-1 truncate max-w-[200px]">
                          {file.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{file.subject}</TableCell>
                    <TableCell>{file.username}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatFileSize(file.file_size)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => handlePreview(file)}
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          className="h-8"
                          onClick={() => setActionDialog({ type: 'approve', file })}
                          disabled={processing === file.id}
                        >
                          {processing === file.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <>
                              <Check className="h-3 w-3 mr-1" />
                              Approve
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8"
                          onClick={() => setActionDialog({ type: 'reject', file })}
                          disabled={processing === file.id}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Decisions */}
      {approvedFiles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Decisions</CardTitle>
            <CardDescription>Recently approved files</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Uploader</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvedFiles.map((file) => (
                  <TableRow key={file.id}>
                    <TableCell className="font-medium">{file.file_name}</TableCell>
                    <TableCell>{file.subject}</TableCell>
                    <TableCell>{file.username}</TableCell>
                    <TableCell>
                      {file.approval_status === 'approved' ? (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          <Check className="h-3 w-3 mr-1" /> Approved
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <X className="h-3 w-3 mr-1" /> Rejected
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Preview Dialog */}
      <Dialog open={!!previewUrl} onOpenChange={() => setPreviewUrl(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {previewFileName}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-[60vh]">
            {previewUrl && (
              <iframe
                src={previewUrl}
                className="w-full h-[60vh] border rounded-lg"
                title="File Preview"
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewUrl(null)}>
              Close
            </Button>
            {previewUrl && (
              <Button asChild>
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open in New Tab
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Action Confirmation Dialog */}
      <Dialog open={!!actionDialog} onOpenChange={() => setActionDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionDialog?.type === 'approve' ? 'Approve File' : 'Reject File'}
            </DialogTitle>
            <DialogDescription>
              {actionDialog?.type === 'approve'
                ? `This will make "${actionDialog?.file.file_name}" available on StudyShare.`
                : `This will permanently delete "${actionDialog?.file.file_name}" from the platform.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)} disabled={!!processing}>
              Cancel
            </Button>
            <Button
              variant={actionDialog?.type === 'approve' ? 'default' : 'destructive'}
              onClick={() => {
                if (!actionDialog) return;
                if (actionDialog.type === 'approve') handleApprove(actionDialog.file);
                else handleReject(actionDialog.file);
              }}
              disabled={!!processing}
            >
              {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {actionDialog?.type === 'approve' ? 'Approve' : 'Reject & Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
