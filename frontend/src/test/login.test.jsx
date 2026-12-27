import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/layout/ToastProvider';
import { LoginPage } from '../pages/LoginPage';

vi.mock('../auth/AuthContext');
vi.mock('../components/layout/ToastProvider');

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('logs in with the entered email and password', async () => {
    const login = vi.fn().mockResolvedValue({
      id: 'u-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });
    const showToast = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      login,
      isAuthenticated: false,
    });
    vi.mocked(useToast).mockReturnValue({ showToast });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<h1>Events</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Email address'), ' alice@example.com ');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('alice@example.com', 'secret');
      expect(showToast).toHaveBeenCalledWith('Welcome back, Alice');
      expect(screen.getByText('Events')).toBeInTheDocument();
    });
  });
});
