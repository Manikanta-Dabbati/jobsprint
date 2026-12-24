import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../../src/hooks/useAuth';
import { ThemeProvider } from '../../src/hooks/useTheme';
import { ToastProvider } from '../../src/components/ui/Toast';
import { ProtectedRoute } from '../../src/routes/ProtectedRoute';
import { LoginPage, RegisterPage } from '../../src/pages/AuthPages';
import { authApi } from '../../src/services/endpoints';

vi.mock('../../src/services/endpoints', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/endpoints')>('../../src/services/endpoints');
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      me: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    },
  };
});

function renderWithProviders(initialPath: string, ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Authentication and Protected Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authApi.me).mockRejectedValue(new Error('Unauthorized'));
  });

  it('redirects unauthenticated users from protected route to login', async () => {
    renderWithProviders(
      '/dashboard',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Secret Dashboard</div>} />
        </Route>
      </Routes>
    );

    expect(await screen.findByText(/welcome back/i)).toBeInTheDocument();
    expect(screen.queryByText(/secret dashboard/i)).not.toBeInTheDocument();
  });

  it('validates login form inputs before submitting', async () => {
    const user = userEvent.setup();
    renderWithProviders('/login', <LoginPage />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('validates password mismatch on register form', async () => {
    const user = userEvent.setup();
    renderWithProviders('/register', <RegisterPage />);

    await user.type(screen.getByLabelText(/full name/i), 'Alex Taylor');
    await user.type(screen.getByLabelText(/email address/i), 'alex@example.test');
    await user.type(screen.getByLabelText(/^password/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'DifferentPass!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('allows authenticated users through ProtectedRoute', async () => {
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'alex@example.test',
      fullName: 'Alex Taylor',
      emailVerified: true,
      hasAvatar: false,
      timeZone: 'UTC',
      createdAt: new Date().toISOString(),
    });

    renderWithProviders(
      '/dashboard',
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Authenticated Dashboard Content</div>} />
        </Route>
      </Routes>
    );

    await waitFor(() => {
      expect(screen.getByText(/authenticated dashboard content/i)).toBeInTheDocument();
    });
  });
});
