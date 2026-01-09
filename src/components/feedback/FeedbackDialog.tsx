import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { MessageSquare, Loader2, Bug, Lightbulb, ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileId: string;
  fileName: string;
}

const feedbackTypes = [
  { id: 'suggestion', label: 'Suggestion', icon: Lightbulb, color: 'text-primary' },
  { id: 'bug', label: 'Bug Report', icon: Bug, color: 'text-destructive' },
  { id: 'improvement', label: 'Improvement', icon: ThumbsUp, color: 'text-accent' },
];

export function FeedbackDialog({ open, onOpenChange, fileId, fileName }: FeedbackDialogProps) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [feedbackType, setFeedbackType] = useState('suggestion');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!message.trim() || !user) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('file_feedback').insert({
        user_id: user.id,
        file_id: fileId,
        feedback_type: feedbackType,
        message: message.trim()
      });

      if (error) throw error;

      toast({ title: 'Thank you!', description: 'Your feedback helps us improve.' });
      setMessage('');
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to submit feedback', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            Share Your Feedback
          </DialogTitle>
          <DialogDescription>
            How was your experience with "{fileName}"? Any suggestions or issues?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            {feedbackTypes.map((type) => (
              <Button
                key={type.id}
                variant={feedbackType === type.id ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFeedbackType(type.id)}
                className={cn(
                  'flex-1 glass-button',
                  feedbackType === type.id && 'bg-primary text-primary-foreground'
                )}
              >
                <type.icon className={cn('h-4 w-4 mr-1', feedbackType !== type.id && type.color)} />
                {type.label}
              </Button>
            ))}
          </div>

          <Textarea
            placeholder="Share your thoughts, suggestions, or report any issues..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            className="glass-input"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="glass-button">
            Skip
          </Button>
          <Button onClick={handleSubmit} disabled={!message.trim() || isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageSquare className="mr-2 h-4 w-4" />}
            Submit Feedback
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
