-- Add approval_status column to study_files
ALTER TABLE public.study_files 
ADD COLUMN approval_status text NOT NULL DEFAULT 'pending';

-- Update existing files to be approved (so current files remain visible)
UPDATE public.study_files SET approval_status = 'approved';

-- Drop existing SELECT policy
DROP POLICY IF EXISTS "Public files are viewable by everyone" ON public.study_files;

-- Create new SELECT policy that only shows approved public files (or user's own files, or admins see all)
CREATE POLICY "Public approved files are viewable by everyone" 
ON public.study_files 
FOR SELECT 
USING (
  (is_public = true AND approval_status = 'approved') 
  OR (auth.uid() = user_id) 
  OR is_admin_session_valid(auth.uid())
);