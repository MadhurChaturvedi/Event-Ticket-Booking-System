import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/layout/ToastProvider';
import { loginFormSchema, LoginFormValues } from '../schemas/forms';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login(values.email, values.password);
      showToast(`Welcome back, ${user.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setError('root', { message: extractApiErrorMessage(err, 'Unable to sign in') });
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-md rounded-md border border-hairline bg-surface-canvas p-6 shadow-card sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Sign in to browse upcoming events and manage your reservations.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {errors.root?.message && (
          <div
            role="alert"
            className="rounded-sm border border-danger/30 bg-danger-tint px-3.5 py-2.5 text-sm text-danger"
          >
            {errors.root.message}
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
            className="w-full rounded-sm border border-hairline px-3.5 py-3 text-sm text-ink transition placeholder:text-ink-soft focus:border-ink focus:outline-none"
            placeholder="you@example.com"
          />
          {errors.email && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
            className="w-full rounded-sm border border-hairline px-3.5 py-3 text-sm text-ink transition placeholder:text-ink-soft focus:border-ink focus:outline-none"
            placeholder="Enter your password"
          />
          {errors.password && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-12 w-full rounded-sm bg-brand px-6 text-base font-medium text-white transition hover:bg-brand-active disabled:cursor-not-allowed disabled:bg-brand-disabled"
        >
          {isSubmitting ? 'Signing in...' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        New to EventBook?{' '}
        <Link to="/register" className="font-semibold text-ink underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </div>
  );
}
