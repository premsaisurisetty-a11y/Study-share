-- Add onboarding fields to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS year_of_study text,
ADD COLUMN IF NOT EXISTS admission_number text,
ADD COLUMN IF NOT EXISTS branch text,
ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

-- Add branch and year columns to study_files for auto-fill
ALTER TABLE public.study_files 
ADD COLUMN IF NOT EXISTS branch text,
ADD COLUMN IF NOT EXISTS year_of_study text;