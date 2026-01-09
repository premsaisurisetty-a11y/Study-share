import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Warning {
  id: string;
  message: string;
  created_at: string;
}

export function WarningPopup() {
  const { user } = useAuth();
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [currentWarning, setCurrentWarning] = useState<Warning | null>(null);

  useEffect(() => {
    if (!user) return;

    // Fetch unseen warnings
    const fetchWarnings = async () => {
      const { data } = await supabase
        .from('admin_warnings')
        .select('id, message, created_at')
        .eq('user_id', user.id)
        .eq('is_seen', false)
        .order('created_at', { ascending: false });

      if (data && data.length > 0) {
        setWarnings(data);
        setCurrentWarning(data[0]);
      }
    };

    fetchWarnings();

    // Subscribe to realtime warnings
    const channel = supabase
      .channel('admin-warnings')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_warnings',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const newWarning = payload.new as Warning;
          setWarnings(prev => [newWarning, ...prev]);
          setCurrentWarning(newWarning);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const dismissWarning = async () => {
    if (!currentWarning) return;

    await supabase
      .from('admin_warnings')
      .update({ is_seen: true })
      .eq('id', currentWarning.id);

    const remainingWarnings = warnings.filter(w => w.id !== currentWarning.id);
    setWarnings(remainingWarnings);
    setCurrentWarning(remainingWarnings[0] || null);
  };

  if (!currentWarning) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-lg glass-card border-warning/50 p-0 overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="bg-warning/20 border-b border-warning/30 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Admin Warning</h3>
              <p className="text-xs text-muted-foreground">Please read carefully</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={dismissWarning}
            className="h-8 w-8 rounded-full hover:bg-warning/20"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-foreground leading-relaxed whitespace-pre-wrap">
            {currentWarning.message}
          </p>
        </div>

        {/* Footer */}
        <div className="border-t border-border/50 p-4 flex justify-end gap-2">
          <Button onClick={dismissWarning} className="glass-button">
            I Understand
          </Button>
        </div>

        {warnings.length > 1 && (
          <div className="absolute top-2 right-12 text-xs text-muted-foreground">
            {warnings.length} warnings
          </div>
        )}
      </div>
    </div>
  );
}
