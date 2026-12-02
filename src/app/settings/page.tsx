'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FirebaseError } from 'firebase/app';
import { updateEmail, updatePassword, updateProfile } from 'firebase/auth';
import { ArrowLeft, ArrowRight, Monitor, Store, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from 'next-themes';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { AvatarEditor } from '@/components/profile/avatar-editor';
import { CATALOG, levelProgress, type CatalogItem, type Slot } from '@/lib/rewards/catalog';
import { SocialClientError } from '@/lib/social-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { isUsernameAvailable, sanitizeUsername, upsertProfile } from '@/lib/profiles';
import { DEFAULT_PREFERENCES, isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

const passwordField = z
  .string()
  .optional()
  .transform((value) => value?.trim() ?? '');

const urlField = z
  .string()
  .optional()
  .transform((value) => value?.trim() ?? '')
  .refine((value) => value.length === 0 || /^https?:\/\//i.test(value), {
    message: 'Enter a valid image URL',
  });

const settingsSchema = z
  .object({
    username: z
      .string()
      .min(3, 'Pick something at least 3 characters long')
      .max(20, 'Keep it under 20 characters'),
    email: z.string().email('Enter a valid email').transform((value) => value.trim()),
    photoURL: urlField,
    newPassword: passwordField,
    confirmPassword: passwordField,
  })
  .superRefine((data, ctx) => {
    if (data.newPassword && data.newPassword.length > 0) {
      if (!data.confirmPassword || data.confirmPassword.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Confirm your password',
        });
      } else if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Passwords do not match',
        });
      }
    }
  });

type SettingsValues = z.infer<typeof settingsSchema>;

const initials = (value?: string) => {
  if (!value) return 'WM';
  return value
    .split(/\s+/)
    .map((segment) => segment[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
};

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { auth, db, user, profile } = useFirebase();
  const { theme, setTheme } = useTheme();
  const rewards = useRewards();
  const { playSound, volume, setVolume, isMuted, setIsMuted, hapticsEnabled, setHapticsEnabled } = useSound();
  const [isSaving, setIsSaving] = useState(false);

  const defaultValues = useMemo<SettingsValues>(() => ({
    username: profile?.username ?? user?.displayName ?? '',
    email: profile?.email ?? user?.email ?? '',
    photoURL: profile?.photoURL ?? user?.photoURL ?? '',
    newPassword: '',
    confirmPassword: '',
  }), [profile?.email, profile?.photoURL, profile?.username, user?.displayName, user?.email, user?.photoURL]);

  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues,
  });

  useEffect(() => {
    form.reset(defaultValues);
  }, [defaultValues, form]);

  useEffect(() => {
    if (!user) {
      router.replace('/login');
      return;
    }
    if (profile && isGuestProfile(profile)) {
      router.replace('/');
    }
  }, [profile, router, user]);

  const previewPhoto = form.watch('photoURL') || defaultValues.photoURL;

  const handleSubmit = async (values: SettingsValues) => {
    if (!auth || !db || !user) return;
    setIsSaving(true);
    try {
      const cleanUsername = sanitizeUsername(values.username);
      if (!cleanUsername) {
        form.setError('username', { message: 'Username is required' });
        setIsSaving(false);
        return;
      }

      if (cleanUsername !== (profile?.username ?? '')) {
        const available = await isUsernameAvailable(db, cleanUsername, user.uid);
        if (!available) {
          form.setError('username', { message: 'That handle is already taken.' });
          setIsSaving(false);
          return;
        }
      }

      if (values.email !== user.email) {
        await updateEmail(user, values.email);
      }

      if (values.newPassword) {
        await updatePassword(user, values.newPassword);
      }

      const resolvedPhoto = values.photoURL || null;

      await updateProfile(user, {
        displayName: cleanUsername,
        photoURL: resolvedPhoto,
      });

      await upsertProfile(db, user.uid, {
        username: cleanUsername,
        authProvider: profile?.authProvider ?? 'password',
        email: values.email,
        photoURL: resolvedPhoto,
        avatarSeed: profile?.avatarSeed ?? cleanUsername,
        preferences: profile?.preferences ?? DEFAULT_PREFERENCES,
      });

      toast({ title: 'Saved' });
    } catch (error) {
      console.error('Failed to update profile', error);
      const friendlyMessage =
        error instanceof FirebaseError && error.code === 'auth/requires-recent-login'
          ? 'Sign out and back in, then try again.'
          : error instanceof Error
            ? error.message
            : 'Unable to save changes right now.';
      toast({ variant: 'destructive', title: 'Couldn’t save', description: friendlyMessage });
    } finally {
      setIsSaving(false);
    }
  };

  const input = 'h-11 rounded-md border-2 border-ink bg-card px-3';
  const st = rewards.state;
  const prog = levelProgress(st?.xp ?? 0);

  const jump = (id: string) => {
    playSound('click_pallo');
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-safe sm:px-6">
      <div className="flex items-center gap-2 pb-2 pt-[max(env(safe-area-inset-top),0.6rem)]">
        <button type="button" onClick={() => router.push('/')} className="grid h-10 w-10 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>
      <div className="rule-thick" />
      <h1 className="masthead py-2 text-center text-[clamp(2.6rem,11vw,4.6rem)]">Settings</h1>
      <div className="rule-double" />

      <div className="mt-6 grid gap-x-10 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Reader card */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <section className="sheet relative overflow-hidden p-5 text-center">
            <div className="mx-auto w-fit animate-[tile-boing_700ms_cubic-bezier(.3,1.5,.5,1)_200ms_both]">
              <AvatarEditor name={profile?.username} frame={st?.equipped.frame} src={profile?.photoURL} size={104} disabled={!profile || isGuestProfile(profile)} />
            </div>
            <p className="mt-3 truncate font-display text-2xl font-extrabold">{profile?.username ?? '—'}</p>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="font-bold">Level {prog.level}</span>
              <span className="numeral text-ink-soft">{st ? `${prog.into}/${prog.span} XP` : '…'}</span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full border-2 border-ink bg-card">
              <div className="h-full origin-left bg-pink transition-[width] duration-700 animate-[fx-ray_800ms_cubic-bezier(.3,1.4,.5,1)_both] [--rest:1]" style={{ width: `${Math.round(prog.pct * 100)}%` }} />
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-md border-2 border-ink bg-sun px-3 py-0.5 font-display text-lg font-extrabold shadow-print-sm">
              <span className="numeral">{st?.coins ?? 0}</span> ¢
            </p>
          </section>
          <nav className="mt-4 hidden lg:block" aria-label="Sections">
            <ul className="divide-y divide-ink/15 border-y border-ink/20">
              {(
                [
                  ['s-look', 'Appearance'],
                  ['s-sound', 'Sound'],
                  ['s-locker', 'Market'],
                  ['s-code', 'Code'],
                  ['s-account', 'Account'],
                ] as const
              ).map(([id, label]) => (
                <li key={id}>
                  <button type="button" onClick={() => jump(id)} className="group flex w-full items-center justify-between py-2.5 text-left font-display text-lg font-bold hover:text-pink">
                    {label}
                    <span className="h-2 w-2 rounded-full bg-ink/20 transition-transform group-hover:scale-150 group-hover:bg-pink" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0">
      {/* Appearance */}
      <Section id="s-look" title="Appearance" first>
        <div role="radiogroup" aria-label="Light or dark" className="grid grid-cols-3 gap-2">
          {(
            [
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
              ['system', 'Auto', Monitor],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              onClick={() => {
                playSound('click_pallo');
                setTheme(value);
              }}
              className={cn('btn-press h-11 text-sm [--press:3px]', theme === value ? 'bg-ink text-paper' : 'bg-card')}
            >
              <Icon className={cn('h-4 w-4 transition-transform duration-500', theme === value && 'rotate-[360deg]')} /> {label}
            </button>
          ))}
        </div>
      </Section>

      {/* Sound */}
      <Section id="s-sound" title="Sound">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="btn-press h-10 w-10 shrink-0 bg-card [--press:3px]"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <Slider
              value={[isMuted ? 0 : Math.round(volume * 100)]}
              max={100}
              step={5}
              onValueChange={([v]) => {
                if (isMuted && v > 0) setIsMuted(false);
                setVolume(v / 100);
              }}
              onValueCommit={() => playSound('click_pallo')}
              aria-label="Volume"
              className="flex-1"
            />
            <span className="numeral w-10 text-right font-bold">{isMuted ? 0 : Math.round(volume * 100)}</span>
          </div>
          <label className="flex items-center justify-between gap-3">
            <span className="font-medium">Vibration</span>
            <Switch checked={hapticsEnabled} onCheckedChange={setHapticsEnabled} />
          </label>
        </div>
      </Section>

      {/* The locker lives in the Market now */}
      <div id="s-locker" className="scroll-mt-6">
        <Section title="Look">
          <button
            type="button"
            onClick={() => router.push('/market')}
            className="sheet group flex w-full items-center gap-4 p-4 text-left transition-transform hover:-translate-y-0.5"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md border-2 border-ink bg-pink text-on-pink shadow-print-sm">
              <Store className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-bold">Market</span>
              <span className="block text-sm text-ink-soft">Themes, frames, tiles and keyboards. Hold to try any of them.</span>
            </span>
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </Section>
      </div>

      <div id="s-code" className="scroll-mt-6">
        <CodeBox />
      </div>

      {/* Account */}
      <Section id="s-account" title="Account">
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(handleSubmit)}>
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input {...field} className={input} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} className={input} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="photoURL"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Photo URL</FormLabel>
                  <FormControl>
                    <Input {...field} className={input} placeholder="https://" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} className={input} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} className={input} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <button type="submit" disabled={isSaving} className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]">
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </form>
        </Form>
      </Section>
        </div>
      </div>
      <div className="h-10" />
    </div>
  );
}

function Section({
  id,
  title,
  children,
  aside,
  first,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  first?: boolean;
}) {
  return (
    <section id={id} className={cn('scroll-mt-6', first ? 'mt-8 lg:mt-0' : 'mt-8')}>
      <div className="rule-thick" />
      <div className="flex items-baseline justify-between py-2">
        <h2 className="font-display text-xl font-bold italic">{title}</h2>
        {aside}
      </div>
      <div className="rule mb-4" />
      {children}
    </section>
  );
}

function CodeBox() {
  const { available, redeem } = useRewards();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (!available) return null;
  const submit = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      const unlocked = await redeem(code);
      setCode('');
      toast({ title: unlocked.length ? `Unlocked: ${unlocked.join(', ')}` : 'Already unlocked' });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Code not recognised' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Code">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter a code" autoCapitalize="none" autoComplete="off" spellCheck={false} className="h-11 flex-1 rounded-md border-2 border-ink bg-card px-3" />
        <button type="submit" disabled={busy || !code.trim()} className="btn-press h-11 bg-ink px-5 text-paper [--press:3px] disabled:opacity-50">
          Redeem
        </button>
      </form>
    </Section>
  );
}
