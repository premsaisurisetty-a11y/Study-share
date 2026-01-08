-- Create bookmarks table for save for later functionality
CREATE TABLE public.bookmarks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  file_id UUID NOT NULL REFERENCES public.study_files(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, file_id)
);

-- Enable RLS
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

-- Users can view their own bookmarks
CREATE POLICY "Users can view their own bookmarks"
ON public.bookmarks FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own bookmarks
CREATE POLICY "Users can create their own bookmarks"
ON public.bookmarks FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own bookmarks
CREATE POLICY "Users can delete their own bookmarks"
ON public.bookmarks FOR DELETE
USING (auth.uid() = user_id);

-- Add admin RLS policy for file_reports so admins can view all reports
CREATE POLICY "Admins can view all reports"
ON public.file_reports FOR SELECT
USING (is_admin_session_valid(auth.uid()));

-- Admins can update report status
CREATE POLICY "Admins can update reports"
ON public.file_reports FOR UPDATE
USING (is_admin_session_valid(auth.uid()));

-- Enable realtime for bookmarks
ALTER PUBLICATION supabase_realtime ADD TABLE public.bookmarks;