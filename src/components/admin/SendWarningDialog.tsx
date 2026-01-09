import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { AlertTriangle, Loader2, Send } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface SendWarningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUsername: string;
}

export function SendWarningDialog({ open, onOpenChange, targetUserId, targetUsername }: SendWarningDialogProps) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    if (!message.trim() || !user) return;

    setIsSending(true);
    try {
      const { error } = await supabase.from('admin_warnings').insert({
        user_id: targetUserId,
        admin_id: user.id,
        message: message.trim()
      });

      if (error) throw error;

      toast({ title: 'Warning sent', description: `Warning sent to ${targetUsername}` });
      setMessage('');
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to send warning', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Send Warning to {targetUsername}
          </DialogTitle>
          <DialogDescription>
            This warning will appear as a popup on the user's screen.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          placeholder="Type your warning message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="glass-input"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="glass-button">
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={!message.trim() || isSending} className="bg-warning text-warning-foreground hover:bg-warning/90">
            {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Send Warning
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
