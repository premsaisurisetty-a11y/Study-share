import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Check, X, Trash2, Ban, ExternalLink, AlertTriangle, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';

interface ReportWithDetails {
  id: string;
  file_id: string;
  reporter_id: string;
  reason: string;
  status: string;
  created_at: string;
  file_name?: string;
  reporter_username?: string;
  uploader_id?: string;
  uploader_username?: string;
}

export function ReportsTab() {
  const [reports, setReports] = useState<ReportWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionDialog, setActionDialog] = useState<{
    type: 'dismiss' | 'delete' | 'ban';
    report: ReportWithDetails;
  } | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const { data: reportsData, error } = await supabase
        .from('file_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (reportsData && reportsData.length > 0) {
        // Fetch file details and usernames
        const fileIds = [...new Set(reportsData.map(r => r.file_id))];
        const reporterIds = [...new Set(reportsData.map(r => r.reporter_id))];

        const [filesRes, profilesRes] = await Promise.all([
          supabase.from('study_files').select('id, file_name, user_id').in('id', fileIds),
          supabase.from('profiles').select('user_id, username').in('user_id', reporterIds)
        ]);

        const fileMap = new Map(filesRes.data?.map(f => [f.id, { file_name: f.file_name, user_id: f.user_id }]) || []);
        const profileMap = new Map(profilesRes.data?.map(p => [p.user_id, p.username]) || []);

        // Get uploader usernames
        const uploaderIds = [...new Set(filesRes.data?.map(f => f.user_id) || [])];
        const { data: uploaderProfiles } = await supabase
          .from('profiles')
          .select('user_id, username')
          .in('user_id', uploaderIds);
        const uploaderMap = new Map(uploaderProfiles?.map(p => [p.user_id, p.username]) || []);

        setReports(reportsData.map(r => {
          const fileInfo = fileMap.get(r.file_id);
          return {
            ...r,
            file_name: fileInfo?.file_name || 'Deleted File',
            reporter_username: profileMap.get(r.reporter_id) || 'Unknown',
            uploader_id: fileInfo?.user_id,
            uploader_username: fileInfo?.user_id ? uploaderMap.get(fileInfo.user_id) : 'Unknown'
          };
        }));
      } else {
        setReports([]);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast({ title: 'Error', description: 'Failed to fetch reports', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = async (report: ReportWithDetails) => {
    setProcessing(true);
    try {
      const { error } = await supabase
        .from('file_reports')
        .update({ status: 'dismissed' })
        .eq('id', report.id);

      if (error) throw error;
      toast({ title: 'Report Dismissed', description: 'The report has been marked as false alarm.' });
      fetchReports();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to dismiss report', variant: 'destructive' });
    } finally {
      setProcessing(false);
      setActionDialog(null);
    }
  };

  const handleDeleteFile = async (report: ReportWithDetails) => {
    setProcessing(true);
    try {
      // Get file path first
      const { data: fileData } = await supabase
        .from('study_files')
        .select('file_path')
        .eq('id', report.file_id)
        .single();

      if (fileData) {
        await supabase.storage.from('study-files').remove([fileData.file_path]);
      }

      // Delete from database
      const { error } = await supabase
        .from('study_files')
        .delete()
        .eq('id', report.file_id);

      if (error) throw error;

      // Update report status
      await supabase
        .from('file_reports')
        .update({ status: 'resolved' })
        .eq('file_id', report.file_id);

      toast({ title: 'File Deleted', description: 'The reported file has been removed.' });
      fetchReports();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete file', variant: 'destructive' });
    } finally {
      setProcessing(false);
      setActionDialog(null);
    }
  };

  const handleBanUser = async (report: ReportWithDetails) => {
    setProcessing(true);
    try {
      if (!report.uploader_id) throw new Error('No uploader ID');

      // Ban the user
      const { error: banError } = await supabase
        .from('profiles')
        .update({ is_banned: true })
        .eq('user_id', report.uploader_id);

      if (banError) throw banError;

      // Also delete the file
      const { data: fileData } = await supabase
        .from('study_files')
        .select('file_path')
        .eq('id', report.file_id)
        .maybeSingle();

      if (fileData) {
        await supabase.storage.from('study-files').remove([fileData.file_path]);
        await supabase.from('study_files').delete().eq('id', report.file_id);
      }

      // Update all reports for this file
      await supabase
        .from('file_reports')
        .update({ status: 'resolved' })
        .eq('file_id', report.file_id);

      toast({
        title: 'User Banned',
        description: `${report.uploader_username} has been banned and the file was deleted.`
      });
      fetchReports();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to ban user', variant: 'destructive' });
    } finally {
      setProcessing(false);
      setActionDialog(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Pending</Badge>;
      case 'dismissed':
        return <Badge variant="secondary">Dismissed</Badge>;
      case 'resolved':
        return <Badge variant="outline" className="text-green-600 border-green-600">Resolved</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const pendingReports = reports.filter(r => r.status === 'pending');
  const resolvedReports = reports.filter(r => r.status !== 'pending');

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
      {/* Pending Reports */}
      <Card className="border-destructive/50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <CardTitle>Pending Reports ({pendingReports.length})</CardTitle>
          </div>
          <CardDescription>Files reported by users that need review</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingReports.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Check className="h-8 w-8 mx-auto mb-2 text-green-500" />
              <p>No pending reports - all clear!</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Reported By</TableHead>
                  <TableHead>Uploader</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingReports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell>
                      <Link
                        to={`/file/${report.file_id}`}
                        className="font-medium hover:text-primary flex items-center gap-1"
                      >
                        {report.file_name}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </TableCell>
                    <TableCell>{report.reporter_username}</TableCell>
                    <TableCell>{report.uploader_username}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{report.reason}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => setActionDialog({ type: 'dismiss', report })}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Dismiss
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8"
                          onClick={() => setActionDialog({ type: 'delete', report })}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8"
                          onClick={() => setActionDialog({ type: 'ban', report })}
                        >
                          <Ban className="h-3 w-3 mr-1" />
                          Ban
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

      {/* Resolved Reports */}
      {resolvedReports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Report History ({resolvedReports.length})</CardTitle>
            <CardDescription>Previously handled reports</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resolvedReports.slice(0, 10).map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium">{report.file_name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {report.reason}
                    </TableCell>
                    <TableCell>{getStatusBadge(report.status)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Action Confirmation Dialog */}
      <Dialog open={!!actionDialog} onOpenChange={() => setActionDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionDialog?.type === 'dismiss' && 'Dismiss Report'}
              {actionDialog?.type === 'delete' && 'Delete File'}
              {actionDialog?.type === 'ban' && 'Ban User'}
            </DialogTitle>
            <DialogDescription>
              {actionDialog?.type === 'dismiss' &&
                'This will mark the report as a false alarm. The file will remain on the platform.'}
              {actionDialog?.type === 'delete' &&
                `This will permanently delete "${actionDialog.report.file_name}" from the platform.`}
              {actionDialog?.type === 'ban' &&
                `This will ban ${actionDialog.report.uploader_username} and delete the reported file.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog(null)} disabled={processing}>
              Cancel
            </Button>
            <Button
              variant={actionDialog?.type === 'dismiss' ? 'secondary' : 'destructive'}
              onClick={() => {
                if (!actionDialog) return;
                if (actionDialog.type === 'dismiss') handleDismiss(actionDialog.report);
                else if (actionDialog.type === 'delete') handleDeleteFile(actionDialog.report);
                else handleBanUser(actionDialog.report);
              }}
              disabled={processing}
            >
              {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {actionDialog?.type === 'dismiss' && 'Dismiss'}
              {actionDialog?.type === 'delete' && 'Delete File'}
              {actionDialog?.type === 'ban' && 'Ban User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}