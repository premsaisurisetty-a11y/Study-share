import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Bell } from 'lucide-react';

interface PlatformUpdate {
  id: string;
  title: string;
  content: string;
}

export function HeroUpdatesBanner() {
  const [updates, setUpdates] = useState<PlatformUpdate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUpdates();
  }, []);

  const fetchUpdates = async () => {
    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

    const { data, error } = await supabase
      .from('platform_updates')
      .select('id, title, content')
      .gte('updated_at', fiveDaysAgo.toISOString())
      .order('updated_at', { ascending: false })
      .limit(5);

    if (!error && data) {
      setUpdates(data);
    }
    setLoading(false);
  };

  if (loading || updates.length === 0) {
    return null;
  }

  // Create scrolling text by joining all updates with clean formatting
  const scrollingText = updates.map(u => `📢 ${u.title}`).join('   •   ');

  return (
    <div className="w-full max-w-2xl mx-auto mb-8 overflow-hidden rounded-lg bg-primary/10 border border-primary/20">
      <div className="flex items-center">
        <div className="flex-shrink-0 bg-primary/20 px-3 py-2 z-10">
          <Bell className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 overflow-hidden py-2 px-4 relative">
          <div className="marquee-container">
            <div className="marquee-content">
              <span className="text-sm text-foreground/80 whitespace-nowrap">
                {scrollingText}
              </span>
            </div>
            <div className="marquee-content" aria-hidden="true">
              <span className="text-sm text-foreground/80 whitespace-nowrap">
                {scrollingText}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
