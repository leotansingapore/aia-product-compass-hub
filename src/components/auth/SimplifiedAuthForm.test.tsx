import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const signIn = vi.fn();
const signInWithOtp = vi.fn();
const verifyOtp = vi.fn();

vi.mock('@/hooks/useSimplifiedAuth', () => ({
  useSimplifiedAuth: () => ({ signIn, resetPassword: vi.fn() }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signInWithOtp: (...a: unknown[]) => signInWithOtp(...a), verifyOtp: (...a: unknown[]) => verifyOtp(...a) } },
}));

import { SimplifiedAuthForm } from './SimplifiedAuthForm';

describe('SimplifiedAuthForm', () => {
  beforeEach(() => {
    signIn.mockReset().mockResolvedValue(undefined);
    signInWithOtp.mockReset().mockResolvedValue({ error: null });
    verifyOtp.mockReset().mockResolvedValue({ error: null });
    window.history.replaceState(null, '', '/auth');
  });

  it('shows no password field or Forgot password link by default', () => {
    render(<SimplifiedAuthForm />);
    expect(screen.queryByLabelText(/Password/)).toBeNull();
    expect(screen.queryByText('Forgot password?')).toBeNull();
    expect(screen.getByRole('button', { name: 'Email me a sign-in link' })).toBeInTheDocument();
  });

  it('a blank password emails a sign-in link to existing accounts only', async () => {
    render(<SimplifiedAuthForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' a@b.co ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => expect(screen.getByTestId('link-sent')).toHaveTextContent('a@b.co'));
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth` },
    });
    expect(signIn).not.toHaveBeenCalled();
  });

  it('the 6-digit code from the email signs in on the same page', async () => {
    verifyOtp.mockResolvedValueOnce({ error: { status: 403 } });
    render(<SimplifiedAuthForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    const box = await screen.findByLabelText('6-digit code from the email');
    const submit = screen.getByRole('button', { name: 'Sign in' });
    fireEvent.change(box, { target: { value: '12 34 5' } });
    expect(submit).toBeDisabled();
    fireEvent.change(box, { target: { value: '123 456' } });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is wrong or has expired');
    expect(verifyOtp).toHaveBeenCalledWith({ email: 'a@b.co', token: '123456', type: 'email' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('on /auth?password a typed password signs in with it and sends no link', async () => {
    window.history.replaceState(null, '', '/auth?password');
    render(<SimplifiedAuthForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() => expect(signIn).toHaveBeenCalledWith('a@b.co', 'secret123'));
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it('a wrong password shows the message at the password field and clears it on typing', async () => {
    window.history.replaceState(null, '', '/auth?password');
    signIn.mockResolvedValue('The password you entered is incorrect.');
    render(<SimplifiedAuthForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
    const password = screen.getByLabelText(/Password/);
    fireEvent.change(password, { target: { value: 'wrong123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The password you entered is incorrect.');
    expect(password).toHaveAttribute('aria-invalid', 'true');
    expect(password).toHaveAttribute('aria-describedby', 'signin-password-error');
    fireEvent.change(password, { target: { value: 'wrong1234' } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(password).toHaveAttribute('aria-invalid', 'false');
  });
});
