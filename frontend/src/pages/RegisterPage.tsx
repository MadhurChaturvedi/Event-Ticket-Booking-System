import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/layout/ToastProvider';
import { registerFormSchema, RegisterFormValues } from '../schemas/forms';

export function RegisterPage() {
  const { register: registerAccount, login, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      await registerAccount(values.name, values.email, values.password);
      await login(values.email, values.password);
      showToast('Account created! Welcome to Stagepass');
      navigate('/', { replace: true });
    } catch (err) {
      setError('root', { message: extractApiErrorMessage(err, 'Could not create account') });
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-md rounded-md border border-hairline bg-surface-canvas p-6 shadow-card sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Create your account</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Book live concerts, conferences, sports, and theatre in seconds.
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
          <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-ink">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
            className="w-full rounded-sm border border-hairline px-3.5 py-3 text-sm text-ink transition placeholder:text-ink-soft focus:border-ink focus:outline-none"
            placeholder="Aarav Mehta"
          />
          {errors.name && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-ink">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
            className="w-full rounded-sm border border-hairline px-3.5 py-3 text-sm text-ink transition placeholder:text-ink-soft focus:border-ink focus:outline-none"
            placeholder="aarav@example.com"
          />
          {errors.email && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-ink">
            Password
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
            className="w-full rounded-sm border border-hairline px-3.5 py-3 text-sm text-ink transition placeholder:text-ink-soft focus:border-ink focus:outline-none"
            placeholder="At least 8 characters"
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
          {isSubmitting ? 'Creating account...' : 'Sign up'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-ink underline underline-offset-2">
          Log in
        </Link>
      </p>
    </div>
  );
}
