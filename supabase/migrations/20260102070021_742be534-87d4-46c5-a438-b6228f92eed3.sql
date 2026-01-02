-- Add is_banned column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_banned boolean NOT NULL DEFAULT false;

-- Create admin_sessions table to track admin access (not persistent roles)
CREATE TABLE public.admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + interval '24 hours')
);

-- Enable RLS
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;

-- Only the user can see their own session
CREATE POLICY "Users can view their own admin sessions"
ON public.admin_sessions
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own admin session
CREATE POLICY "Users can create their own admin sessions"
ON public.admin_sessions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own admin session
CREATE POLICY "Users can delete their own admin sessions"
ON public.admin_sessions
FOR DELETE
USING (auth.uid() = user_id);

-- Function to check if user has valid admin session
CREATE OR REPLACE FUNCTION public.is_admin_session_valid(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_sessions
    WHERE user_id = p_user_id
      AND expires_at > now()
  )
$$;

-- Update study_files policy to allow admins to update any file
DROP POLICY IF EXISTS "Users can update their own files" ON public.study_files;
CREATE POLICY "Users can update their own files or admins can update any"
ON public.study_files
FOR UPDATE
USING (auth.uid() = user_id OR public.is_admin_session_valid(auth.uid()));

-- Update study_files delete policy to allow admins
DROP POLICY IF EXISTS "Users can delete their own files" ON public.study_files;
CREATE POLICY "Users can delete their own files or admins can delete any"
ON public.study_files
FOR DELETE
USING (auth.uid() = user_id OR public.is_admin_session_valid(auth.uid()));

-- Allow admins to update any rating
DROP POLICY IF EXISTS "Users can update their own ratings" ON public.file_ratings;
CREATE POLICY "Users can update their own ratings or admins can update any"
ON public.file_ratings
FOR UPDATE
USING (auth.uid() = user_id OR public.is_admin_session_valid(auth.uid()));

-- Allow admins to delete any rating
DROP POLICY IF EXISTS "Users can delete their own ratings" ON public.file_ratings;
CREATE POLICY "Users can delete their own ratings or admins can delete any"
ON public.file_ratings
FOR DELETE
USING (auth.uid() = user_id OR public.is_admin_session_valid(auth.uid()));

-- Allow admins to update profiles (for banning)
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile or admins can update any"
ON public.profiles
FOR UPDATE
USING (auth.uid() = user_id OR public.is_admin_session_valid(auth.uid()));