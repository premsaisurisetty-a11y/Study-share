import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Megaphone, Bell, Loader2 } from 'lucide-react';

type DisplayType = 'notification' | 'announcement' | 'both';

export function AnnouncementsTab() {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [displayType, setDisplayType] = useState<DisplayType>('both');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!user || !title.trim() || !message.trim()) {
      toast({ title: 'Error', description: 'Please fill in all fields', variant: 'destructive' });
      return;
    }

    setSending(true);
    try {
      // Get all user IDs to send to
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('user_id');

      if (profileError) throw profileError;

      if (!profiles || profiles.length === 0) {
        toast({ title: 'No users', description: 'No users to send announcement to', variant: 'destructive' });
        return;
      }

      // Insert notification for all users
      const notifications = profiles.map(p => ({
        user_id: p.user_id,
        title: title.trim(),
        message: message.trim(),
        type: 'announcement',
        display_type: displayType
      }));

      const { error } = await supabase.from('notifications').insert(notifications);

      if (error) throw error;

      toast({ 
        title: 'Announcement sent!', 
        description: `Sent to ${profiles.length} users as ${displayType === 'both' ? 'notification + popup' : displayType}` 
      });
      
      setTitle('');
      setMessage('');
      setDisplayType('both');
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to send announcement', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Megaphone className="h-5 w-5" />
          Post Announcement
        </CardTitle>
        <CardDescription>Send announcements to all users</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            placeholder="Announcement title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="message">Message</Label>
          <Textarea
            id="message"
            placeholder="Write your announcement..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            maxLength={500}
          />
        </div>

        <div className="space-y-3">
          <Label>Display As</Label>
          <RadioGroup value={displayType} onValueChange={(v) => setDisplayType(v as DisplayType)}>
            <div className="flex items-start gap-3 p-3 border border-border rounded-lg">
              <RadioGroupItem value="notification" id="notif" className="mt-0.5" />
              <label htmlFor="notif" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Bell className="h-4 w-4" />
                  Notification Only
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shows in the notification bell
                </p>
              </label>
            </div>
            <div className="flex items-start gap-3 p-3 border border-border rounded-lg">
              <RadioGroupItem value="announcement" id="popup" className="mt-0.5" />
              <label htmlFor="popup" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Megaphone className="h-4 w-4" />
                  Popup Only
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shows as a popup dialog on screen
                </p>
              </label>
            </div>
            <div className="flex items-start gap-3 p-3 border border-border rounded-lg">
              <RadioGroupItem value="both" id="both" className="mt-0.5" />
              <label htmlFor="both" className="cursor-pointer flex-1">
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Bell className="h-4 w-4" />
                  <Megaphone className="h-4 w-4" />
                  Both
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shows in notification bell and as popup
                </p>
              </label>
            </div>
          </RadioGroup>
        </div>

        <Button onClick={handleSend} disabled={sending || !title.trim() || !message.trim()} className="w-full">
          {sending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Megaphone className="mr-2 h-4 w-4" />
              Send Announcement
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
