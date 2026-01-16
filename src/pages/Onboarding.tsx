import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { BookOpen, Loader2, GraduationCap } from 'lucide-react';
import { validateUsername } from '@/lib/profanity-filter';

const BRANCHES = [
  'KLH - Bachupally',
  'KLH - Aziz Nagar',
  'KLU - Guntur (AP)'
];

// Admission number validation: 25xxx3xxxx, 25xxx4xxxx, 25xxx9xxxx, 25xxx8xxxx
const validateAdmissionNumber = (value: string): boolean => {
  if (!value) return true; // Optional field
  const regex = /^25\d{3}[3489]\d{4}$/;
  return regex.test(value);
};

const YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year'
];

export default function Onboarding() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [name, setName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [branch, setBranch] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingProfile, setCheckingProfile] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
      return;
    }
    
    if (user) {
      checkOnboardingStatus();
    }
  }, [user, loading, navigate]);

  const checkOnboardingStatus = async () => {
    if (!user) return;
    
    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_completed, username')
      .eq('user_id', user.id)
      .single();
    
    if (profile?.onboarding_completed) {
      navigate('/');
    } else {
      setName(profile?.username || '');
    }
    setCheckingProfile(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !admissionNumber || !branch || !yearOfStudy) {
      toast({
        title: 'Missing fields',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    // Validate admission number format
    if (!validateAdmissionNumber(admissionNumber)) {
      toast({
        title: 'Incorrect admission number',
        description: 'Admission number must be in format like 2520030508 (25xxx3xxxx, 25xxx4xxxx, 25xxx8xxxx, or 25xxx9xxxx)',
        variant: 'destructive'
      });
      return;
    }

    // Validate name
    const nameValidation = validateUsername(name);
    if (!nameValidation.valid) {
      toast({
        title: 'Invalid name',
        description: nameValidation.message,
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          username: name,
          admission_number: admissionNumber || null,
          branch,
          year_of_study: yearOfStudy,
          onboarding_completed: true
        })
        .eq('user_id', user!.id);

      if (error) throw error;

      toast({
        title: 'Welcome!',
        description: 'Your profile has been set up successfully.'
      });
      
      navigate('/');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Something went wrong. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || checkingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <BookOpen className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">StudyShare</span>
          </div>
          <div className="flex justify-center mb-2">
            <GraduationCap className="h-12 w-12 text-primary" />
          </div>
          <CardTitle>Complete Your Profile</CardTitle>
          <CardDescription>
            Tell us a bit about yourself to personalize your experience
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
                maxLength={20}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="admissionNumber">Admission Number *</Label>
              <Input
                id="admissionNumber"
                type="text"
                placeholder="e.g., 2520030508"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                disabled={submitting}
                maxLength={10}
              />
              <p className="text-xs text-muted-foreground">
                Format: 25xxx3xxxx, 25xxx4xxxx, 25xxx8xxxx, or 25xxx9xxxx
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="branch">Branch/Campus *</Label>
              <Select value={branch} onValueChange={setBranch} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Select your branch" />
                </SelectTrigger>
                <SelectContent className="bg-background border border-border z-50">
                  {BRANCHES.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="year">Year of Study *</Label>
              <Select value={yearOfStudy} onValueChange={setYearOfStudy} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Select your year" />
                </SelectTrigger>
                <SelectContent className="bg-background border border-border z-50">
                  {YEARS.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
