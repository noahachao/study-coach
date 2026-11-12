import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getAppConfig: vi.fn((): Record<string, unknown> => ({
        aiProvider: 'gemini',
        figureReview: false,
        markedQuestionOnly: false,
        timeZone: 'Asia/Shanghai',
    })),
    updateAppConfig: vi.fn((config: Record<string, unknown>) => ({ aiProvider: 'gemini', ...config })),
    getServerSession: vi.fn(),
    userFindUnique: vi.fn(),
}));

vi.mock('@/lib/config', () => ({
    getAppConfig: mocks.getAppConfig,
    updateAppConfig: mocks.updateAppConfig,
}));
vi.mock('@/lib/eula/server', () => ({ isEulaPending: () => false }));
vi.mock('next-auth', () => ({ getServerSession: mocks.getServerSession }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: mocks.userFindUnique } } }));

import { GET, POST } from '@/app/api/settings/route';

const adminSession = { user: { id: 'admin-1', email: 'admin@localhost', role: 'admin' }, expires: '2099-01-01' };
const adminDbUser = { id: 'admin-1', email: 'admin@localhost', name: 'Admin', role: 'admin' };

function post(body: unknown) {
    return POST(new Request('http://localhost/api/settings', { method: 'POST', body: JSON.stringify(body) }));
}

describe('/api/settings markedQuestionOnly', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getServerSession.mockResolvedValue(adminSession);
        mocks.userFindUnique.mockResolvedValue(adminDbUser);
        mocks.getAppConfig.mockReturnValue({ aiProvider: 'gemini', figureReview: false, markedQuestionOnly: false, timeZone: 'Asia/Shanghai' } as never);
        mocks.updateAppConfig.mockImplementation((config: Record<string, unknown>) => ({ aiProvider: 'gemini', ...config }));
    });

    it('管理员 GET 能读到默认关闭状态', async () => {
        const response = await GET();

        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toMatchObject({ markedQuestionOnly: false });
    });

    it('管理员可以开启圈题分题', async () => {
        const response = await post({ markedQuestionOnly: true });

        expect(response.status).toBe(200);
        expect(mocks.updateAppConfig).toHaveBeenCalledWith(expect.objectContaining({ markedQuestionOnly: true }));
        await expect(response.json()).resolves.toMatchObject({ markedQuestionOnly: true });
    });

    it('非布尔值返回 400 且不写配置', async () => {
        const response = await post({ markedQuestionOnly: 'yes' });

        expect(response.status).toBe(400);
        expect(mocks.updateAppConfig).not.toHaveBeenCalled();
    });

    it('普通用户 GET 能看到开关状态但不返回敏感配置', async () => {
        mocks.getServerSession.mockResolvedValue({ user: { id: 'user-1', email: 'user@localhost', role: 'user' }, expires: '2099-01-01' });
        mocks.userFindUnique.mockResolvedValue({ id: 'user-1', email: 'user@localhost', name: 'User', role: 'user' });
        mocks.getAppConfig.mockReturnValue({ aiProvider: 'gemini', figureReview: false, markedQuestionOnly: true, timeZone: 'Asia/Shanghai', apiKeys: { openai: 'secret' } } as never);

        const response = await GET();
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body).toMatchObject({ markedQuestionOnly: true });
        expect(body).not.toHaveProperty('apiKeys');
    });
});
