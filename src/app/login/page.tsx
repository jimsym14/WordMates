'use client';

import { useCallback, useEffect, useState, type SVGProps } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, RefreshCcw } from 'lucide-react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  type User,
} from 'firebase/auth';


import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import {
  fetchProfile,
  isUsernameValid,
  sanitizeUsername,
  upsertProfile,
} from '@/lib/profiles';
import { generateGuestHandle } from '@/lib/username-generator';
import { DEFAULT_PREFERENCES, type AuthProviderType } from '@/types/user';
import { cn } from '@/lib/utils';
import { storeGuestSessionProfile } from '@/lib/guest-session';

type TabKey = 'signin' | 'signup' | 'guest';

const COPY = {
  tabs: {
    signin: 'Log in',
    signup: 'Register',
    guest: 'Guest',
  },
  labels: {
    identifier: 'Username or email',
    password: 'Password',
    username: 'Username (optional)',
    email: 'Email address (optional)',
    confirmPassword: 'Confirm password',
    guestHandle: 'Guest handle',
  },
  helper: {
    username: '',
    guest: '',
  },
  buttons: {
    signIn: 'Log in',
    signUp: 'Create account',
    guest: 'Play as guest',
    random: 'Shuffle handle',
    google: 'Continue with Google',
  },
  toasts: {
    guestReady: { title: 'Playing as guest', description: '' },
    guestFailed: { title: 'Couldn’t start a guest session', description: 'Try again.' },
    signIn: { title: 'Signed in', description: '' },
    signUp: { title: 'Account created', description: '' },
    welcomeBack: (username: string) => ({ title: `Signed in as ${username}`, description: '' }),
    usernameSaved: (username: string) => ({ title: `Username set: ${username}`, description: '' }),
  },
  errors: {
    usernameTaken: 'That handle is already taken.',
    usernameInvalid: 'Use letters, numbers, dots, dashes, or underscores.',
    userNotFound: 'No account found with that username.',
    guestTaken: 'That name is taken.',
    credentialsRequired: 'Provide a username or an email to continue.',
    usernameSaveFailed: "We couldn't save that username. Try again.",
    lookupUnavailable: 'Username lookup is temporarily unavailable. Try email instead.',
  },
  dialog: {
    title: 'Choose a username',
    description: 'Shown on leaderboards and in lobbies. You can’t change it later.',
    cancel: 'Cancel',
    confirm: 'Save',
    shuffle: 'Random',
  },
} as const;

const usernameSchema = z.object({
  username: z
    .string()
    .min(3, 'Pick something at least 3 characters long')
    .max(20, 'Keep it under 20 characters')
    .refine((value) => isUsernameValid(value), {
      message: 'Use letters, numbers, dots, dashes, or underscores',
    }),
});

const optionalUsernameSchema = z
  .string()
  .optional()
  .transform((value) => value?.trim() ?? '')
  .refine((value) => value.length === 0 || value.length >= 3, {
    message: 'Pick something at least 3 characters long',
  })
  .refine((value) => value.length === 0 || value.length <= 20, {
    message: 'Keep it under 20 characters',
  })
  .refine((value) => value.length === 0 || isUsernameValid(value), {
    message: 'Use letters, numbers, dots, dashes, or underscores',
  });

const optionalEmailSchema = z
  .string()
  .optional()
  .transform((value) => (value ? value.trim().toLowerCase() : ''))
  .refine((value) => value.length === 0 || /\S+@\S+\.\S+/.test(value), {
    message: 'Enter a valid email',
  });

const signInSchema = z.object({
  identifier: z.string().min(3, 'Enter your username or email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = z
  .object({
    username: optionalUsernameSchema,
    email: optionalEmailSchema,
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((data, ctx) => {
    if (data.username.length === 0 && data.email.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: COPY.errors.credentialsRequired,
        path: ['username'],
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: COPY.errors.credentialsRequired,
        path: ['email'],
      });
    }
  });

type UsernameValues = z.infer<typeof usernameSchema>;
type SignInValues = z.infer<typeof signInSchema>;
type SignUpValues = z.infer<typeof signUpSchema>;

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { auth, db, user, profile, signOut, sessionConflict, retrySessionClaim, isAuthReady, isProfileLoading } = useFirebase();
  const { playSound } = useSound();
  const { toast } = useToast();
  const [guestName, setGuestName] = useState(generateGuestHandle);
  const [guestLoading, setGuestLoading] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [usernameDialogOpen, setUsernameDialogOpen] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<AuthProviderType>('google');
  const [pendingMeta, setPendingMeta] = useState<{ email?: string | null; photoURL?: string | null }>({});
  const [activeTab, setActiveTab] = useState<TabKey>('signin');
  const [hasDismissedDialog, setHasDismissedDialog] = useState(false);

  const copy = COPY;
  const tabOrder: TabKey[] = ['signin', 'signup', 'guest'];

  const usernameForm = useForm<UsernameValues>({
    resolver: zodResolver(usernameSchema),
    defaultValues: { username: '' },
  });

  const signInForm = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const signUpForm = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { username: '', email: '', password: '', confirmPassword: '' },
  });

  const resetUsernameDialog = useCallback(() => {
    setUsernameDialogOpen(false);
    setHasDismissedDialog(true);
    setPendingMeta({});
    usernameForm.reset({ username: '' });

    // If the user cancelled picking a handle but they don't have one,
    // they can't play, so we sign them out to prevent a broken state.
    if (!profile?.username) {
      signOut().catch(console.error);
    }
  }, [profile?.username, signOut, usernameForm]);

  useEffect(() => {
    if (usernameDialogOpen) {
      usernameForm.setValue('username', generateGuestHandle());
    }
  }, [usernameDialogOpen, usernameForm]);

  useEffect(() => {
    if (!user || !profile?.username || usernameDialogOpen) return;
    // Redirect home immediately if we have a valid user + profile
    router.replace('/');
  }, [profile?.username, router, user, usernameDialogOpen]);

  useEffect(() => {
    if (user) return;
    setActiveTab('signin');
    setAuthFeedback(null);
    setHasDismissedDialog(false);
    signInForm.reset({ identifier: '', password: '' });
    signUpForm.reset({ username: '', email: '', password: '', confirmPassword: '' });
  }, [signInForm, signUpForm, user]);

  useEffect(() => {
    if (!searchParams || searchParams.get('syncTimeout') !== '1') return;
    setAuthFeedback('We signed you in, but profile sync timed out. Please try Google login again.');
  }, [searchParams]);

  const handleGuestEnter = async () => {
    if (!auth) return;
    playSound('pop_tap');
    const validation = usernameSchema.safeParse({ username: guestName });
    if (!validation.success) {
      setGuestError(validation.error.format().username?._errors?.[0] ?? copy.errors.guestTaken);
      return;
    }

    setGuestLoading(true);
    setGuestError(null);
    let cleanupGuest = false;

    try {
      if (auth.currentUser) {
        await signOut();
      }
      const credential = await signInAnonymously(auth);
      cleanupGuest = true;
      const cleanedName = sanitizeUsername(guestName);
      storeGuestSessionProfile({
        uid: credential.user.uid,
        username: cleanedName,
        avatarSeed: cleanedName,
      });
      cleanupGuest = false;
      toast(copy.toasts.guestReady);
      setActiveTab('signin');
    } catch (error) {
      console.error('Guest login failed', error);
      toast({ variant: 'destructive', ...copy.toasts.guestFailed });
      if (cleanupGuest) {
        await signOut();
      }
    } finally {
      setGuestLoading(false);
    }
  };

  const handleAuthSuccess = async (user: User) => {
    if (!db) return;
    try {
      const doc = await fetchProfile(db, user.uid);
      if (!doc?.username) {
        setPendingProvider('google');
        setPendingMeta({ email: user.email, photoURL: user.photoURL });
        setUsernameDialogOpen(true);
      } else {
        toast(copy.toasts.welcomeBack(doc.username));
      }
    } catch (error) {
      console.error('Profile fetch failed', error);
      setAuthFeedback('Failed to load your profile.');
    }
  };

  useEffect(() => {
    if (!auth || !db) return;

    // Check for redirect result
    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          handleAuthSuccess(result.user);
        }
      })
      .catch((error) => {
        console.error('Redirect auth failed', error);
        const message =
          error instanceof FirebaseError
            ? authMessage(error)
            : 'We could not sign you in with Google.';
        setAuthFeedback(message);
      });
  }, [auth, db]);

  // Fallback: If auth state detects a user but getRedirectResult failed/was skipped,
  // and we don't have a profile yet, trigger the success flow to check profile/show dialog.
  // Robust fallback: Trigger profile setup if we have a user but no profile data
  useEffect(() => {
    if (!isAuthReady || !user || isProfileLoading || profile?.username || usernameDialogOpen || hasDismissedDialog) return;

    // Special catch: if user is anonymous but has no local profile (e.g. cleared session),
    // we sign them out rather than prompting for a permanent handle.
    if (user.isAnonymous) {
      signOut().catch(console.error);
      return;
    }

    handleAuthSuccess(user);
  }, [isAuthReady, user, isProfileLoading, profile, usernameDialogOpen, hasDismissedDialog, signOut]);

  const handleGoogleLogin = async () => {
    if (!auth || !db) return;
    playSound('pop_tap');
    setGoogleLoading(true);
    setAuthFeedback(null);
    setHasDismissedDialog(false);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    
    try {
      const credential = await signInWithPopup(auth, provider);
      await handleAuthSuccess(credential.user);
    } catch (error) {
      console.error('Google auth failed', error);
      if (
        error instanceof FirebaseError &&
        (
          error.code === 'auth/popup-blocked' ||
          error.code === 'auth/popup-closed-by-user' ||
          error.code === 'auth/operation-not-supported-in-this-environment'
        )
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          console.error('Google redirect fallback failed', redirectError);
          const redirectMessage =
            redirectError instanceof FirebaseError
              ? authMessage(redirectError)
              : 'We could not sign you in with Google.';
          setAuthFeedback(redirectMessage);
          setGoogleLoading(false);
          return;
        }
      }

      const message =
        error instanceof FirebaseError
          ? authMessage(error)
          : 'We could not sign you in with Google.';
      setAuthFeedback(message);
      setGoogleLoading(false);
    }
  };

  const handleSignIn = async (values: SignInValues) => {
    if (!auth || !db) return;
    setAuthFeedback(null);
    try {
      let email = values.identifier.trim();
      if (!email.includes('@')) {
        const lookup = await resolveUsernameEmail(email);
        email = lookup;
      }
      await signInWithEmailAndPassword(auth, email, values.password);
      toast(copy.toasts.signIn);
    } catch (error) {
      console.error('Sign in failed', error);
      const message = error instanceof FirebaseError ? authMessage(error) : (error as Error).message;
      setAuthFeedback(message);
    }
  };

  const handleSignUp = async (values: SignUpValues) => {
    if (!auth || !db) return;
    setAuthFeedback(null);
    try {
      const providedUsername = values.username?.trim() ?? '';
      const providedEmail = values.email?.trim().toLowerCase() ?? '';

      if (!providedUsername && !providedEmail) {
        signUpForm.setError('username', { message: copy.errors.credentialsRequired });
        signUpForm.setError('email', { message: copy.errors.credentialsRequired });
        return;
      }

      let username = providedUsername ? sanitizeUsername(providedUsername) : '';
      if (!username && providedEmail) {
        username = sanitizeUsername(providedEmail.split('@')[0]);
      }

      if (!username || !isUsernameValid(username)) {
        signUpForm.setError('username', { message: copy.errors.usernameInvalid });
        return;
      }

      const available = await checkUsernameAvailable(username);
      if (!available) {
        signUpForm.setError(providedUsername ? 'username' : 'email', { message: copy.errors.usernameTaken });
        return;
      }

      const emailForFirebase = providedEmail || `${username.toLowerCase()}@wordmates.app`;

      const credential = await createUserWithEmailAndPassword(auth, emailForFirebase, values.password);
      await upsertProfile(db, credential.user.uid, {
        username,
        authProvider: 'password',
        email: emailForFirebase,
        photoURL: credential.user.photoURL ?? null,
        preferences: DEFAULT_PREFERENCES,
      });
      toast(copy.toasts.signUp);
      setActiveTab('signin');
    } catch (error) {
      console.error('Sign up failed', error);
      const message = error instanceof FirebaseError ? authMessage(error) : copy.errors.credentialsRequired;
      setAuthFeedback(message);
    }
  };

  const handleUsernameComplete = async (values: UsernameValues) => {
    if (!auth || !db || !auth.currentUser) return;
    try {
      const username = sanitizeUsername(values.username);
      const available = await checkUsernameAvailable(username, auth.currentUser.uid);
      if (!available) {
        usernameForm.setError('username', { message: copy.errors.usernameTaken });
        return;
      }
      await upsertProfile(db, auth.currentUser.uid, {
        username,
        authProvider: pendingProvider,
        email: pendingMeta?.email ?? auth.currentUser.email,
        photoURL: pendingMeta?.photoURL ?? auth.currentUser.photoURL ?? null,
        preferences: DEFAULT_PREFERENCES,
      });
      toast(copy.toasts.usernameSaved(username));
      resetUsernameDialog();
    } catch (error) {
      console.error('Failed to save username', error);
      usernameForm.setError('username', { message: copy.errors.usernameSaveFailed });
    }
  };

  const cycleGuestName = () => {
    setGuestName(generateGuestHandle());
    setGuestError(null);
  };

  const showRedirectScreen = Boolean(user && profile?.username && !usernameDialogOpen);

  const resolveUsernameEmail = useCallback(async (identifier: string) => {
    const response = await fetch('/api/auth/username-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: sanitizeUsername(identifier) }),
    });

    const payload = (await response.json().catch(() => ({}))) as { email?: string; error?: string };
    if (response.ok && payload.email) {
      return payload.email;
    }

    if (response.status === 404) {
      throw new Error(copy.errors.userNotFound);
    }

    throw new Error(payload.error || copy.errors.lookupUnavailable);
  }, [copy.errors.lookupUnavailable, copy.errors.userNotFound]);

  const checkUsernameAvailable = useCallback(async (username: string, currentUid?: string) => {
    const response = await fetch('/api/auth/username-available', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: sanitizeUsername(username), currentUid }),
    });

    const payload = (await response.json().catch(() => ({}))) as { available?: boolean; error?: string };
    if (response.ok && typeof payload.available === 'boolean') {
      return payload.available;
    }

    throw new Error(payload.error || copy.errors.lookupUnavailable);
  }, [copy.errors.lookupUnavailable]);

  if (sessionConflict) {
    return (
      <SessionConflictScreen
        onRetry={() => retrySessionClaim(true)}
        onSignOut={() => signOut()}
      />
    );
  }

  if (showRedirectScreen) {
    return (
      <div className="grid min-h-[100dvh] place-items-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-pink" />
          <p className="kicker text-lg">Signing in…</p>
        </div>
      </div>
    );
  }

  const field =
    'h-12 rounded-md border-2 border-ink bg-card px-3.5 text-base text-ink placeholder:text-ink-soft/70 focus-visible:ring-0 focus-visible:border-cobalt focus-visible:shadow-[3px_3px_0_hsl(var(--cobalt))]';
  const primary = 'btn-press h-12 w-full bg-pink text-base text-on-pink [--press:4px]';
  const secondary = 'btn-press h-12 w-full bg-card text-base [--press:3px]';
  const googleButton = (
    <button type="button" className={secondary} onClick={handleGoogleLogin} disabled={googleLoading}>
      {googleLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon className="h-5 w-5" />}
      {copy.buttons.google}
    </button>
  );
  const blurbs: Record<TabKey, string> = {
    signin: '',
    signup: '',
    guest: 'Progress is saved on this device only.',
  };

  return (
    <div className="relative min-h-[100dvh] pb-safe">
      <div className="mx-auto flex w-full max-w-md flex-col px-4 pt-safe">
        <header className="pt-8 text-center">
          <div className="rule-thick" />
          <h1 className="masthead text-[clamp(3.2rem,17vw,5rem)]">WordMates</h1>
          <div className="rule-double mt-3" />
        </header>

        {sessionConflict && (
          <div className="sheet-flat mt-6 border-sun bg-sun/20 px-4 py-3 text-sm">
            Your account is open in another tab or device. Close that session or wait for it to sign out, then try again.
          </div>
        )}

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabKey)} className="mt-6">
          <TabsList className="grid h-auto w-full grid-cols-3 gap-0 rounded-none border-b-2 border-ink bg-transparent p-0">
            {tabOrder.map((tab) => (
              <TabsTrigger
                key={tab}
                value={tab}
                onClick={() => playSound('click_pallo')}
                className={cn(
                  'relative rounded-none bg-transparent px-2 pb-2.5 pt-1 font-display text-lg font-bold text-ink-soft shadow-none transition-colors',
                  'data-[state=active]:bg-transparent data-[state=active]:text-ink data-[state=active]:shadow-none',
                  "after:absolute after:inset-x-3 after:-bottom-[2px] after:h-[5px] after:origin-center after:scale-x-0 after:rounded-full after:bg-pink after:transition-transform after:duration-200 after:content-[''] data-[state=active]:after:scale-x-100"
                )}
              >
                {copy.tabs[tab]}
              </TabsTrigger>
            ))}
          </TabsList>

          {blurbs[activeTab] && <p className="mt-4 text-sm text-ink-soft">{blurbs[activeTab]}</p>}

          <div className="sheet mt-4 p-5">
            <TabsContent value="signin" className="mt-0 animate-press-in focus-visible:outline-none">
              <Form {...signInForm}>
                <form className="space-y-4" onSubmit={signInForm.handleSubmit(handleSignIn)}>
                  <FormField
                    control={signInForm.control}
                    name="identifier"
                    render={({ field: f }) => (
                      <FormItem>
                        <FormLabel className="font-semibold">{copy.labels.identifier}</FormLabel>
                        <FormControl>
                          <Input {...f} autoComplete="username" autoCapitalize="none" className={field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={signInForm.control}
                    name="password"
                    render={({ field: f }) => (
                      <FormItem>
                        <FormLabel className="font-semibold">{copy.labels.password}</FormLabel>
                        <FormControl>
                          <Input type="password" autoComplete="current-password" {...f} className={field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <button type="submit" className={primary} onClick={() => playSound('pop_tap')}>
                    {copy.buttons.signIn}
                  </button>
                  <Divider />
                  {googleButton}
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="signup" className="mt-0 animate-press-in focus-visible:outline-none">
              <Form {...signUpForm}>
                <form className="space-y-4" onSubmit={signUpForm.handleSubmit(handleSignUp)}>
                  <FormField
                    control={signUpForm.control}
                    name="username"
                    render={({ field: f }) => (
                      <FormItem>
                        <FormLabel className="font-semibold">{copy.labels.username}</FormLabel>
                        <FormControl>
                          <Input {...f} autoComplete="username" autoCapitalize="none" className={field} />
                        </FormControl>
                        {copy.helper.username && <p className="text-xs text-ink-soft">{copy.helper.username}</p>}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={signUpForm.control}
                    name="email"
                    render={({ field: f }) => (
                      <FormItem>
                        <FormLabel className="font-semibold">{copy.labels.email}</FormLabel>
                        <FormControl>
                          <Input type="email" autoComplete="email" {...f} className={field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={signUpForm.control}
                      name="password"
                      render={({ field: f }) => (
                        <FormItem>
                          <FormLabel className="font-semibold">{copy.labels.password}</FormLabel>
                          <FormControl>
                            <Input type="password" autoComplete="new-password" {...f} className={field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={signUpForm.control}
                      name="confirmPassword"
                      render={({ field: f }) => (
                        <FormItem>
                          <FormLabel className="font-semibold">{copy.labels.confirmPassword}</FormLabel>
                          <FormControl>
                            <Input type="password" autoComplete="new-password" {...f} className={field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <button type="submit" className={primary} onClick={() => playSound('pop_tap')}>
                    {copy.buttons.signUp}
                  </button>
                  <Divider />
                  {googleButton}
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="guest" className="mt-0 animate-press-in focus-visible:outline-none">
              <div className="space-y-4">
                <Label htmlFor="guest-handle" className="font-semibold">
                  {copy.labels.guestHandle}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="guest-handle"
                    value={guestName}
                    onChange={(event) => {
                      setGuestName(event.target.value);
                      setGuestError(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={cn(field, 'flex-1 font-display text-lg font-semibold')}
                  />
                  <button
                    type="button"
                    className="btn-press h-12 w-12 shrink-0 bg-sun [--press:3px]"
                    aria-label={copy.buttons.random}
                    onClick={() => {
                      cycleGuestName();
                      playSound('pop_tap');
                    }}
                  >
                    <RefreshCcw className="h-4 w-4" />
                  </button>
                </div>
                {copy.helper.guest && <p className="text-xs text-ink-soft">{copy.helper.guest}</p>}
                {guestError && <p className="text-sm font-medium text-tomato">{guestError}</p>}
                <button type="button" className={primary} onClick={handleGuestEnter} disabled={guestLoading}>
                  {guestLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : copy.buttons.guest}
                </button>
              </div>
            </TabsContent>
          </div>
        </Tabs>

        {authFeedback && (
          <p role="alert" className="mt-4 text-center text-sm font-semibold text-tomato">
            {authFeedback}
          </p>
        )}
      </div>

      <Dialog open={usernameDialogOpen} onOpenChange={(open) => (open ? setUsernameDialogOpen(true) : resetUsernameDialog())}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.dialog.title}</DialogTitle>
            <DialogDescription>{copy.dialog.description}</DialogDescription>
          </DialogHeader>
          <Form {...usernameForm}>
            <form className="space-y-4" onSubmit={usernameForm.handleSubmit(handleUsernameComplete)}>
              <FormField
                control={usernameForm.control}
                name="username"
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel className="font-semibold">Username</FormLabel>
                    <FormControl>
                      <div className="flex gap-2">
                        <Input {...f} className={cn(field, 'flex-1')} />
                        <Button type="button" variant="secondary" onClick={() => usernameForm.setValue('username', generateGuestHandle())}>
                          {copy.dialog.shuffle}
                        </Button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex gap-3">
                <Button type="button" variant="outline" className="flex-1" onClick={resetUsernameDialog}>
                  {copy.dialog.cancel}
                </Button>
                <Button type="submit" className="flex-1">
                  {copy.dialog.confirm}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-soft" aria-hidden>
      <span className="h-px flex-1 bg-ink/20" />
      <span className="font-display italic">or</span>
      <span className="h-px flex-1 bg-ink/20" />
    </div>
  );
}

function authMessage(error: FirebaseError) {
  switch (error.code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Incorrect credentials. Try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists with that email.';
    case 'auth/weak-password':
      return 'Password needs at least 6 characters.';
    default:
      return error.message;
  }
}

const GoogleIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
    <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
  </svg>
);

function SessionConflictScreen({ onRetry, onSignOut }: { onRetry: () => void; onSignOut: () => void }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center px-6">
      <div className="w-full max-w-sm text-center">
        <span className="stamp text-2xl text-tomato">Hold the press</span>
        <h2 className="mt-6 font-display text-3xl font-extrabold">You’re signed in somewhere else</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">
          WordMates is open on another device or in an old tab. Switching here will disconnect that one.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <button type="button" className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]" onClick={onRetry}>
            Switch to this device
          </button>
          <button type="button" className="h-11 text-sm font-semibold text-ink-soft underline underline-offset-4" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
