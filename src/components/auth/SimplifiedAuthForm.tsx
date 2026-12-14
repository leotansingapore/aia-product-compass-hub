import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSimplifiedAuth } from '@/hooks/useSimplifiedAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Eye, EyeOff, Mail, Lock, Loader2 } from 'lucide-react';

type SimplifiedAuthFormProps = {
  /** When true, page provides main title; form only shows fields (split layout). */
  hideTitle?: boolean;
};

export function SimplifiedAuthForm({ hideTitle = false }: SimplifiedAuthFormProps) {
  const { signIn, resetPassword } = useSimplifiedAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState('signin');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [linkSentTo, setLinkSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  // Sign-in is by emailed link only (Leo, 2026-12-09). QA scripts keep the password field: Playwright browsers
  // report navigator.webdriver, and a CDP-attached Chrome opens /auth?password.
  const [allowPassword] = useState(() => typeof window !== 'undefined' && (navigator.webdriver || new URLSearchParams(window.location.search).has('password')));
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    resetEmail: ''
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field !== 'resetEmail') setPasswordError('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    // Password left blank: email a sign-in link instead (Leo, 2026-11-22).
    if (!formData.password) return handleSendLink();
    setIsSigningIn(true);
    try {
      setPasswordError((await signIn(formData.email, formData.password)) || '');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResetting(true);
    try {
      await resetPassword(formData.resetEmail || formData.email);
    } finally {
      setIsResetting(false);
    }
  };

  // A sign-in link instead of a password (Leo, 2026-10-05). Existing accounts
  // only: signups are off for links, so an unknown email answers 422, and the
  // screen says the same thing either way rather than revealing who has an account.
  const handleSendLink = async () => {
    const email = formData.email.trim();
    if (!email) return;
    setIsSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth` },
      });
      if (error && error.status !== 422) {
        toast({
          variant: 'destructive',
          title: 'Could not send the link',
          description: error.status === 429 ? 'Too many tries. Wait a minute and try again.' : error.message,
        });
        return;
      }
      // a new email voids the last code
      setCode('');
      setCodeError('');
      setLinkSentTo(email);
    } finally {
      setIsSendingLink(false);
    }
  };

  // The 6-digit code in the same email (Leo, 2026-12-09): signs in here, then SimplifiedAuth redirects as for a link.
  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkSentTo) return;
    setCodeBusy(true);
    setCodeError('');
    const { error } = await supabase.auth.verifyOtp({ email: linkSentTo, token: code, type: 'email' });
    if (error) {
      setCodeError(
        error.status === 429
          ? 'Too many tries. Wait a few minutes, then try again.'
          : 'That code is wrong or has expired. Check the newest email, or send a new one.',
      );
      setCodeBusy(false);
    }
    // success stays busy: the redirect unmounts the form
  };

  const switchToForgotPassword = () => {
    if (formData.email) {
      setFormData(prev => ({ ...prev, resetEmail: prev.email }));
    }
    setActiveTab('reset');
  };

  if (linkSentTo) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-foreground font-sans">Check your email</h2>
        <div role="status" className="rounded-lg border bg-muted/40 p-4 text-sm text-foreground" data-testid="link-sent">
          If {linkSentTo} has an account, a sign-in link and a 6-digit code are on their way. Tap the link, or type the code here.
        </div>
        <form onSubmit={handleCode} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="signin-code">6-digit code from the email</Label>
            <Input
              id="signin-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              autoFocus
              className="h-12 text-center text-2xl font-semibold tracking-[0.3em]"
              value={code}
              // a paste may carry spaces or words around the digits: keep the digits
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setCodeError('');
              }}
              aria-invalid={!!codeError}
              aria-describedby={codeError ? 'signin-code-error' : undefined}
            />
            {codeError && (
              <p id="signin-code-error" role="alert" className="text-sm text-destructive">
                {codeError}
              </p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={codeBusy || code.length < 6}>
            {codeBusy ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
        <Button type="button" variant="outline" className="w-full" onClick={() => setLinkSentTo(null)}>
          Back to sign in
        </Button>
      </div>
    );
  }

  if (activeTab === 'reset') {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-foreground font-sans">Reset password</h2>

        <form onSubmit={handleResetPassword} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="reset-email"
                type="email"
                placeholder="you@example.com"
                value={formData.resetEmail || formData.email}
                onChange={(e) => handleInputChange('resetEmail', e.target.value)}
                className="pl-10"
                autoComplete="email"
                required
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isResetting}>
            {isResetting ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</>
            ) : 'Send Reset Link'}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Remember your password?{' '}
            <button type="button" onClick={() => setActiveTab('signin')} className="text-primary hover:underline underline-offset-2">
              Back to sign in
            </button>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!hideTitle && (
        <div>
          <h2 className="text-2xl font-bold text-foreground font-sans">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-1">Sign in to your account</p>
        </div>
      )}

      <form onSubmit={handleSignIn} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="signin-email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              id="signin-email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className="pl-10"
              autoComplete="email"
              autoFocus
              required
            />
          </div>
        </div>

        {allowPassword && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="signin-password">Password <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <button
              type="button"
              onClick={switchToForgotPassword}
              className="text-xs text-primary hover:underline underline-offset-2"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className="pl-10 pr-10"
              autoComplete="current-password"
              aria-invalid={!!passwordError}
              aria-describedby={passwordError ? 'signin-password-error' : undefined}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-muted-foreground"
              onClick={() => setShowPassword(!showPassword)}
              tabIndex={-1}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          {passwordError && (
            <p id="signin-password-error" role="alert" className="text-sm text-destructive">
              {passwordError}
            </p>
          )}
        </div>
        )}

        <Button type="submit" className="w-full" disabled={isSigningIn || isSendingLink}>
          {isSigningIn ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in…</>
          ) : isSendingLink ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</>
          ) : formData.password ? 'Sign In' : 'Email me a sign-in link'}
        </Button>
      </form>
    </div>
  );
}
