import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Loader2, MessageSquare } from 'lucide-react';

interface CommentWithDetails {
  id: string;
  file_id: string;
  user_id: string;
  content: string;
  created_at: string;
  file_name?: string;
  username?: string;
}

export function CommentsTab() {
  const { toast } = useToast();
  const [comments, setComments] = useState<CommentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetchComments();
  }, []);

  const fetchComments = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('file_comments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to load comments',
        variant: 'destructive'
      });
      setLoading(false);
      return;
    }

    // Fetch related file names and usernames
    const fileIds = [...new Set(data?.map(c => c.file_id) || [])];
    const userIds = [...new Set(data?.map(c => c.user_id) || [])];

    const [filesRes, profilesRes] = await Promise.all([
      supabase.from('study_files').select('id, file_name').in('id', fileIds),
      supabase.from('profiles').select('user_id, username').in('user_id', userIds)
    ]);

    const fileMap = new Map(filesRes.data?.map(f => [f.id, f.file_name]) || []);
    const profileMap = new Map(profilesRes.data?.map(p => [p.user_id, p.username]) || []);

    setComments((data || []).map(comment => ({
      ...comment,
      file_name: fileMap.get(comment.file_id) || 'Deleted File',
      username: profileMap.get(comment.user_id) || 'Unknown'
    })));

    setLoading(false);
  };

  const handleDelete = async (commentId: string) => {
    setDeleting(commentId);
    
    const { error } = await supabase
      .from('file_comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete comment',
        variant: 'destructive'
      });
    } else {
      toast({ title: 'Comment deleted' });
      setComments(prev => prev.filter(c => c.id !== commentId));
    }
    
    setDeleting(null);
  };

  if (loading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          <CardTitle>All Comments</CardTitle>
        </div>
        <CardDescription>
          View and manage all comments on files ({comments.length} total)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {comments.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No comments yet
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Comment</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {comments.map((comment) => (
                <TableRow key={comment.id} className="hover:bg-muted/50 transition-colors">
                  <TableCell className="font-medium">{comment.username}</TableCell>
                  <TableCell className="max-w-[150px] truncate">{comment.file_name}</TableCell>
                  <TableCell className="max-w-[300px]">
                    <p className="truncate">{comment.content}</p>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(comment.id)}
                      disabled={deleting === comment.id}
                    >
                      {deleting === comment.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}