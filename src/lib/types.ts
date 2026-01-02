export interface Profile {
  id: string;
  user_id: string;
  username: string;
  college: string | null;
  course: string | null;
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
  created_at: string;
  updated_at: string;
  profiles?: Profile;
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

export type SortOption = 'recent' | 'downloads';

export interface FilterOptions {
  subject?: string;
  semester?: string;
  search?: string;
}
