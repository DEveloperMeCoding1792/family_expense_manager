'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { GoogleSignInButton } from '@/components/google-signin-button';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { useAuth } from '@/lib/auth-context';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { user, login, loginWithGoogle } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMessage(null);
    try {
      await login(values.email, values.password);
      router.replace('/dashboard');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Login failed');
    }
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Left Desktop Showcase */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0b1739] via-[#132963] to-[#1d4ed8] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">Family Expense Manager</span>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight">
            One shared ledger for your entire household.
          </h2>
          <p className="text-sm leading-relaxed text-blue-100/85">
            Stop scrolling through WhatsApp messages at month-end. Record expenses in seconds,
            separate who paid from who benefited, and download monthly PDF statements.
          </p>
          <div className="space-y-3 text-xs text-blue-100">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>Exact INR (₹) math with zero double-counting</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>Private & Selected-Member visibility enforced by backend</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-blue-200/70">
          Installable PWA · Android Chrome & iPhone Safari supported
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex items-center justify-center p-4 sm:p-8">
        <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b1739] text-white lg:hidden">
              <Wallet className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-1 text-sm text-muted">
              Sign in with Google or email to open your family dashboard
            </p>
          </div>

          {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

          <GoogleSignInButton
            onCredential={async (idToken) => {
              setErrorMessage(null);
              await loginWithGoogle(idToken);
              router.replace('/dashboard');
            }}
            onError={(msg) => setErrorMessage(msg)}
          />

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted">
              or sign in with email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Email</label>
              <Input type="email" placeholder="sahil@example.com" {...register('email')} />
              {errors.email && (
                <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold">Password</label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input type="password" placeholder="••••••••" {...register('password')} />
              {errors.password && (
                <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              loading={isSubmitting}
              loadingText="Signing in..."
            >
              Sign In
            </Button>
          </form>

          <p className="text-center text-sm text-muted">
            New here?{' '}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
