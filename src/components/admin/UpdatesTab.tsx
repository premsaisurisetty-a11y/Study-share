import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface PlatformUpdate {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export function UpdatesTab() {
  const { user } = useAuth();
  const [updates, setUpdates] = useState<PlatformUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUpdate, setEditingUpdate] = useState<PlatformUpdate | null>(null);
  const [form, setForm] = useState({ title: '', content: '' });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchUpdates();
  }, []);

  const fetchUpdates = async () => {
    // Fetch all updates for admin view (not limited by 5 days)
    const { data, error } = await supabase
      .from('platform_updates')
      .select('*')
      .order('updated_at', { ascending: false });

    if (!error && data) {
      setUpdates(data);
    }
    setLoading(false);
  };

  const handleCreate = () => {
    setEditingUpdate(null);
    setForm({ title: '', content: '' });
    setDialogOpen(true);
  };

  const handleEdit = (update: PlatformUpdate) => {
    setEditingUpdate(update);
    setForm({ title: update.title, content: update.content });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      toast({ title: 'Error', description: 'Title and content are required', variant: 'destructive' });
      return;
    }

    if (editingUpdate) {
      const { error } = await supabase
        .from('platform_updates')
        .update({ title: form.title, content: form.content })
        .eq('id', editingUpdate.id);

      if (error) {
        toast({ title: 'Error', description: 'Failed to update', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Update saved' });
        setDialogOpen(false);
        fetchUpdates();
      }
    } else {
      const { error } = await supabase
        .from('platform_updates')
        .insert({ title: form.title, content: form.content, created_by: user?.id });

      if (error) {
        toast({ title: 'Error', description: 'Failed to create update', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Update created' });
        setDialogOpen(false);
        fetchUpdates();
      }
    }
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingId) return;

    const { error } = await supabase
      .from('platform_updates')
      .delete()
      .eq('id', deletingId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Update deleted' });
      fetchUpdates();
    }
    setDeleteDialogOpen(false);
    setDeletingId(null);
  };

  const isExpired = (updatedAt: string) => {
    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);
    return new Date(updatedAt) < fiveDaysAgo;
  };

  return (
    <>
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Platform Updates</CardTitle>
              <CardDescription>Manage announcements visible on the dashboard (visible for 5 days)</CardDescription>
            </div>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              New Update
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : updates.length === 0 ? (
            <p className="text-muted-foreground">No updates yet. Create one to announce something to users.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Content</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {updates.map((update) => (
                  <TableRow key={update.id}>
                    <TableCell className="font-medium">{update.title}</TableCell>
                    <TableCell className="max-w-xs truncate">{update.content}</TableCell>
                    <TableCell>{formatDistanceToNow(new Date(update.updated_at), { addSuffix: true })}</TableCell>
                    <TableCell>
                      {isExpired(update.updated_at) ? (
                        <span className="text-muted-foreground text-sm">Expired</span>
                      ) : (
                        <span className="text-green-600 text-sm">Visible</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleEdit(update)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDelete(update.id)}>
                          <Trash2 className="h-4 w-4" />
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

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUpdate ? 'Edit Update' : 'Create Update'}</DialogTitle>
            <DialogDescription>
              {editingUpdate ? 'Editing will reset the 5-day visibility timer.' : 'This update will be visible for 5 days.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Input
                placeholder="Title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <Textarea
                placeholder="Content"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>{editingUpdate ? 'Save' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Update</DialogTitle>
            <DialogDescription>Are you sure you want to delete this update? This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
