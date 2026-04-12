import type { PrismaClient } from '@prisma/client';
import { AuthFailureResponse } from '@src/core/ApiResponse';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/auth.dao');
jest.mock('@src/helpers/generateCode');
jest.mock('@src/helpers/generateToken');
jest.mock('@src/helpers/queryBuilder', () => ({
    __esModule: true,
    createQueryBuilder: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const { findUserByEmail } = require('@src/daos/auth.dao');
const { compareCode } = require('@src/helpers/generateCode');
const {
    generateAccessToken,
    generateRefreshToken,
} = require('@src/helpers/generateToken');
const authService = require('@src/services/auth.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử chức năng đăng nhập - service', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    it('nên đăng nhập thành công khi email và mật khẩu chính xác', async () => {
        // TC_DN_SV_001
        const mockUser = {
            id: 'user-1',
            email: 'haihuy9a@gmail.com',
            password: 'hashed-password',
            username: 'haihuy9a',
            role: { name: 'patient' },
        };

        (findUserByEmail as jest.Mock).mockResolvedValue(mockUser);
        (compareCode as jest.Mock).mockResolvedValue(true);
        (generateAccessToken as jest.Mock).mockReturnValue('access-token');
        (generateRefreshToken as jest.Mock).mockReturnValue('refresh-token');

        const result = await authService.loginByEmailPassword({
            email: 'haihuy9a@gmail.com',
            password: '123456',
        });

        expect(result.accessToken).toBe('access-token');
        expect(result.refreshToken).toBe('refresh-token');
        expect(result.user.email).toBe('haihuy9a@gmail.com');
        expect(prismaMock.authentication.update).toHaveBeenCalledWith({
            where: {
                userId: 'user-1',
            },
            data: {
                lastLogin: expect.any(Date),
            },
        });
    });

    it('nên báo lỗi khi không tìm thấy email', async () => {
        // TC_DN_SV_003
        (findUserByEmail as jest.Mock).mockResolvedValue(null);

        await expect(
            authService.loginByEmailPassword({
                email: 'khongtontai@gmail.com',
                password: '123456',
            })
        ).rejects.toBeInstanceOf(AuthFailureResponse);
    });

    it('nên báo lỗi khi mật khẩu không chính xác', async () => {
        // TC_DN_SV_004
        const mockUser = {
            id: 'user-1',
            email: 'haihuy9a@gmail.com',
            password: 'hashed-password',
            username: 'haihuy9a',
            role: { name: 'patient' },
        };
        (findUserByEmail as jest.Mock).mockResolvedValue(mockUser);
        (compareCode as jest.Mock).mockResolvedValue(false);

        await expect(
            authService.loginByEmailPassword({
                email: 'haihuy9a@gmail.com',
                password: 'sai-mat-khau',
            })
        ).rejects.toBeInstanceOf(AuthFailureResponse);
    });

    it('kỳ vọng nghiệp vụ: nên từ chối đăng nhập khi tài khoản chưa xác thực', async () => {
        // TC_DN_SV_005
        const mockUserChuaXacThuc = {
            id: 'user-unverified',
            email: 'haihuy8a@gmail.com',
            password: 'hashed-password',
            username: 'haihuy8a',
            role: { name: 'patient' },
            authentication: { isVerified: false },
        };

        (findUserByEmail as jest.Mock).mockResolvedValue(mockUserChuaXacThuc);
        (compareCode as jest.Mock).mockResolvedValue(true);
        (generateAccessToken as jest.Mock).mockReturnValue('access-token');
        (generateRefreshToken as jest.Mock).mockReturnValue('refresh-token');

        await expect(
            authService.loginByEmailPassword({
                email: 'haihuy8a@gmail.com',
                password: '123456',
            })
        ).rejects.toBeInstanceOf(AuthFailureResponse);
    });
});
