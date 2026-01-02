-- Fix search_path for get_file_average_rating function
CREATE OR REPLACE FUNCTION public.get_file_average_rating(p_file_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(AVG(rating)::NUMERIC(2,1), 0)
  FROM public.file_ratings
  WHERE file_id = p_file_id;
$$;