-- Fix the overly permissive INSERT policy on notifications
DROP POLICY IF EXISTS "System or admins can insert notifications" ON public.notifications;

-- Only admins can insert announcements, system trigger handles regular notifications
CREATE POLICY "Admins can insert notifications" 
ON public.notifications 
FOR INSERT 
WITH CHECK (is_admin_session_valid(auth.uid()));