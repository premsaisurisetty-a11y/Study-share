export interface Profile {
  id: string;
  user_id: string;
  username: string;
  college: string | null;
  course: string | null;
  year_of_study: string | null;
  admission_number: string | null;
  branch: string | null;
  onboarding_completed: boolean;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudyFile {
  id: string;
  user_id: string;
  file_name: string;
  original_file_name: string;
  file_path: string;
  file_size: number;
  file_type: string;
  subject: string;
  topic: string;
  semester: string;
  description: string | null;
  is_public: boolean;
  share_link: string | null;
  download_count: number;
  branch: string | null;
  year_of_study: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, 'username'>;
  average_rating?: number;
}

export interface FileRating {
  id: string;
  file_id: string;
  user_id: string;
  rating: number;
  created_at: string;
}

export interface FileReport {
  id: string;
  file_id: string;
  reporter_id: string;
  reason: string;
  status: string;
  created_at: string;
}

export type SortOption = 'recent' | 'downloads' | 'rating';

export interface FilterOptions {
  subject?: string;
  semester?: string;
  search?: string;
  branch?: string;
  year_of_study?: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  file_id: string;
  created_at: string;
}

export interface FileReportWithDetails extends FileReport {
  file_name?: string;
  reporter_username?: string;
  uploader_id?: string;
  uploader_username?: string;
}
