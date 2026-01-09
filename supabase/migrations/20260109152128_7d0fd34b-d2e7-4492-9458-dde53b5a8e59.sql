-- Create admin_warnings table for sending warnings to users
CREATE TABLE public.admin_warnings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  admin_id UUID NOT NULL,
  message TEXT NOT NULL,
  is_seen BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.admin_warnings ENABLE ROW LEVEL SECURITY;

-- Users can view their own warnings
CREATE POLICY "Users can view their own warnings"
ON public.admin_warnings
FOR SELECT
USING (auth.uid() = user_id);

-- Users can update their own warnings (to mark as seen)
CREATE POLICY "Users can update their own warnings"
ON public.admin_warnings
FOR UPDATE
USING (auth.uid() = user_id);

-- Admins can insert warnings
CREATE POLICY "Admins can insert warnings"
ON public.admin_warnings
FOR INSERT
WITH CHECK (is_admin_session_valid(auth.uid()));

-- Enable realtime for warnings
ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_warnings;

-- Create feedback table
CREATE TABLE public.file_feedback (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  file_id UUID NOT NULL REFERENCES public.study_files(id) ON DELETE CASCADE,
  feedback_type TEXT NOT NULL DEFAULT 'suggestion',
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.file_feedback ENABLE ROW LEVEL SECURITY;

-- Users can submit their own feedback
CREATE POLICY "Users can submit feedback"
ON public.file_feedback
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Admins can view all feedback
CREATE POLICY "Admins can view feedback"
ON public.file_feedback
FOR SELECT
USING (is_admin_session_valid(auth.uid()));