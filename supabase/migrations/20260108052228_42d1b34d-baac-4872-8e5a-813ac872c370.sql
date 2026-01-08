-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'new_file',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  file_id UUID REFERENCES public.study_files(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can only view their own notifications
CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT
USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own notifications
CREATE POLICY "Users can delete their own notifications"
ON public.notifications FOR DELETE
USING (auth.uid() = user_id);

-- System can insert notifications (using service role or trigger)
CREATE POLICY "System can insert notifications"
ON public.notifications FOR INSERT
WITH CHECK (true);

-- Create function to notify all users when a new public file is uploaded
CREATE OR REPLACE FUNCTION public.notify_new_file()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uploader_username TEXT;
BEGIN
  -- Only notify for public files
  IF NEW.is_public = true THEN
    -- Get uploader's username
    SELECT username INTO uploader_username 
    FROM public.profiles 
    WHERE user_id = NEW.user_id;

    -- Insert notification for all users except the uploader
    INSERT INTO public.notifications (user_id, type, title, message, file_id)
    SELECT 
      p.user_id,
      'new_file',
      'New file uploaded',
      uploader_username || ' uploaded "' || NEW.file_name || '" in ' || NEW.subject,
      NEW.id
    FROM public.profiles p
    WHERE p.user_id != NEW.user_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for new file uploads
CREATE TRIGGER on_new_file_uploaded
AFTER INSERT ON public.study_files
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_file();

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;