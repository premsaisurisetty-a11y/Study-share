import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StudyFile } from '@/lib/types';
import { FileText, Download, Star, Calendar, User, FileType } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { BookmarkButton } from './BookmarkButton';

interface FileCardProps {
  file: StudyFile;
  showBookmark?: boolean;
}

export function FileCard({ file, showBookmark = true }: FileCardProps) {
  const getFileIcon = () => {
    if (file.file_type.includes('pdf')) return 'PDF';
    if (file.file_type.includes('word') || file.file_type.includes('doc')) return 'DOC';
    if (file.file_type.includes('presentation') || file.file_type.includes('ppt')) return 'PPT';
    if (file.file_type.includes('sheet') || file.file_type.includes('xls')) return 'XLS';
    return 'FILE';
  };

  const getFileColor = () => {
    if (file.file_type.includes('pdf')) return 'bg-red-500/10 text-red-600 dark:text-red-400';
    if (file.file_type.includes('word') || file.file_type.includes('doc')) return 'bg-blue-500/10 text-blue-600 dark:text-blue-400';
    if (file.file_type.includes('presentation') || file.file_type.includes('ppt')) return 'bg-orange-500/10 text-orange-600 dark:text-orange-400';
    if (file.file_type.includes('sheet') || file.file_type.includes('xls')) return 'bg-green-500/10 text-green-600 dark:text-green-400';
    return 'bg-primary/10 text-primary';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 border-border/50 hover:border-primary/30">
      {/* Gradient overlay on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
      
      <CardContent className="p-5 relative">
        <div className="flex items-start gap-4">
          <div className={`flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center font-bold text-sm transition-transform duration-300 group-hover:scale-110 ${getFileColor()}`}>
            {getFileIcon()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <Link 
                to={`/file/${file.id}`}
                className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-1 flex-1"
              >
                {file.file_name}
              </Link>
              {showBookmark && <BookmarkButton fileId={file.id} variant="icon" />}
            </div>
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
              {file.description || 'No description provided'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-4">
          <Badge variant="secondary" className="text-xs font-medium">
            {file.subject}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {file.semester}
          </Badge>
          {file.branch && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {file.branch.replace('KLH - ', '').replace('KLU - ', '')}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5" />
            <span className="font-medium">{file.profiles?.username || 'Anonymous'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            <span>{formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="px-5 py-3.5 bg-muted/30 flex items-center justify-between border-t border-border/50">
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1.5 font-medium">
            <Star className="h-4 w-4 text-warning fill-warning" />
            <span>{file.average_rating?.toFixed(1) || '0.0'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Download className="h-4 w-4" />
            <span>{file.download_count}</span>
          </div>
          <span className="text-muted-foreground hidden sm:inline">{formatFileSize(file.file_size)}</span>
        </div>
        <Button 
          size="sm" 
          variant="ghost" 
          className="group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
          asChild
        >
          <Link to={`/file/${file.id}`}>View</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}