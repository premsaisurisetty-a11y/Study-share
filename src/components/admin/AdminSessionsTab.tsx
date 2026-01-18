import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Shield, Trash2, Key, Users, Clock } from 'lucide-react';

interface AdminSession {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  username?: string;
}

interface AdminSessionsTabProps {
  currentAdminCode: string;
  onAdminCodeChange: (newCode: string) => void;
}

export function AdminSessionsTab({ currentAdminCode, onAdminCodeChange }: AdminSessionsTabProps) {
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [changeCodeDialogOpen, setChangeCodeDialogOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('admin_sessions')
      .select('id, user_id, created_at, expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    if (!error && data) {
      // Get usernames for each session
      const userIds = [...new Set(data.map(s => s.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, username')
        .in('user_id', userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);
      setSessions(data.map(s => ({ ...s, username: profileMap.get(s.user_id) || 'Unknown' })));
    }
    setLoading(false);
  };

  const handleRevokeSession = async (sessionId: string) => {
    const { error } = await supabase
      .from('admin_sessions')
      .delete()
      .eq('id', sessionId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to revoke session', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Admin session revoked' });
      fetchSessions();
    }
  };

  const handleChangeCode = () => {
    if (newCode.length < 6) {
      toast({ title: 'Error', description: 'Admin code must be at least 6 characters', variant: 'destructive' });
      return;
    }
    if (newCode !== confirmCode) {
      toast({ title: 'Error', description: 'Codes do not match', variant: 'destructive' });
      return;
    }
    
    onAdminCodeChange(newCode);
    setChangeCodeDialogOpen(false);
    setNewCode('');
    setConfirmCode('');
    toast({ title: 'Success', description: 'Admin code updated successfully. Note: This change is temporary and will reset when the page reloads.' });
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString();
  };

  const getTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diff = expires.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m remaining`;
  };

  return (
    <div className="space-y-6">
      {/* Admin Code Management */}
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Admin Access Code
              </CardTitle>
              <CardDescription>Manage the admin access code</CardDescription>
            </div>
            <Button onClick={() => setChangeCodeDialogOpen(true)} className="glass-button">
              <Key className="h-4 w-4 mr-2" />
              Change Code
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
            <Shield className="h-5 w-5 text-primary" />
            <span className="text-sm text-muted-foreground">
              Current code: <code className="bg-background px-2 py-1 rounded font-mono">{currentAdminCode.replace(/./g, '•')}</code>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Active Admin Sessions */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Active Admin Sessions
          </CardTitle>
          <CardDescription>Users currently with admin access</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-center py-4">Loading...</p>
          ) : sessions.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">No active admin sessions</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Username</TableHead>
                  <TableHead>Session Started</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Time Remaining</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => (
                  <TableRow key={session.id} className="hover:bg-muted/50 transition-colors">
                    <TableCell className="font-medium">{session.username}</TableCell>
                    <TableCell>{formatDate(session.created_at)}</TableCell>
                    <TableCell>{formatDate(session.expires_at)}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {getTimeRemaining(session.expires_at)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleRevokeSession(session.id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Change Code Dialog */}
      <Dialog open={changeCodeDialogOpen} onOpenChange={setChangeCodeDialogOpen}>
        <DialogContent className="glass-card">
          <DialogHeader>
            <DialogTitle>Change Admin Code</DialogTitle>
            <DialogDescription>
              Enter a new admin access code. This should be at least 6 characters.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">New Admin Code</label>
              <Input
                type="password"
                placeholder="Enter new code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Confirm New Code</label>
              <Input
                type="password"
                placeholder="Confirm new code"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangeCodeDialogOpen(false)} className="glass-button">
              Cancel
            </Button>
            <Button onClick={handleChangeCode}>
              Update Code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
