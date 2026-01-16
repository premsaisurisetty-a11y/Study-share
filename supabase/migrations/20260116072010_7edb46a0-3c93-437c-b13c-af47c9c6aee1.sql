-- Create file_comments table for users to leave comments on files
CREATE TABLE public.file_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  file_id UUID NOT NULL REFERENCES public.study_files(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.file_comments ENABLE ROW LEVEL SECURITY;

-- Everyone can view comments on public files
CREATE POLICY "Anyone can view comments on public files"
ON public.file_comments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.study_files 
    WHERE study_files.id = file_comments.file_id 
    AND (study_files.is_public = true OR study_files.user_id = auth.uid())
  )
);

-- Authenticated users can add comments
CREATE POLICY "Authenticated users can add comments"
ON public.file_comments
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own comments
CREATE POLICY "Users can delete their own comments"
ON public.file_comments
FOR DELETE
USING (auth.uid() = user_id);

-- Admins can delete any comment
CREATE POLICY "Admins can delete any comment"
ON public.file_comments
FOR DELETE
USING (is_admin_session_valid(auth.uid()));