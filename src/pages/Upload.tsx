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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Upload as UploadIcon, Loader2, FileText, Lock, Globe, Shield, Clock } from 'lucide-react';
import { validateFileName } from '@/lib/profanity-filter';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ADMIN_BYPASS_PASSWORD = '586522';
const ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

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
  
  // Admin bypass state
  const [isAdminUpload, setIsAdminUpload] = useState(false);
  const [adminPasswordDialogOpen, setAdminPasswordDialogOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminVerified, setAdminVerified] = useState(false);
  
  // Approval popup state
  const [approvalPopupOpen, setApprovalPopupOpen] = useState(false);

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
      e.target.value = '';
      return;
    }

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Only PDF, DOC, DOCX, PPT, and PPTX files are allowed',
        variant: 'destructive'
      });
      e.target.value = '';
      return;
    }

    setFile(selectedFile);
    if (!fileName) {
      setFileName(selectedFile.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleAdminCheckboxChange = (checked: boolean) => {
    if (checked) {
      setAdminPasswordDialogOpen(true);
    } else {
      setIsAdminUpload(false);
      setAdminVerified(false);
    }
  };

  const handleAdminPasswordSubmit = () => {
    if (adminPassword === ADMIN_BYPASS_PASSWORD) {
      setAdminVerified(true);
      setIsAdminUpload(true);
      setAdminPasswordDialogOpen(false);
      toast({
        title: 'Admin bypass enabled',
        description: 'Your upload will be published immediately'
      });
    } else {
      toast({
        title: 'Invalid password',
        description: 'The admin password is incorrect',
        variant: 'destructive'
      });
    }
    setAdminPassword('');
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

    try {
      const fileExt = file.name.split('.').pop();
      const fileId = crypto.randomUUID();
      const filePath = `${user.id}/${fileId}.${fileExt}`;

      // Upload file to storage
      const { error: uploadError } = await supabase.storage
        .from('study-files')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Determine approval status based on admin bypass
      const approvalStatus = adminVerified ? 'approved' : 'pending';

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
          approval_status: approvalStatus
        });

      if (dbError) throw dbError;

      if (adminVerified) {
        toast({
          title: 'Upload successful!',
          description: 'Your file has been uploaded and is now available.'
        });
        navigate('/dashboard');
      } else {
        // Show approval pending popup
        setApprovalPopupOpen(true);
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

              {/* Admin Bypass Option */}
              <div className="border border-border rounded-lg p-4 space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="adminBypass" 
                    checked={isAdminUpload && adminVerified}
                    onCheckedChange={handleAdminCheckboxChange}
                  />
                  <label
                    htmlFor="adminBypass"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-primary" />
                    Are you admin? (Skip approval)
                  </label>
                </div>
                {adminVerified && (
                  <p className="text-xs text-green-600 flex items-center gap-1">
                    <Shield className="h-3 w-3" />
                    Admin verified - upload will be published immediately
                  </p>
                )}
                {!adminVerified && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Regular uploads require admin approval before being published
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Uploading...
                  </>
                ) : adminVerified ? (
                  <>
                    <UploadIcon className="mr-2 h-5 w-5" />
                    Upload File (No Approval Needed)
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

      {/* Admin Password Dialog */}
      <Dialog open={adminPasswordDialogOpen} onOpenChange={setAdminPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Admin Verification
            </DialogTitle>
            <DialogDescription>
              Enter the admin password to bypass the approval process
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="password"
              placeholder="Enter admin password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdminPasswordSubmit()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setAdminPasswordDialogOpen(false);
              setAdminPassword('');
            }}>
              Cancel
            </Button>
            <Button onClick={handleAdminPasswordSubmit}>
              Verify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approval Pending Popup */}
      <Dialog open={approvalPopupOpen} onOpenChange={setApprovalPopupOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Approval In Review
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground">
              Your file has been submitted for review. If it is appropriate, it will be available on StudyShare within 24 hours.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => {
              setApprovalPopupOpen(false);
              navigate('/dashboard');
            }}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
