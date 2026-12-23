import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/app/app';
import { createMockAdminRepository } from '@/features/admin/admin-repository.mock';
import { ApiError, session } from '@/lib/api/client';
import { createMockAuthRepository, MOCK_LOGIN, MOCK_USER } from './auth-repository.mock';
import { safeNext } from './session';

const LONG = { timeout: 15_000 };

function open(path: string, auth = createMockAuthRepository({ signedIn: false })) {
  window.history.pushState({}, '', path);
  const admin = createMockAdminRepository();
  const users = vi.spyOn(admin, 'users');
  render(<App repositories={{ auth, admin }} />);
  return { user: userEvent.setup(), users };
}
afterEach(() => session.clear());

describe('signing in', () => {
  it('asks for a login first, then opens the page that was asked for', async () => {
    const { user, users } = open('/users?status=LOCKED');
    expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeVisible();
    expect(users).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Nhập email và mật khẩu.');
    await user.type(screen.getByLabelText('Email'), MOCK_LOGIN.email);
    await user.type(screen.getByLabelText('Mật khẩu'), 'sai-mat-khau{Enter}');
    expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeVisible();
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
    await user.type(screen.getByLabelText('Mật khẩu'), `${MOCK_LOGIN.password}{Enter}`);
    expect(await screen.findByRole('table', { name: 'Người dùng' }, LONG)).toBeVisible();
    expect(window.location.pathname + window.location.search).toBe('/users?status=LOCKED');
  });

  it.each([
    [403, 'PERMISSION_DENIED', /không đăng nhập được/],
    [429, 'RESOURCE_EXHAUSTED', /thử quá nhiều lần/],
    [503, 'SERVICE_UNAVAILABLE', /Dịch vụ đang bận/],
  ])('explains a %i answer', async (status, code, text) => {
    const auth = createMockAuthRepository({ signedIn: false });
    vi.spyOn(auth, 'login').mockRejectedValue(new ApiError({ status, code }));
    const { user } = open('/login', auth);
    await user.type(await screen.findByLabelText('Email'), 'a@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'mat-khau{Enter}');
    expect(await screen.findByText(text)).toBeVisible();
  });

  it('gives an ordinary account a way out and nothing else', async () => {
    const auth = createMockAuthRepository();
    vi.spyOn(auth, 'restore').mockResolvedValue({ ...MOCK_USER, system_role: 'USER' });
    const { user, users } = open('/users', auth);
    expect(await screen.findByText(/ops@wolfari.local đang đăng nhập/)).toBeVisible();
    expect(users).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByLabelText('Mật khẩu')).toBeVisible();
  });

  it('says so when the session ends on its own', async () => {
    session.set({ accessToken: 'token', sessionId: 's1' });
    open('/', createMockAuthRepository());
    await screen.findByRole('navigation', { name: 'Mục quản trị' });
    act(() => session.clear());
    expect(await screen.findByText(/Phiên đăng nhập đã hết hạn/)).toBeVisible();
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
  });

  it('never leaves this site after signing in', () => {
    expect(safeNext('/trips?q=a')).toBe('/trips?q=a');
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example'])
      expect(safeNext(bad)).toBe('/');
  });
});
