'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { GoogleSignInButton } from '@/components/google-signin-button';
import { AlertBanner, Button, Card, Input } from '@/components/ui/primitives';
import { useAuth } from '@/lib/auth-context';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { user, register: registerUser, loginWithGoogle } = useAuth();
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
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setErrorMessage(null);
    try {
      await registerUser(values.fullName, values.email, values.password);
      router.replace('/dashboard');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0b1739] via-[#132963] to-[#1d4ed8] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">Family Expense Manager</span>
        </div>

        <div className="max-w-md space-y-5">
          <h2 className="text-3xl font-bold leading-tight">
            Built for real Indian families.
          </h2>
          <p className="text-sm leading-relaxed text-blue-100/85">
            Start in seconds with Google Sign-In, create your family group, and invite your
            household members with a single link.
          </p>
          <div className="space-y-2.5 text-xs text-blue-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>60-second Guided Tour built right in</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>Automated 9:00 PM reminders & 1st-of-month PDF reports</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-blue-200/70">INR (₹) · Asia/Kolkata timezone</p>
      </div>

      <div className="flex items-center justify-center p-4 sm:p-8">
        <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b1739] text-white lg:hidden">
              <Wallet className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
            <p className="mt-1 text-sm text-muted">
              Join your family group or create a new one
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
              or register with email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Full Name</label>
              <Input placeholder="Sahil Gupta" {...register('fullName')} />
              {errors.fullName && (
                <p className="mt-1 text-xs text-danger">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Email</label>
              <Input type="email" placeholder="sahil@example.com" {...register('email')} />
              {errors.email && (
                <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Password (8+ chars)</label>
              <Input type="password" placeholder="••••••••" {...register('password')} />
              {errors.password && (
                <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              loading={isSubmitting}
              loadingText="Creating account..."
            >
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-muted">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
