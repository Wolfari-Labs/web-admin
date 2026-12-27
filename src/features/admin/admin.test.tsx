import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/app/app';
import { ApiError } from '@/lib/api/client';
import { createMockAuthRepository, MOCK_USER } from '@/features/auth/auth-repository.mock';
import { failedWork } from './failed-work';
import { createMockAdminRepository } from './admin-repository.mock';
import { createApiAdminRepository, type AdminRepository } from './admin-repository';

const LONG = { timeout: 15_000 };
const REASON = 'Nhiều người báo cáo lừa đảo';

function open(
  path: string,
  admin: AdminRepository = createMockAdminRepository(),
  role: 'USER' | 'ADMIN' = 'ADMIN',
) {
  window.history.pushState({}, '', path);
  const auth = createMockAuthRepository();
  render(
    <App
      repositories={{
        auth: { ...auth, restore: async () => ({ ...MOCK_USER, system_role: role }) },
        admin,
      }}
    />,
  );
  return userEvent.setup();
}
afterEach(() => vi.unstubAllGlobals());

describe('admin API repository', () => {
  it('sends the reason in the body, and the shown version only where the server needs it', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ data: { items: [], next_cursor: null } })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const admin = createApiAdminRepository();
    const user = { id: 'id-1', version: 4 };
    await admin.users({ q: 'gia bảo', status: 'LOCKED' }, 'next');
    await admin.act({ user, action: 'lock', reason: REASON });
    await admin.act({ user, action: 'revoke-sessions', reason: REASON });
    const calls = fetchMock.mock.calls.map(([url, init]) => [String(url), init?.body]);
    expect(calls).toEqual([
      ['/api/v1/admin/users?q=gia+b%E1%BA%A3o&status=LOCKED&cursor=next', undefined],
      ['/api/v1/admin/users/id-1/lock', JSON.stringify({ reason: REASON, expected_version: 4 })],
      ['/api/v1/admin/users/id-1/revoke-sessions', JSON.stringify({ reason: REASON })],
    ]);

    fetchMock.mockClear();
    await admin.restart({ kind: 'job', id: 'job-1', reason: REASON });
    await admin.payments({ state: 'WAITING_HOLDER' });
    await admin.users({ role: 'ADMIN', verified: false });
    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), init?.body])).toEqual([
      ['/api/v1/admin/jobs/job-1/retry', JSON.stringify({ reason: REASON })],
      ['/api/v1/admin/payments?state=WAITING_HOLDER', undefined],
      ['/api/v1/admin/users?role=ADMIN&verified=false', undefined],
    ]);
  });
});

describe('admin console', () => {
  it('copies email in the list and exposes the user ID only in account detail', async () => {
    const admin = createMockAdminRepository();
    const [account] = (await admin.users({ q: 'giabao@' })).items;
    const user = open('/users', admin);
    const email = 'Sao chép email ' + account!.email;
    const id = 'Sao chép ID người dùng ' + account!.id;
    await user.click(await screen.findByRole('button', { name: email }, LONG));
    expect(await navigator.clipboard.readText()).toBe(account!.email);
    expect(screen.queryByRole('button', { name: id })).toBeNull();
    await user.click(screen.getByRole('link', { name: account!.full_name }));
    await user.click(await screen.findByRole('button', { name: id }, LONG));
    expect(await navigator.clipboard.readText()).toBe(account!.id);
    await user.click(screen.getByRole('button', { name: email }));
    expect(await navigator.clipboard.readText()).toBe(account!.email);
  });
  it('warns from 80 percent and marks 90 percent critical', async () => {
    const admin = createMockAdminRepository();
    const health = await admin.health();
    vi.spyOn(admin, 'health').mockResolvedValue({
      ...health,
      metrics: { ...health.metrics!, cpu: 79.9, ram: 80, disk: 90 },
    });
    open('/health', admin);
    expect((await screen.findByText('CPU', undefined, LONG)).parentElement).not.toHaveTextContent(
      'Cảnh báo',
    );
    expect(screen.getByText('RAM').parentElement).toHaveTextContent('Cảnh báo');
    expect(screen.getByText('Ổ đĩa').parentElement).toHaveTextContent('Nguy cấp');
  });

  it('copies the full transaction reference when clicked', async () => {
    const user = open('/payments', createMockAdminRepository());
    const code = (await screen.findAllByRole('button', { name: /^FT2635/ }, LONG))[0]!;
    await user.click(code);
    expect(await navigator.clipboard.readText()).toBe(code.textContent);
  });

  it('opens the overview from the header title with another page in history', async () => {
    const user = open('/users?status=LOCKED');
    await user.click(await screen.findByRole('link', { name: 'Nhật ký' }, LONG));
    await screen.findByRole('heading', { name: 'Nhật ký' }, LONG);
    await user.click(screen.getByRole('link', { name: 'Quản trị hệ thống' }));
    await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent('Tổng quan'), LONG);
    expect(window.location.pathname + window.location.search).toBe('/');
  });

  it('links the header title to the overview from a directly opened user detail', async () => {
    const admin = createMockAdminRepository();
    const [account] = (await admin.users({ q: 'ngoclan' })).items;
    const user = open(`/users/${account!.id}`, admin);
    const overviewLink = await screen.findByRole('link', { name: 'Quản trị hệ thống' }, LONG);
    expect(overviewLink).toHaveAttribute('href', '/');
    await user.click(overviewLink);
    await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent('Tổng quan'), LONG);
    expect(window.location.pathname).toBe('/');
  });

  it('AD-02 shows an ordinary account nothing and asks the server for nothing', async () => {
    const admin = createMockAdminRepository();
    const users = vi.spyOn(admin, 'users');
    open('/users', admin, 'USER');
    expect(
      await screen.findByRole('heading', { name: 'Tài khoản này không có quyền quản trị' }, LONG),
    ).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Mục quản trị' })).not.toBeInTheDocument();
    expect(users).not.toHaveBeenCalled();
  });

  it('AD-16 shows a service that is down or unchecked without hiding the rest', async () => {
    const user = open('/');
    expect(await screen.findByText('Automation: Không phản hồi', undefined, LONG)).toBeVisible();
    expect(screen.getByText('Travel: Chưa kiểm tra được')).toBeVisible();
    await user.click(screen.getByRole('link', { name: /Tài khoản đang khoá\s*1/ }));
    const table = await screen.findByRole('table', { name: 'Người dùng' }, LONG);
    expect(within(table).getByRole('link', { name: 'Trịnh Quốc Việt' })).toBeVisible();
    expect(window.location.search).toBe('?status=LOCKED');
    expect(screen.queryByRole('link', { name: 'Đỗ Gia Bảo' })).not.toBeInTheDocument();
  });

  it('finds an account, locks it with a reason by keyboard and records it', async () => {
    const user = open('/users');
    const table = await screen.findByRole('table', { name: 'Người dùng' }, LONG);
    expect(within(table).getAllByRole('row')).toHaveLength(21);
    await user.click(screen.getByRole('button', { name: 'Tải thêm' }));
    expect(await screen.findByText('Đang hiện 30 dòng')).toBeVisible();
    await user.type(screen.getByRole('searchbox'), 'gia bao');
    await waitFor(() => expect(window.location.search).toBe('?q=gia+bao'));
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(2));
    await user.click(screen.getByRole('link', { name: 'Đỗ Gia Bảo' }));

    const lock = await screen.findByRole('button', { name: 'Khoá tài khoản' }, LONG);
    lock.focus();
    await user.keyboard('{Enter}');
    let dialog = await screen.findByRole('dialog', { name: 'Khoá tài khoản Đỗ Gia Bảo?' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(lock).toHaveFocus();

    await user.keyboard('{Enter}');
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Vai trò trưởng nhóm, người giữ quỹ/)).toBeVisible();
    expect(await within(dialog).findByText('Đang làm trưởng nhóm 2 chuyến đang mở.')).toBeVisible();
    expect(within(dialog).getByText('Đang giữ 1 quỹ chưa đóng.')).toBeVisible();
    const reason = within(dialog).getByRole('textbox', { name: 'Lý do' });
    await user.type(reason, 'ngắn');
    await user.click(within(dialog).getByRole('button', { name: 'Khoá tài khoản' }));
    expect(reason).toHaveAccessibleDescription(/Nhập lý do từ 10 đến 500 ký tự/);
    await user.clear(reason);
    await user.type(reason, REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Khoá tài khoản' }));
    expect(await screen.findByText('Đã khoá tài khoản Đỗ Gia Bảo.')).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Mở khoá' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Đăng xuất mọi thiết bị' })).toBeNull();
    const history = await screen.findByRole('table', { name: 'Nhật ký' });
    expect(within(history).getByText(REASON)).toBeVisible();
  });

  it('AD-07 closes on a conflict and shows the account as it is now', async () => {
    const admin = createMockAdminRepository();
    const [target] = (await admin.users({ q: 'ngoclan' })).items;
    const user = open(`/users/${target!.id}`, admin);
    await user.click(await screen.findByRole('button', { name: 'Khoá tài khoản' }, LONG));
    await admin.act({ user: target!, action: 'lock', reason: 'Người khác khoá trước' });
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Khoá tài khoản' }));
    expect(await screen.findByText(/Tài khoản vừa được thay đổi/)).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Mở khoá' })).toBeVisible();
    expect(dialog).not.toBeInTheDocument();
  });

  it('revokes just the selected device and preserves the other session', async () => {
    const admin = createMockAdminRepository();
    const [account] = (await admin.users({ q: 'giabao@' })).items;
    const user = open('/users/' + account!.id, admin);
    const buttons = await screen.findAllByRole('button', { name: 'Thu hồi phiên' }, LONG);
    expect(buttons).toHaveLength(2);
    await user.click(buttons[0]!);
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox'), REASON);
    await user.click(dialog.getByRole('button', { name: 'Thu hồi phiên' }));
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Thu hồi phiên' })).toHaveLength(1),
    );
    expect(screen.getByText('Safari / iOS')).toBeVisible();
    expect((await admin.user(account!.id)).active_sessions).toBe(1);
  });

  it('AD-06 offers no action on an administrator; other failures keep the typed reason', async () => {
    const admin = createMockAdminRepository();
    const [operator] = (await admin.users({ q: 'ops@' })).items;
    const user = open(`/users/${operator!.id}`, admin);
    expect(await screen.findByText(/chỉ thay đổi được bằng lệnh/, undefined, LONG)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Khoá tài khoản' })).not.toBeInTheDocument();

    vi.spyOn(admin, 'act').mockRejectedValue(
      new ApiError({ status: 503, code: 'SERVICE_UNAVAILABLE' }),
    );
    await user.click(screen.getByRole('link', { name: 'Danh sách người dùng' }));
    await user.click(await screen.findByRole('link', { name: 'Hoàng Mai Chi' }, LONG));
    await user.click(await screen.findByRole('button', { name: 'Đăng xuất mọi thiết bị' }, LONG));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Đăng xuất mọi thiết bị' }));
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    expect(within(dialog).getByRole('textbox')).toHaveValue(REASON);
  });

  it('AD-09 says a count could not be read instead of showing zero', async () => {
    const admin = createMockAdminRepository();
    vi.spyOn(admin, 'impact').mockResolvedValue({ owned_trips: 0, held_funds: null });
    const [target] = (await admin.users({ q: 'maichi' })).items;
    const user = open(`/users/${target!.id}`, admin);
    await user.click(await screen.findByRole('button', { name: 'Khoá tài khoản' }, LONG));
    expect(await screen.findByText('Không lấy được số quỹ họ giữ.')).toBeVisible();
    expect(screen.getByText('Đang làm trưởng nhóm 0 chuyến đang mở.')).toBeVisible();
  });

  it('AD-10/11 opens trip data only after a reason, hides it again and lists the view', async () => {
    const admin = createMockAdminRepository();
    const supportView = vi.spyOn(admin, 'supportView');
    const user = open('/trips', admin);
    await user.type(await screen.findByRole('searchbox', undefined, LONG), 'da lat');
    await waitFor(() => expect(window.location.search).toBe('?q=da+lat'));
    await user.click(await screen.findByRole('link', { name: 'Đà Lạt cuối năm' }));

    const button = await screen.findByRole('button', { name: 'Xem quỹ' }, LONG);
    expect(screen.queryByText(/1\.500\.000/)).not.toBeInTheDocument();
    await user.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Xem quỹ' });
    await user.click(within(dialog).getByRole('button', { name: 'Mở dữ liệu' }));
    expect(supportView).not.toHaveBeenCalled();
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Mở dữ liệu' }));
    expect(await screen.findByRole('heading', { name: 'Xem hỗ trợ: Quỹ' })).toBeVisible();
    expect(screen.getByText('VCB ••••4556')).toBeVisible();
    expect(screen.getAllByText(/1\.500\.000/).length).toBeGreaterThan(0);
    expect(supportView).toHaveBeenCalledTimes(1);
    expect(window.location.href).not.toContain('reason');
    await user.click(screen.getByRole('button', { name: 'Ẩn dữ liệu' }));
    expect(screen.queryByText('VCB ••••4556')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Nhật ký' }));
    await user.click(await screen.findByRole('combobox', { name: 'Loại nhật ký' }, LONG));
    await user.click(await screen.findByRole('option', { name: 'Quỹ' }));
    expect(await screen.findByText(REASON)).toBeVisible();
    // Only what this log records can be chosen.
    await user.click(screen.getByRole('combobox', { name: 'Thao tác' }));
    expect(await screen.findByRole('option', { name: 'Xem hỗ trợ' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Khoá tài khoản' })).not.toBeInTheDocument();
  });

  it('keeps the typed reason when a support view fails and offers no fund view without a fund', async () => {
    const admin = createMockAdminRepository();
    const { items } = await admin.trips({});
    const user = open(`/trips/${items[1]!.id}`, admin);
    expect(await screen.findByText('Không lấy được', undefined, LONG)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Xem quỹ' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Mở dữ liệu' }));
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    expect(within(dialog).getByRole('textbox')).toHaveValue(REASON);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('link', { name: 'Danh sách chuyến đi' }));
    await user.click(await screen.findByRole('link', { name: 'Huế – Hội An' }, LONG));
    expect(await screen.findByText('Chưa có quỹ', undefined, LONG)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Xem quỹ' })).not.toBeInTheDocument();
  });

  it('shows missing storage as unavailable and preserves zero errors', async () => {
    const admin = createMockAdminRepository();
    const health = await admin.health();
    vi.spyOn(admin, 'health').mockResolvedValue({
      ...health,
      metrics: { ...health.metrics!, minio: null, error_rate: 0 },
    });
    open('/health', admin);
    expect(await screen.findByText('MinIO', undefined, LONG)).toBeVisible();
    expect(screen.getByText('MinIO').parentElement).toHaveTextContent('Chưa có dữ liệu');
    expect(screen.getByText('Tỷ lệ lỗi HTTP 5xx').parentElement).toHaveTextContent('0%');
  });

  it('AD-13 leads from a failure count to a replay with a reason, and logs it once', async () => {
    const admin = createMockAdminRepository();
    const restart = vi.spyOn(admin, 'restart');
    const user = open('/health', admin);
    await user.click(
      await screen.findByRole('link', { name: 'Sự kiện của Finance: xem 1 việc lỗi' }, LONG),
    );
    await user.click(await screen.findByRole('button', { name: 'Phát lại' }, LONG));
    const dialog = await screen.findByRole('dialog', { name: 'Phát lại ContributionConfirmed?' });
    await user.click(within(dialog).getByRole('button', { name: 'Phát lại' }));
    expect(restart).not.toHaveBeenCalled();
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Phát lại' }));
    expect(await screen.findByText('Không có việc nào ở trạng thái này.')).toBeVisible();
    expect(restart).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: 'event', service: 'finance', reason: REASON }),
    );
    await user.click(screen.getByRole('link', { name: 'Nhật ký' }));
    await user.click(await screen.findByRole('combobox', { name: 'Loại nhật ký' }, LONG));
    await user.click(await screen.findByRole('option', { name: 'Quỹ' }));
    expect(await screen.findByText('Phát lại sự kiện')).toBeVisible();
    expect(screen.getByText('ContributionConfirmed')).toBeVisible();
  });

  it('shows what was meant for one account and runs a failed email again with a reason', async () => {
    const admin = createMockAdminRepository();
    const [account] = (await admin.users({ q: 'giabao' })).items;
    const restart = vi.spyOn(admin, 'restart');
    const user = open(`/users/${account!.id}`, admin);
    const table = await screen.findByRole('table', { name: 'Email, thông báo và lời nhắc' }, LONG);
    expect(within(table).getByRole('row', { name: /Lời mời vào chuyến.*Đã gửi/ })).toBeVisible();
    // Not sent because it was read already: no alarm and nothing to run again.
    const skipped = within(table).getByRole('row', { name: /Không cần làm nữa/ });
    expect(within(skipped).queryByRole('button')).not.toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: 'Chạy lại' }));
    const dialog = await screen.findByRole('dialog', { name: 'Chạy lại Email tài khoản?' });
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Chạy lại' }));
    expect(await within(table).findByText('Chưa chạy')).toBeVisible();
    expect(restart).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: 'job', reason: REASON }),
    );
    expect(within(table).queryByRole('button', { name: 'Chạy lại' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Nhật ký' }));
    const log = await screen.findByRole('table', { name: 'Nhật ký' }, LONG);
    expect(
      within(log).getByRole('row', { name: /Chạy lại tác vụ\s*Email tài khoản/ }),
    ).toBeVisible();
  });

  it('lists money without a fund, and hides the amount once a fund is known', async () => {
    const user = open('/health');
    await user.click(
      await screen.findByRole('link', { name: 'Tiền chưa ghi nhận: xem 2 việc lỗi' }, LONG),
    );
    const table = await screen.findByRole('table', { name: 'Tiền chưa ghi nhận' }, LONG);
    expect(within(table).getByRole('row', { name: /Mã đóng góp không tồn tại/ })).toHaveTextContent(
      /500\.000/,
    );
    const known = within(table).getByRole('row', { name: /Thanh toán đến muộn/ });
    expect(known).toHaveTextContent('Xem trong quỹ');
    expect(within(known).getByRole('link', { name: 'Mở chuyến đi' })).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Ai xử lý' }));
    await user.click(await screen.findByRole('option', { name: 'Chờ người giữ quỹ' }));
    expect(await screen.findByText('Sai số tiền')).toBeVisible();
    expect(window.location.search).toBe('?state=WAITING_HOLDER');
  });

  it('opens unverified accounts from the overview and filters administrators', async () => {
    const user = open('/');
    await user.click(await screen.findByRole('link', { name: /người chưa xác minh email/ }, LONG));
    const table = await screen.findByRole('table', { name: 'Người dùng' }, LONG);
    expect(window.location.search).toBe('?status=ACTIVE&verified=false');
    expect(within(table).queryByText('Đã xác minh')).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Lọc theo xác minh email' }));
    await user.click(await screen.findByRole('option', { name: 'Mọi email' }));
    await user.click(screen.getByRole('combobox', { name: 'Lọc theo vai trò' }));
    await user.click(await screen.findByRole('option', { name: 'Quản trị viên' }));
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(2));
    expect(within(table).getByRole('link', { name: 'Điều hành Wolfari' })).toBeVisible();
  });

  it('says so when an operation was already retried, and reloads the list', async () => {
    const admin = createMockAdminRepository();
    const [stuck] = (await admin.operations({})).items;
    const user = open('/work?view=operations', admin);
    await user.click(await screen.findByRole('button', { name: 'Thử lại' }, LONG));
    await admin.restart({ kind: 'operation', id: stuck!.operation_id, reason: REASON });
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(/đã được chạy lại/)).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Không có việc nào ở trạng thái này.')).toBeVisible();
  });

  it('shows the automatic schedule for pending events and keeps manual replay for failures', async () => {
    const admin = createMockAdminRepository();
    const [event] = (await admin.events({ service: 'trip', status: 'FAILED' })).items;
    const events = admin.events.bind(admin);
    vi.spyOn(admin, 'events').mockImplementation((filter, cursor, signal) =>
      filter.status === 'PENDING'
        ? Promise.resolve({
            items: [
              {
                ...event!,
                status: 'PENDING',
                next_attempt_at: '2026-01-08T20:05:00.000Z',
              },
            ],
            next_cursor: null,
          })
        : events(filter, cursor, signal),
    );

    const user = open('/work?view=events&service=trip&state=PENDING', admin);
    expect(
      await screen.findByText('Tự thử lại lúc 03:05 09/01/2026', undefined, LONG),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Phát lại' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await user.click(await screen.findByRole('option', { name: 'Bị lỗi' }));
    expect(await screen.findByText('Cần xử lý thủ công', undefined, LONG)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Phát lại' })).toBeVisible();
  });

  it('marks the open page in the menu, and opens failed work where something failed', async () => {
    const user = open('/trips', createMockAdminRepository());
    const menu = await screen.findByRole('navigation', { name: 'Mục quản trị' }, LONG);
    const trips = within(menu).getByRole('link', { name: 'Chuyến đi' });
    const work = within(menu).getByRole('link', { name: 'Việc lỗi' });
    expect(trips).toHaveAttribute('aria-current', 'page');
    expect(trips).toHaveClass('bg-white/16');
    expect(work).not.toHaveAttribute('aria-current');
    expect(work).not.toHaveClass('bg-white/16');
    await waitFor(() => expect(work).toHaveAccessibleDescription(/^Lỗi: \d+$/));
    await user.click(work);
    // Identity has no failed event in the sample data, Trip has one.
    expect(await screen.findByRole('button', { name: 'Phát lại' }, LONG)).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Dịch vụ' })).toHaveTextContent(/^Trip\b/);
    expect(work).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('button', { name: 'Thu gọn menu' }));
    expect(screen.getByRole('button', { name: 'Mở rộng menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(menu).getByRole('link', { name: 'Chuyến đi' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mở rộng menu' }));
  });

  it('draws the overview from real figures and says what could not be read', async () => {
    const admin = createMockAdminRepository();
    const overview = await admin.overview();
    vi.spyOn(admin, 'overview').mockResolvedValue({ ...overview, trips: null });
    vi.spyOn(admin, 'providers').mockResolvedValue({
      ...(await admin.providers()),
      automation: null,
    });
    const user = open('/', admin);
    const attention = await screen.findByRole('region', { name: /^Cần chú ý/ }, LONG);
    const issues = await within(attention).findAllByRole('link');
    // The outage comes first, names who feels it and leads to the page to act on.
    expect(issues[0]).toHaveAccessibleName(
      /Khẩn cấp\s*Automation không phản hồi.*Thông báo, nhắc việc/,
    );
    expect(issues[0]).toHaveAttribute('href', '/health');
    await user.click(within(attention).getByRole('button', { name: /^Xem thêm/ }));
    expect(
      within(attention).getByText(/Không đọc được: .*nhà cung cấp của Automation/),
    ).toBeVisible();
    expect(within(attention).getByRole('link', { name: /1 email chưa gửi được/ })).toHaveAttribute(
      'href',
      '/work?view=jobs&kind=EMAIL',
    );
    expect(
      screen.getByRole('link', { name: /Chuyến đi mới, 7 ngày\s*Không lấy được/ }),
    ).toBeVisible();
    const growth = screen.getByRole('region', { name: 'Tăng trưởng' });
    expect(await within(growth).findByRole('slider', { name: 'Chọn ngày' })).toHaveAttribute(
      'aria-valuetext',
      expect.stringMatching(/tài khoản mới$/),
    );
    await user.click(within(growth).getByRole('button', { name: 'Chuyến đi' }));
    expect(
      await within(growth).findByText(
        (_, element) =>
          element?.tagName === 'P' && /^\d+\s*chuyến đi mới\s*trong/.test(element.textContent),
      ),
    ).toBeVisible();
    expect(await screen.findByRole('meter', { name: 'Tìm địa điểm' })).toHaveAttribute(
      'aria-valuenow',
      '960',
    );
    expect(screen.getByText('Không lấy được nhà cung cấp của Automation.')).toBeVisible();
  });

  it('still shows what is wrong when the account figures cannot be read', async () => {
    const admin = createMockAdminRepository();
    const health = await admin.health();
    vi.spyOn(admin, 'health').mockResolvedValue(health);
    vi.spyOn(admin, 'overview').mockRejectedValue(new Error('identity is down'));
    open('/', admin);
    const attention = await screen.findByRole('region', { name: /^Cần chú ý/ }, LONG);
    expect(await within(attention).findByText('Automation không phản hồi')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Automation không phản hồi',
    );
  });

  it('hides a part of the overview, remembers it and brings it back', async () => {
    const user = open('/');
    const services = () => screen.queryByRole('region', { name: 'Dịch vụ' });
    await waitFor(() => expect(services()).toBeVisible(), LONG);
    await user.click(screen.getByRole('button', { name: 'Tuỳ chỉnh' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Dịch vụ' }));
    expect(localStorage.getItem('wolfari.admin.overview.hidden')).toBe('["services"]');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(services()).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Tuỳ chỉnh' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Hiện lại tất cả' }));
    await waitFor(() => expect(services()).toBeVisible());
  });

  it('lists the newest actions and names a log that did not answer', async () => {
    const admin = createMockAdminRepository();
    const audit = admin.audit.bind(admin);
    vi.spyOn(admin, 'audit').mockImplementation(async (filter, cursor) => ({
      ...(await audit(filter, cursor)),
      unavailable: ['finance'],
    }));
    const user = open('/', admin);
    const recent = await screen.findByRole('region', { name: 'Thao tác gần đây' }, LONG);
    expect(await within(recent).findByText('Khoá tài khoản')).toBeVisible();
    expect(within(recent).getByRole('link', { name: 'Trịnh Quốc Việt' })).toBeVisible();
    expect(within(recent).getByText('Không lấy được nhật ký: Quỹ.')).toBeVisible();
    await user.click(within(recent).getByRole('link', { name: 'Xem nhật ký' }));
    expect(await screen.findByRole('combobox', { name: 'Loại nhật ký' }, LONG)).toHaveTextContent(
      'Mọi nhật ký',
    );
    expect(await screen.findByText('Không lấy được nhật ký: Quỹ.')).toBeVisible();
  });

  it('AD-16 marks work that could not be read, never as zero', async () => {
    const admin = createMockAdminRepository();
    const health = await admin.health();
    expect(failedWork(health)).toBe(4);
    expect(failedWork({ ...health, jobs: null })).toBeNull();
    vi.spyOn(admin, 'health').mockResolvedValue({
      ...health,
      events: { ...health.events, finance: null },
      jobs: null,
    });
    open('/health', admin);
    const table = await screen.findByRole('table', { name: 'Việc đang chờ và bị lỗi' }, LONG);
    expect(within(table).getAllByText('Không lấy được')).toHaveLength(5);
    expect(within(table).getByRole('row', { name: /Sự kiện của Identity 1 0/ })).toBeVisible();
  });

  it('AD-15 switches a provider off with a reason, sending only the known fields', async () => {
    const admin = createMockAdminRepository();
    const setProvider = vi.spyOn(admin, 'setProvider');
    const user = open('/providers', admin);
    await user.click(await screen.findByRole('button', { name: 'Tắt: Thời tiết' }, LONG));
    const dialog = await screen.findByRole('dialog', { name: 'Tắt Thời tiết?' });
    expect(within(dialog).getByText(/Dự báo đã lưu vẫn hiện/)).toBeVisible();
    await user.type(within(dialog).getByRole('textbox'), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Tắt' }));
    expect(await screen.findByRole('button', { name: 'Bật: Thời tiết' })).toBeVisible();
    expect(setProvider).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ service: 'travel', enabled: false, dailyLimit: 9000 }),
    );

    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ data: {} })));
    vi.stubGlobal('fetch', fetchMock);
    const [change] = setProvider.mock.calls[0] ?? [];
    if (change) await createApiAdminRepository().setProvider(change);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect([url, init?.method, init?.body]).toEqual([
      '/api/v1/admin/configs/travel/WEATHER',
      'PUT',
      JSON.stringify({
        config_key: 'OPEN_METEO',
        enabled: false,
        config: { daily_limit: 9000 },
        expected_version: 1,
        reason: REASON,
      }),
    ]);
  });

  it('refuses a limit above the maximum before sending anything', async () => {
    const admin = createMockAdminRepository();
    const setProvider = vi.spyOn(admin, 'setProvider');
    const user = open('/providers', admin);
    await user.click(
      await screen.findByRole('button', { name: 'Đổi hạn mức: Tìm địa điểm' }, LONG),
    );
    const dialog = await screen.findByRole('dialog');
    const limit = within(dialog).getByLabelText('Số lượt gọi mỗi ngày');
    await user.clear(limit);
    await user.type(limit, '1001');
    await user.type(within(dialog).getByLabelText(/Lý do/), REASON);
    await user.click(within(dialog).getByRole('button', { name: 'Lưu hạn mức' }));
    expect(await within(dialog).findByText('Nhập số nguyên từ 1 đến 1000.')).toBeVisible();
    expect(setProvider).not.toHaveBeenCalled();
    await user.clear(limit);
    await user.type(limit, '500');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu hạn mức' }));
    expect(await screen.findByText('960 / 500')).toBeVisible();
  });

  it('AD-17 prints hostile text as text and keeps log filters in the URL', async () => {
    const admin = createMockAdminRepository();
    const [target] = (await admin.users({ q: 'ngoclan' })).items;
    const hostile = '<img src=x onerror=alert(1)>';
    await admin.act({ user: target!, action: 'revoke-sessions', reason: hostile });
    const user = open('/audit', admin);
    expect(await screen.findByText(hostile, undefined, LONG)).toBeVisible();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    await user.click(screen.getByRole('combobox', { name: 'Thao tác' }));
    await user.click(await screen.findByRole('option', { name: 'Khoá tài khoản' }));
    await waitFor(() => expect(screen.queryByText(hostile)).not.toBeInTheDocument());
    expect(window.location.search).toBe('?action=USER_LOCKED');
    expect(screen.getByRole('link', { name: 'Trịnh Quốc Việt' })).toBeVisible();
  });

  it('searches older audit entries by actor or target with the same field', async () => {
    const admin = createMockAdminRepository();
    const [target] = (await admin.users({ q: 'ngoclan' })).items;
    await admin.act({ user: target!, action: 'revoke-sessions', reason: REASON });
    const [entry] = (await admin.audit({ target_id: target!.id })).items;
    const acting = {
      ...entry!,
      id: `${entry!.id}-acting`,
      actor: { type: 'USER' as const, id: target!.id, name: target!.full_name },
      target: { type: 'USER', id: 'other-id', name: 'Tài khoản khác' },
      reason: 'Người dùng thực hiện thao tác này',
      correlation_id: null,
    };
    const other = {
      ...acting,
      id: `${entry!.id}-other`,
      actor: entry!.actor,
      reason: 'Dòng không khớp',
    };
    const read = admin.audit.bind(admin);
    vi.spyOn(admin, 'audit').mockImplementation((filter, cursor, signal) => {
      if (filter.limit !== 100) return read(filter, cursor, signal);
      return Promise.resolve(
        cursor === 'older'
          ? { items: [entry!, acting], next_cursor: null, unavailable: [] }
          : { items: [other], next_cursor: 'older', unavailable: [] },
      );
    });

    const user = open('/audit', admin);
    await user.type(await screen.findByRole('searchbox', undefined, LONG), target!.email);
    await user.click(await screen.findByRole('button', { name: 'Tìm trong nhật ký cũ hơn' }));
    expect(new URLSearchParams(window.location.search).get('q')).toBe(target!.email);
    expect(await screen.findByText(acting.reason)).toBeVisible();
    expect(screen.queryByText(other.reason)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: acting.reason })).not.toBeInTheDocument();

    const row = await screen.findByRole('row', { name: new RegExp(REASON) });
    expect(within(row).queryByText(/Mã đối chiếu:/)).not.toBeInTheDocument();
    const reason = within(row).getByRole('button', { name: REASON });
    await user.hover(reason);
    const reference = entry!.correlation_id!;
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      `Nhấn để sao chép mã đối chiếu: ${reference.slice(0, 8)}…${reference.slice(-8)}`,
    );
    await user.click(reason);
    expect(await navigator.clipboard.readText()).toBe(reference);
  });
});
