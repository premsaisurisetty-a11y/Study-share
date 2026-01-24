import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Navbar } from '@/components/layout/Navbar';
import { ReportsTab } from '@/components/admin/ReportsTab';
import { FeedbackTab } from '@/components/admin/FeedbackTab';
import { CommentsTab } from '@/components/admin/CommentsTab';
import { SendWarningDialog } from '@/components/admin/SendWarningDialog';
import { AnnouncementsTab } from '@/components/admin/AnnouncementsTab';
import { ApprovalsTab } from '@/components/admin/ApprovalsTab';
import { Shield, Trash2, Edit, Ban, Check, X, LogOut, AlertTriangle, FileText, Users, Star, MessageSquare, Send, MessageCircle, Megaphone, ClipboardCheck } from 'lucide-react';

const ADMIN_CODE = '2@Kluklh';

interface FileWithProfile {
  id: string;
  file_name: string;
  subject: string;
  topic: string;
  description: string | null;
  user_id: string;
  created_at: string;
  username?: string;
}

interface UserProfile {
  id: string;
  user_id: string;
  username: string;
  is_banned: boolean;
  created_at: string;
}

interface FileRating {
  id: string;
  file_id: string;
  user_id: string;
  rating: number;
  created_at: string;
  file_name?: string;
  username?: string;
}

export default function Admin() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [files, setFiles] = useState<FileWithProfile[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [ratings, setRatings] = useState<FileRating[]>([]);
  const [activeTab, setActiveTab] = useState<'approvals' | 'reports' | 'files' | 'users' | 'ratings' | 'feedback' | 'comments' | 'announcements'>('approvals');
  const [reportCount, setReportCount] = useState(0);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  
  // Edit dialog state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<FileWithProfile | null>(null);
  const [editForm, setEditForm] = useState({ file_name: '', subject: '', topic: '', description: '' });
  
  // Delete confirmation
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<{ type: 'file' | 'rating'; id: string } | null>(null);

  // Warning dialog
  const [warningDialogOpen, setWarningDialogOpen] = useState(false);
  const [warningTarget, setWarningTarget] = useState<{ userId: string; username: string } | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      checkAdminSession();
    }
  }, [user]);

  useEffect(() => {
    if (isAdmin) {
      fetchData();
      fetchReportCount();
      fetchPendingApprovalCount();
    }
  }, [isAdmin, activeTab]);

  const fetchPendingApprovalCount = async () => {
    const { count } = await supabase
      .from('study_files')
      .select('*', { count: 'exact', head: true })
      .eq('approval_status', 'pending');
    setPendingApprovalCount(count || 0);
  };

  const checkAdminSession = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('admin_sessions')
      .select('*')
      .eq('user_id', user.id)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    
    if (data) {
      setIsAdmin(true);
    }
  };

  const fetchReportCount = async () => {
    const { count } = await supabase
      .from('file_reports')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    setReportCount(count || 0);
  };

  const handleCodeSubmit = async () => {
    if (codeInput === ADMIN_CODE && user) {
      const { error } = await supabase.from('admin_sessions').insert({
        user_id: user.id
      });
      
      if (error) {
        toast({ title: 'Error', description: 'Failed to create admin session', variant: 'destructive' });
        return;
      }
      
      setIsAdmin(true);
      toast({ title: 'Access Granted', description: 'You now have admin privileges for 24 hours' });
    } else {
      toast({ title: 'Invalid Code', description: 'The admin code is incorrect', variant: 'destructive' });
    }
    setCodeInput('');
  };

  const handleLogoutAdmin = async () => {
    if (!user) return;
    
    await supabase.from('admin_sessions').delete().eq('user_id', user.id);
    setIsAdmin(false);
    toast({ title: 'Logged Out', description: 'Admin session ended' });
  };

  const fetchData = async () => {
    if (activeTab === 'files') {
      const { data: filesData } = await supabase
        .from('study_files')
        .select('id, file_name, subject, topic, description, user_id, created_at')
        .order('created_at', { ascending: false });
      
      if (filesData) {
        const userIds = [...new Set(filesData.map(f => f.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, username')
          .in('user_id', userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);
        setFiles(filesData.map(f => ({ ...f, username: profileMap.get(f.user_id) || 'Unknown' })));
      }
    } else if (activeTab === 'users') {
      const { data: usersData } = await supabase
        .from('profiles')
        .select('id, user_id, username, is_banned, created_at')
        .order('created_at', { ascending: false });
      
      if (usersData) {
        setUsers(usersData);
      }
    } else if (activeTab === 'ratings') {
      const { data: ratingsData } = await supabase
        .from('file_ratings')
        .select('id, file_id, user_id, rating, created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      
      if (ratingsData) {
        const fileIds = [...new Set(ratingsData.map(r => r.file_id))];
        const userIds = [...new Set(ratingsData.map(r => r.user_id))];
        
        const [filesRes, profilesRes] = await Promise.all([
          supabase.from('study_files').select('id, file_name').in('id', fileIds),
          supabase.from('profiles').select('user_id, username').in('user_id', userIds)
        ]);
        
        const fileMap = new Map(filesRes.data?.map(f => [f.id, f.file_name]) || []);
        const profileMap = new Map(profilesRes.data?.map(p => [p.user_id, p.username]) || []);
        
        setRatings(ratingsData.map(r => ({
          ...r,
          file_name: fileMap.get(r.file_id) || 'Unknown',
          username: profileMap.get(r.user_id) || 'Unknown'
        })));
      }
    }
  };

  const handleEditFile = (file: FileWithProfile) => {
    setEditingFile(file);
    setEditForm({
      file_name: file.file_name,
      subject: file.subject,
      topic: file.topic,
      description: file.description || ''
    });
    setEditDialogOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editingFile) return;
    
    const { error } = await supabase
      .from('study_files')
      .update({
        file_name: editForm.file_name,
        subject: editForm.subject,
        topic: editForm.topic,
        description: editForm.description || null
      })
      .eq('id', editingFile.id);
    
    if (error) {
      toast({ title: 'Error', description: 'Failed to update file', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'File updated successfully' });
      setEditDialogOpen(false);
      fetchData();
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    setDeletingItem({ type: 'file', id: fileId });
    setDeleteDialogOpen(true);
  };

  const handleDeleteRating = async (ratingId: string) => {
    setDeletingItem({ type: 'rating', id: ratingId });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingItem) return;
    
    if (deletingItem.type === 'file') {
      const { data: fileData } = await supabase
        .from('study_files')
        .select('file_path')
        .eq('id', deletingItem.id)
        .single();
      
      if (fileData) {
        await supabase.storage.from('study-files').remove([fileData.file_path]);
      }
      
      const { error } = await supabase.from('study_files').delete().eq('id', deletingItem.id);
      if (error) {
        toast({ title: 'Error', description: 'Failed to delete file', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'File deleted successfully' });
      }
    } else {
      const { error } = await supabase.from('file_ratings').delete().eq('id', deletingItem.id);
      if (error) {
        toast({ title: 'Error', description: 'Failed to delete rating', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Rating deleted successfully' });
      }
    }
    
    setDeleteDialogOpen(false);
    setDeletingItem(null);
    fetchData();
  };

  const handleToggleBan = async (profile: UserProfile) => {
    const { error } = await supabase
      .from('profiles')
      .update({ is_banned: !profile.is_banned })
      .eq('id', profile.id);
    
    if (error) {
      toast({ title: 'Error', description: 'Failed to update user status', variant: 'destructive' });
    } else {
      toast({ 
        title: 'Success', 
        description: profile.is_banned ? 'User unbanned' : 'User banned' 
      });
      fetchData();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 flex justify-center">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16 flex justify-center">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <Shield className="h-12 w-12 mx-auto text-primary mb-4" />
              <CardTitle>Admin Access</CardTitle>
              <CardDescription>Enter the admin code to access the admin panel</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="password"
                placeholder="Enter admin code"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCodeSubmit()}
              />
              <Button onClick={handleCodeSubmit} className="w-full">
                Submit
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Admin Panel</h1>
          </div>
          <Button variant="outline" onClick={handleLogoutAdmin}>
            <LogOut className="h-4 w-4 mr-2" />
            Exit Admin Mode
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 flex-wrap">
          <Button 
            variant={activeTab === 'approvals' ? 'default' : 'outline'}
            onClick={() => setActiveTab('approvals')}
            className="relative glass-button"
          >
            <ClipboardCheck className="h-4 w-4 mr-2" />
            Approvals
            {pendingApprovalCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                {pendingApprovalCount}
              </span>
            )}
          </Button>
          <Button 
            variant={activeTab === 'reports' ? 'default' : 'outline'}
            onClick={() => setActiveTab('reports')}
            className="relative glass-button"
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Reports
            {reportCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
                {reportCount}
              </span>
            )}
          </Button>
          <Button 
            variant={activeTab === 'files' ? 'default' : 'outline'}
            onClick={() => setActiveTab('files')}
            className="glass-button"
          >
            <FileText className="h-4 w-4 mr-2" />
            Files
          </Button>
          <Button 
            variant={activeTab === 'users' ? 'default' : 'outline'}
            onClick={() => setActiveTab('users')}
            className="glass-button"
          >
            <Users className="h-4 w-4 mr-2" />
            Users
          </Button>
          <Button 
            variant={activeTab === 'ratings' ? 'default' : 'outline'}
            onClick={() => setActiveTab('ratings')}
            className="glass-button"
          >
            <Star className="h-4 w-4 mr-2" />
            Ratings
          </Button>
          <Button 
            variant={activeTab === 'feedback' ? 'default' : 'outline'}
            onClick={() => setActiveTab('feedback')}
            className="glass-button"
          >
            <MessageSquare className="h-4 w-4 mr-2" />
            Feedback
          </Button>
          <Button 
            variant={activeTab === 'comments' ? 'default' : 'outline'}
            onClick={() => setActiveTab('comments')}
            className="glass-button"
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            Comments
          </Button>
          <Button 
            variant={activeTab === 'announcements' ? 'default' : 'outline'}
            onClick={() => setActiveTab('announcements')}
            className="glass-button"
          >
            <Megaphone className="h-4 w-4 mr-2" />
            Announcements
          </Button>
        </div>

        {/* Approvals Tab */}
        {activeTab === 'approvals' && <ApprovalsTab />}

        {/* Reports Tab */}
        {activeTab === 'reports' && <ReportsTab />}

        {/* Files Tab */}
        {activeTab === 'files' && (
          <Card>
            <CardHeader>
              <CardTitle>All Files</CardTitle>
              <CardDescription>Manage all uploaded files</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File Name</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Topic</TableHead>
                    <TableHead>Uploader</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {files.map((file) => (
                    <TableRow key={file.id}>
                      <TableCell className="font-medium">{file.file_name}</TableCell>
                      <TableCell>{file.subject}</TableCell>
                      <TableCell>{file.topic}</TableCell>
                      <TableCell>{file.username}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleEditFile(file)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteFile(file.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>All Users</CardTitle>
              <CardDescription>Manage user accounts and send warnings</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Username</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((profile) => (
                    <TableRow key={profile.id} className="hover:bg-muted/50 transition-colors">
                      <TableCell className="font-medium">{profile.username}</TableCell>
                      <TableCell>
                        {profile.is_banned ? (
                          <span className="text-destructive flex items-center gap-1">
                            <X className="h-4 w-4" /> Banned
                          </span>
                        ) : (
                          <span className="text-green-600 flex items-center gap-1">
                            <Check className="h-4 w-4" /> Active
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{new Date(profile.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setWarningTarget({ userId: profile.user_id, username: profile.username });
                              setWarningDialogOpen(true);
                            }}
                            className="glass-button"
                          >
                            <Send className="h-4 w-4 mr-1" />
                            Warn
                          </Button>
                          <Button
                            size="sm"
                            variant={profile.is_banned ? 'outline' : 'destructive'}
                            onClick={() => handleToggleBan(profile)}
                          >
                            <Ban className="h-4 w-4 mr-1" />
                            {profile.is_banned ? 'Unban' : 'Ban'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Feedback Tab */}
        {activeTab === 'feedback' && <FeedbackTab />}

        {/* Ratings Tab */}
        {activeTab === 'ratings' && (
          <Card>
            <CardHeader>
              <CardTitle>All Ratings</CardTitle>
              <CardDescription>Manage file ratings</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ratings.map((rating) => (
                    <TableRow key={rating.id}>
                      <TableCell className="font-medium">{rating.file_name}</TableCell>
                      <TableCell>{rating.username}</TableCell>
                      <TableCell>{rating.rating} / 5</TableCell>
                      <TableCell>{new Date(rating.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="destructive" onClick={() => handleDeleteRating(rating.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Comments Tab */}
        {activeTab === 'comments' && <CommentsTab />}

        {/* Announcements Tab */}
        {activeTab === 'announcements' && <AnnouncementsTab />}

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit File</DialogTitle>
              <DialogDescription>Update file details</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">File Name</label>
                <Input
                  value={editForm.file_name}
                  onChange={(e) => setEditForm({ ...editForm, file_name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Subject</label>
                <Input
                  value={editForm.subject}
                  onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Topic</label>
                <Input
                  value={editForm.topic}
                  onChange={(e) => setEditForm({ ...editForm, topic: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveEdit}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="glass-card">
            <DialogHeader>
              <DialogTitle>Confirm Delete</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this {deletingItem?.type}? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} className="glass-button">Cancel</Button>
              <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Send Warning Dialog */}
        {warningTarget && (
          <SendWarningDialog
            open={warningDialogOpen}
            onOpenChange={setWarningDialogOpen}
            targetUserId={warningTarget.userId}
            targetUsername={warningTarget.username}
          />
        )}
      </div>
    </div>
  );
}