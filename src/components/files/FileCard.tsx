import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StudyFile } from '@/lib/types';
import { FileText, Download, Star, Calendar, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

interface FileCardProps {
  file: StudyFile;
}

export function FileCard({ file }: FileCardProps) {
  const getFileIcon = () => {
    if (file.file_type.includes('pdf')) return 'PDF';
    if (file.file_type.includes('word') || file.file_type.includes('doc')) return 'DOC';
    if (file.file_type.includes('presentation') || file.file_type.includes('ppt')) return 'PPT';
    return 'FILE';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <Card className="group hover:shadow-lg transition-all duration-300 overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileText className="h-7 w-7 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <Link 
              to={`/file/${file.id}`}
              className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
            >
              {file.file_name}
            </Link>
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {file.description || 'No description provided'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          <Badge variant="secondary" className="text-xs">
            {file.subject}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {file.semester}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {getFileIcon()}
          </Badge>
        </div>

        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <User className="h-3 w-3" />
            <span>{file.profiles?.username || 'Anonymous'}</span>
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            <span>{formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="px-5 py-3 bg-muted/30 flex items-center justify-between">
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 text-warning fill-warning" />
            <span>{file.average_rating?.toFixed(1) || '0.0'}</span>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground">
            <Download className="h-4 w-4" />
            <span>{file.download_count}</span>
          </div>
          <span className="text-muted-foreground">{formatFileSize(file.file_size)}</span>
        </div>
        <Button size="sm" variant="ghost" asChild>
          <Link to={`/file/${file.id}`}>View</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
