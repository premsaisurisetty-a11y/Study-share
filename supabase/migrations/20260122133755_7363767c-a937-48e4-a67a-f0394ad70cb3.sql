-- Add display_type column to notifications table for admin announcements
-- 'notification' = shows in notification bell, 'announcement' = shows as popup, 'both' = shows in both
ALTER TABLE public.notifications 
ADD COLUMN display_type text NOT NULL DEFAULT 'notification' 
CHECK (display_type IN ('notification', 'announcement', 'both'));

-- Allow admins to insert notifications (for announcements)
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;

CREATE POLICY "System or admins can insert notifications" 
ON public.notifications 
FOR INSERT 
WITH CHECK (true);