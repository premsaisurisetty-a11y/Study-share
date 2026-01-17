-- Create updates table for announcements
CREATE TABLE public.platform_updates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL
);

-- Enable RLS
ALTER TABLE public.platform_updates ENABLE ROW LEVEL SECURITY;

-- Anyone can view updates (visible for 5 days from last update)
CREATE POLICY "Anyone can view recent updates"
ON public.platform_updates FOR SELECT
USING (updated_at > now() - interval '5 days');

-- Only admins can insert updates
CREATE POLICY "Admins can create updates"
ON public.platform_updates FOR INSERT
WITH CHECK (is_admin_session_valid(auth.uid()));

-- Only admins can update
CREATE POLICY "Admins can update updates"
ON public.platform_updates FOR UPDATE
USING (is_admin_session_valid(auth.uid()));

-- Only admins can delete
CREATE POLICY "Admins can delete updates"
ON public.platform_updates FOR DELETE
USING (is_admin_session_valid(auth.uid()));

-- Add trigger for updated_at
CREATE TRIGGER update_platform_updates_updated_at
BEFORE UPDATE ON public.platform_updates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();