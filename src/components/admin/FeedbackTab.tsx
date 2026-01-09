import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, MessageSquare, Bug, Lightbulb, ThumbsUp } from 'lucide-react';

interface Feedback {
  id: string;
  user_id: string;
  file_id: string;
  feedback_type: string;
  message: string;
  created_at: string;
  username?: string;
  file_name?: string;
}

const typeIcons: Record<string, React.ReactNode> = {
  suggestion: <Lightbulb className="h-4 w-4 text-primary" />,
  bug: <Bug className="h-4 w-4 text-destructive" />,
  improvement: <ThumbsUp className="h-4 w-4 text-accent" />,
};

const typeBadgeVariants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  suggestion: 'default',
  bug: 'destructive',
  improvement: 'secondary',
};

export function FeedbackTab() {
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeedback();
  }, []);

  const fetchFeedback = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('file_feedback')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (data) {
        const userIds = [...new Set(data.map(f => f.user_id))];
        const fileIds = [...new Set(data.map(f => f.file_id))];

        const [usersRes, filesRes] = await Promise.all([
          supabase.from('profiles').select('user_id, username').in('user_id', userIds),
          supabase.from('study_files').select('id, file_name').in('id', fileIds)
        ]);

        const userMap = new Map(usersRes.data?.map(u => [u.user_id, u.username]) || []);
        const fileMap = new Map(filesRes.data?.map(f => [f.id, f.file_name]) || []);

        setFeedback(data.map(f => ({
          ...f,
          username: userMap.get(f.user_id) || 'Unknown',
          file_name: fileMap.get(f.file_id) || 'Deleted File'
        })));
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          User Feedback
        </CardTitle>
        <CardDescription>Feedback and suggestions from users after downloading files</CardDescription>
      </CardHeader>
      <CardContent>
        {feedback.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No feedback yet</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>User</TableHead>
                <TableHead>File</TableHead>
                <TableHead className="max-w-md">Message</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feedback.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Badge variant={typeBadgeVariants[item.feedback_type] || 'outline'} className="flex items-center gap-1 w-fit">
                      {typeIcons[item.feedback_type]}
                      {item.feedback_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{item.username}</TableCell>
                  <TableCell className="max-w-[150px] truncate">{item.file_name}</TableCell>
                  <TableCell className="max-w-md">
                    <p className="line-clamp-2">{item.message}</p>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(item.created_at).toLocaleDateString()}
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
