import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Upload as UploadIcon, Loader2, FileText, Lock, Globe, Shield } from 'lucide-react';
import { validateFileName } from '@/lib/profanity-filter';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

const ADMIN_UPLOAD_PASSWORD = '586522';

interface UserProfile {
  branch: string | null;
  year_of_study: string | null;
  onboarding_completed: boolean;
}

export default function Upload() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [semester, setSemester] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [uploading, setUploading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    
    // Fetch user profile for auto-fill
    const fetchProfile = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('branch, year_of_study, onboarding_completed')
        .eq('user_id', user.id)
        .single();
      
      if (data) {
        setUserProfile(data);
        // Redirect to onboarding if not completed
        if (!data.onboarding_completed) {
          navigate('/onboarding');
        }
      }
    };
    
    fetchProfile();
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 10MB',
        variant: 'destructive'
      });
      return;
    }

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Only PDF, DOC, DOCX, PPT, and PPTX files are allowed',
        variant: 'destructive'
      });
      return;
    }

    setFile(selectedFile);
    if (!fileName) {
      setFileName(selectedFile.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file || !fileName || !subject || !topic || !semester) {
      toast({
        title: 'Missing fields',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    // Validate file name for inappropriate content
    const fileNameValidation = validateFileName(fileName);
    if (!fileNameValidation.valid) {
      toast({
        title: 'Invalid file name',
        description: fileNameValidation.message,
        variant: 'destructive'
      });
      return;
    }

    // Validate subject for inappropriate content
    const subjectValidation = validateFileName(subject);
    if (!subjectValidation.valid) {
      toast({
        title: 'Invalid subject',
        description: 'Subject contains inappropriate content',
        variant: 'destructive'
      });
      return;
    }

    // Validate topic for inappropriate content
    const topicValidation = validateFileName(topic);
    if (!topicValidation.valid) {
      toast({
        title: 'Invalid topic',
        description: 'Topic contains inappropriate content',
        variant: 'destructive'
      });
      return;
    }

    setUploading(true);

    // Check if admin password is correct for instant approval
    const shouldAutoApprove = isAdmin && adminPassword === ADMIN_UPLOAD_PASSWORD;

    try {
      const fileExt = file.name.split('.').pop();
      const fileId = crypto.randomUUID();
      const filePath = `${user.id}/${fileId}.${fileExt}`;

      // Upload file to storage
      const { error: uploadError } = await supabase.storage
        .from('study-files')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Create file record in database with auto-filled branch and year
      const shareLink = visibility === 'private' ? crypto.randomUUID() : null;
      
      const { error: dbError } = await supabase
        .from('study_files')
        .insert({
          user_id: user.id,
          file_name: fileName,
          original_file_name: file.name,
          file_path: filePath,
          file_size: file.size,
          file_type: file.type,
          subject,
          topic,
          semester,
          description: description || null,
          is_public: visibility === 'public',
          share_link: shareLink,
          branch: userProfile?.branch || null,
          year_of_study: userProfile?.year_of_study || null,
          approval_status: shouldAutoApprove ? 'approved' : 'pending'
        });

      if (dbError) throw dbError;

      if (shouldAutoApprove) {
        toast({
          title: 'Upload successful!',
          description: 'Your file has been uploaded and is now available.'
        });
        navigate('/dashboard');
      } else {
        setShowApprovalDialog(true);
      }
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message || 'Something went wrong. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UploadIcon className="h-6 w-6 text-primary" />
              Upload Study Material
            </CardTitle>
            <CardDescription>
              Share your notes with the community. Maximum file size is 10MB.
              {userProfile?.branch && (
                <span className="block mt-1 text-primary">
                  Auto-tagged: {userProfile.branch} • {userProfile.year_of_study}
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* File Upload */}
              <div className="space-y-2">
                <Label htmlFor="file">File *</Label>
                <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
                  <input
                    id="file"
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <label htmlFor="file" className="cursor-pointer">
                    {file ? (
                      <div className="flex items-center justify-center gap-3">
                        <FileText className="h-10 w-10 text-primary" />
                        <div className="text-left">
                          <p className="font-medium">{file.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <UploadIcon className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                        <p className="text-muted-foreground">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          PDF, DOC, DOCX, PPT, PPTX (max 10MB)
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              {/* File Name */}
              <div className="space-y-2">
                <Label htmlFor="fileName">File Name *</Label>
                <Input
                  id="fileName"
                  placeholder="e.g. Calculus Chapter 1 Notes"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  maxLength={100}
                />
              </div>

              {/* Subject and Topic */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject *</Label>
                  <Input
                    id="subject"
                    placeholder="e.g. Mathematics"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={50}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="topic">Topic *</Label>
                  <Input
                    id="topic"
                    placeholder="e.g. Differential Calculus"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    maxLength={100}
                  />
                </div>
              </div>

              {/* Semester */}
              <div className="space-y-2">
                <Label htmlFor="semester">Semester/Class *</Label>
                <Input
                  id="semester"
                  placeholder="e.g. Semester 1 or Class 12"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  maxLength={50}
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Brief description of the content..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={500}
                  rows={3}
                />
              </div>

              {/* Visibility */}
              <div className="space-y-3">
                <Label>Visibility *</Label>
                <RadioGroup value={visibility} onValueChange={(v) => setVisibility(v as 'public' | 'private')}>
                  <div className="flex items-start gap-3 p-4 border border-border rounded-lg">
                    <RadioGroupItem value="public" id="public" className="mt-1" />
                    <label htmlFor="public" className="cursor-pointer flex-1">
                      <div className="flex items-center gap-2 font-medium">
                        <Globe className="h-4 w-4 text-primary" />
                        Public
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Anyone can search and download this file
                      </p>
                    </label>
                  </div>
                  <div className="flex items-start gap-3 p-4 border border-border rounded-lg">
                    <RadioGroupItem value="private" id="private" className="mt-1" />
                    <label htmlFor="private" className="cursor-pointer flex-1">
                      <div className="flex items-center gap-2 font-medium">
                        <Lock className="h-4 w-4 text-muted-foreground" />
                        Private
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Only accessible via a shareable link
                      </p>
                    </label>
                  </div>
                </RadioGroup>
              </div>

              {/* Admin Upload Option */}
              <div className="space-y-3 p-4 border border-border rounded-lg bg-muted/30">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="isAdmin"
                    checked={isAdmin}
                    onCheckedChange={(checked) => {
                      setIsAdmin(checked as boolean);
                      if (!checked) setAdminPassword('');
                    }}
                  />
                  <label
                    htmlFor="isAdmin"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-primary" />
                    Are you admin?
                  </label>
                </div>
                
                {isAdmin && (
                  <div className="space-y-2 ml-6">
                    <Label htmlFor="adminPassword">Admin Password</Label>
                    <Input
                      id="adminPassword"
                      type="password"
                      placeholder="Enter admin password to skip approval"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter password to upload without approval review
                    </p>
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Uploading...
                  </>
                ) : isAdmin && adminPassword ? (
                  <>
                    <UploadIcon className="mr-2 h-5 w-5" />
                    Upload File
                  </>
                ) : (
                  <>
                    <UploadIcon className="mr-2 h-5 w-5" />
                    Apply for Approval
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Approval Pending Dialog */}
      <AlertDialog open={showApprovalDialog} onOpenChange={setShowApprovalDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approval in Review</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>Your file has been submitted for review.</p>
              <p>If it is appropriate, it will be on StudyShare within 24 hours.</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => navigate('/dashboard')}>
              Got it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
