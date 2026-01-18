import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { BookOpen, Upload, LayoutDashboard, LogOut, Menu, X, Sun, Moon, Linkedin } from 'lucide-react';
import { useState, useEffect } from 'react';
import { NotificationButton } from '@/components/notifications/NotificationButton';

export function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <>
      {/* Top Credit Bar */}
      <div className="bg-primary text-primary-foreground text-center text-sm py-1.5 flex items-center justify-center gap-1 flex-wrap">
        <span>Made by</span>
        <a 
          href="https://www.linkedin.com/in/jithinreddygurrala/" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center hover:opacity-80 transition-opacity underline underline-offset-2"
        >
          Jithin Reddy
          <Linkedin className="h-3.5 w-3.5 ml-1" />
        </a>
        <span>,</span>
        <a 
          href="https://www.linkedin.com/in/jayavarapu-sri-charan-43273137b/" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center hover:opacity-80 transition-opacity underline underline-offset-2"
        >
          Sri Charan
          <Linkedin className="h-3.5 w-3.5 ml-1" />
        </a>
        <span>&</span>
        <a 
          href="https://www.linkedin.com/in/surisetti-prem-sai-872003382/" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center hover:opacity-80 transition-opacity underline underline-offset-2"
        >
          Prem
          <Linkedin className="h-3.5 w-3.5 ml-1" />
        </a>
      </div>
      <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <Link to="/" className="flex items-center gap-2 font-semibold text-xl">
              <BookOpen className="h-6 w-6 text-primary" />
              <span>StudyShare</span>
            </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            <Link 
              to="/browse" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Browse
            </Link>
            {user && (
              <>
                <Link 
                  to="/upload" 
                  className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  <Upload className="h-4 w-4" />
                  Upload
                </Link>
                <Link 
                  to="/dashboard" 
                  className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
              </>
            )}
          </div>

          {/* Desktop Auth Buttons */}
          <div className="hidden md:flex items-center gap-2">
            <NotificationButton />
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setIsDark(!isDark)}
              className="h-9 w-9"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {user ? (
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/auth">Sign In</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/auth?mode=signup">Get Started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-border">
            <div className="flex flex-col gap-4">
              <Link 
                to="/browse" 
                className="text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                Browse
              </Link>
              {user && (
                <>
                  <Link 
                    to="/upload" 
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Upload
                  </Link>
                  <Link 
                    to="/dashboard" 
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Dashboard
                  </Link>
                </>
              )}
              <div className="flex items-center gap-2">
                {user && <NotificationButton />}
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setIsDark(!isDark)}
                  className="h-9 w-9"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
              </div>
              {user ? (
                <Button variant="outline" size="sm" onClick={handleSignOut}>
                  Sign Out
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/auth" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/auth?mode=signup" onClick={() => setMobileMenuOpen(false)}>Get Started</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </nav>
    </>
  );
}
