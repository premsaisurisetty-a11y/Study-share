import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface BookmarkButtonProps {
  fileId: string;
  variant?: 'default' | 'icon';
  className?: string;
}

export function BookmarkButton({ fileId, variant = 'default', className }: BookmarkButtonProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: isBookmarked = false } = useQuery({
    queryKey: ['bookmark', fileId, user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from('bookmarks')
        .select('id')
        .eq('file_id', fileId)
        .eq('user_id', user.id)
        .maybeSingle();
      return !!data;
    },
    enabled: !!user,
  });

  const toggleBookmark = useMutation({
    mutationFn: async () => {
      if (!user) {
        navigate('/auth');
        throw new Error('Not authenticated');
      }

      if (isBookmarked) {
        const { error } = await supabase
          .from('bookmarks')
          .delete()
          .eq('file_id', fileId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('bookmarks')
          .insert({ file_id: fileId, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookmark', fileId] });
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      toast({
        title: isBookmarked ? 'Removed from library' : 'Added to library',
        description: isBookmarked
          ? 'File removed from your saved items'
          : 'File saved to your library for quick access',
      });
    },
    onError: (error) => {
      if (error.message !== 'Not authenticated') {
        toast({
          title: 'Error',
          description: 'Failed to update bookmark',
          variant: 'destructive',
        });
      }
    },
  });

  if (variant === 'icon') {
    return (
      <Button
        variant="ghost"
        size="icon"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleBookmark.mutate();
        }}
        disabled={toggleBookmark.isPending}
        className={cn('h-8 w-8', className)}
      >
        {isBookmarked ? (
          <BookmarkCheck className="h-4 w-4 text-primary fill-primary" />
        ) : (
          <Bookmark className="h-4 w-4" />
        )}
      </Button>
    );
  }

  return (
    <Button
      variant={isBookmarked ? 'secondary' : 'outline'}
      size="sm"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleBookmark.mutate();
      }}
      disabled={toggleBookmark.isPending}
      className={cn('gap-2', className)}
    >
      {isBookmarked ? (
        <>
          <BookmarkCheck className="h-4 w-4" />
          Saved
        </>
      ) : (
        <>
          <Bookmark className="h-4 w-4" />
          Save
        </>
      )}
    </Button>
  );
}