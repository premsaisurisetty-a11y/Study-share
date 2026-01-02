-- Create profiles table for user information
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  college TEXT,
  course TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Create study_files table for uploaded files
CREATE TABLE public.study_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  file_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  semester TEXT NOT NULL,
  description TEXT,
  is_public BOOLEAN DEFAULT true NOT NULL,
  share_link TEXT UNIQUE,
  download_count INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Create file_ratings table
CREATE TABLE public.file_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.study_files(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(file_id, user_id)
);

-- Create file_reports table for moderation
CREATE TABLE public.file_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.study_files(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_reports ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT
USING (true);

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = user_id);

-- Study files policies
CREATE POLICY "Public files are viewable by everyone"
ON public.study_files FOR SELECT
USING (is_public = true OR auth.uid() = user_id);

CREATE POLICY "Users can insert their own files"
ON public.study_files FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own files"
ON public.study_files FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own files"
ON public.study_files FOR DELETE
USING (auth.uid() = user_id);

-- File ratings policies
CREATE POLICY "Ratings are viewable by everyone"
ON public.file_ratings FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can rate files"
ON public.file_ratings FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ratings"
ON public.file_ratings FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own ratings"
ON public.file_ratings FOR DELETE
USING (auth.uid() = user_id);

-- File reports policies
CREATE POLICY "Users can view their own reports"
ON public.file_reports FOR SELECT
USING (auth.uid() = reporter_id);

CREATE POLICY "Authenticated users can report files"
ON public.file_reports FOR INSERT
WITH CHECK (auth.uid() = reporter_id);

-- Create storage bucket for study files
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('study-files', 'study-files', true, 5242880);

-- Storage policies
CREATE POLICY "Anyone can view public study files"
ON storage.objects FOR SELECT
USING (bucket_id = 'study-files');

CREATE POLICY "Authenticated users can upload study files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'study-files' AND auth.role() = 'authenticated');

CREATE POLICY "Users can update their own study files"
ON storage.objects FOR UPDATE
USING (bucket_id = 'study-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own study files"
ON storage.objects FOR DELETE
USING (bucket_id = 'study-files' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_study_files_updated_at
BEFORE UPDATE ON public.study_files
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, username)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'username', split_part(NEW.email, '@', 1)));
  RETURN NEW;
END;
$$;

-- Trigger for auto-creating profile on signup
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to increment download count
CREATE OR REPLACE FUNCTION public.increment_download_count(file_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.study_files
  SET download_count = download_count + 1
  WHERE id = file_id;
END;
$$;

-- Create function to get average rating
CREATE OR REPLACE FUNCTION public.get_file_average_rating(p_file_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(AVG(rating)::NUMERIC(2,1), 0)
  FROM public.file_ratings
  WHERE file_id = p_file_id;
$$;