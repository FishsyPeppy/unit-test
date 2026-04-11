import authService from '@src/services/auth.service';
import prisma from '@src/config/prisma';
import otpService from '@src/services/otp.service';
import roleService from '@src/daos/role.dao';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { compareCode, hashCode } from '@src/helpers/generateCode';
import { generateIdForModel } from '@src/helpers/generateId';
import { createQueryBuilder } from '@src/helpers/queryBuilder';
import { findUserByEmail } from '@src/daos/auth.dao';
import { generateAccessToken, generateRefreshToken } from '@src/helpers/generateToken';
import jwt from 'jsonwebtoken';
import { CustomError, ValidationError } from '@src/core/Error';

// BƯỚC 1: Mock tất cả các phụ thuộc
jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/services/otp.service');
jest.mock('@src/daos/role.dao');
jest.mock('@src/daos/auth.dao');
jest.mock('@src/helpers/generateCode');
jest.mock('@src/helpers/generateId');
jest.mock('@src/helpers/queryBuilder');
jest.mock('@src/helpers/generateToken');
jest.mock('jsonwebtoken');

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('AuthService Unit Tests', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('registerPatient', () => {
        const mockRegisterData = {
            email: 'test@example.com',
            password: 'password123',
            username: 'testuser',
            gender: 'male' as const,
            birthday: '1990-01-01',
            name: { firstName: 'John', lastName: 'Doe' },
            address: { detail: '123 St', ward: 'Ward 1', city: 'HCM', country: 'VN' }
        };

        it('nên đăng ký thành công khi dữ liệu hợp lệ', async () => {
            // Setup Mocks
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null)
            });
            (hashCode as jest.Mock).mockResolvedValue('hashed_password');
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({ id: 1, prefix: 'BN' });
            (generateIdForModel as jest.Mock).mockResolvedValue('BN001');
            (otpService.createAndSend as jest.Mock).mockResolvedValue({ success: true });

            // Mock transaction
            const mockUser = { id: 'u1', email: 'test@example.com' };
            prismaMock.$transaction.mockImplementation(async (callback) => {
                return callback(prismaMock);
            });
            prismaMock.address.create.mockResolvedValue({ id: 'a1' } as any);
            prismaMock.user.create.mockResolvedValue(mockUser as any);
            prismaMock.patient.create.mockResolvedValue({ id: 'p1' } as any);

            const result = await authService.registerPatient(mockRegisterData as any);

            expect(result.data.user.id).toBe('u1');
            expect(prismaMock.user.create).toHaveBeenCalled();
            expect(otpService.createAndSend).toHaveBeenCalled();
        });

        it('nên ném lỗi nếu email đã tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'existing' })
            });

            await expect(authService.registerPatient(mockRegisterData as any))
                .rejects
                .toThrow(ValidationError);
        });
    });

    describe('loginByEmailPassword', () => {
        it('nên đăng nhập thành công và trả về token', async () => {
            const mockUser = {
                id: 'u1',
                email: 'test@example.com',
                password: 'hashed_password',
                username: 'testuser',
                role: { name: 'patient' }
            };

            (findUserByEmail as jest.Mock).mockResolvedValue(mockUser);
            (compareCode as jest.Mock).mockResolvedValue(true);
            (generateAccessToken as jest.Mock).mockReturnValue('access_v1');
            (generateRefreshToken as jest.Mock).mockReturnValue('refresh_v1');

            const result = await authService.loginByEmailPassword({
                email: 'test@example.com',
                password: 'password123'
            });

            expect(result.accessToken).toBe('access_v1');
            expect(result.user.id).toBe('u1');
            expect(prismaMock.authentication.update).toHaveBeenCalled();
        });

        it('nên báo lỗi nếu sai mật khẩu', async () => {
            const mockUser = { password: 'hashed' };
            (findUserByEmail as jest.Mock).mockResolvedValue(mockUser);
            (compareCode as jest.Mock).mockImplementation(() => Promise.resolve(false));

            await expect(authService.loginByEmailPassword({ email: 'a@b.com', password: '1' }))
                .rejects.toBeDefined();
        });
    });

    describe('verifyRegistrationOTP', () => {
        it('nên xác thực thành công và cập nhật trạng thái verified', async () => {
            (otpService.verify as jest.Mock).mockResolvedValue({ success: true });
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1' });

            const result = await authService.verifyRegistrationOTP('test@example.com', '123456');

            expect(prismaMock.authentication.update).toHaveBeenCalledWith(expect.objectContaining({
                data: { isVerified: true }
            }));
        });

        it('nên báo lỗi nếu mã OTP không hợp lệ', async () => {
            (otpService.verify as jest.Mock).mockResolvedValue({ success: false, message: 'Invalid OTP' });

            await expect(authService.verifyRegistrationOTP('test@example.com', '000000'))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('resendRegistrationOTP', () => {
        const email = 'test@example.com';

        it('nên gửi lại OTP thành công nếu user tồn tại và chưa verified', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            prismaMock.authentication.findUnique.mockResolvedValue({ isVerified: false } as any);
            (otpService.resend as jest.Mock).mockResolvedValue({ success: true, time: 60 });

            const result = await authService.resendRegistrationOTP(email);

            expect(result.success).toBe(true);
            expect(otpService.resend).toHaveBeenCalled();
        });

        it('nên báo lỗi nếu tài khoản đã được xác thực', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            prismaMock.authentication.findUnique.mockResolvedValue({ isVerified: true } as any);

            await expect(authService.resendRegistrationOTP(email))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('refreshToken', () => {
        it('nên tạo access token mới nếu refresh token hợp lệ', async () => {
            (jwt.verify as jest.Mock).mockReturnValue({ email: 'test@example.com' });
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'u1',
                email: 'test@example.com',
                username: 'test',
                role: { name: 'patient' }
            });
            (generateAccessToken as jest.Mock).mockReturnValue('new_access_token');

            const result = await authService.refreshToken('valid_refresh_token');

            expect(result.accessToken).toBe('new_access_token');
        });
    });

    describe('ForgotPassword Flow', () => {
        const email = 'test@example.com';

        it('requestForgotPassword: nên gửi OTP nếu email tồn tại', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            (otpService.createAndSend as jest.Mock).mockResolvedValue({ success: true, time: 300 });

            const result = await authService.requestForgotPassword(email);

            expect(result.success).toBe(true);
            expect(otpService.createAndSend).toHaveBeenCalledWith(email, 'FORGOT_PASSWORD', 'u1', expect.any(String));
        });

        it('verifyForgotPasswordOTP: nên xác nhận thành công nếu OTP đúng', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            (otpService.verify as jest.Mock).mockResolvedValue({ success: true });

            const result = await authService.verifyForgotPasswordOTP(email, '123456');

            expect(result.message).toContain('thành công');
        });

        it('resetPassword: nên đổi mật khẩu nếu OTP đã được xác thực gần đây', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            // Mock prisma findFirst for recent verified OTP
            prismaMock.verificationCode.findFirst.mockResolvedValue({ id: 'v1' } as any);
            (hashCode as jest.Mock).mockResolvedValue('new_hashed_password');

            const result = await authService.resetPassword(email, 'new_pass_123');

            expect(result.message).toContain('thành công');
            expect(prismaMock.user.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'u1' },
                data: { password: 'new_hashed_password' }
            }));
            expect(otpService.delete).toHaveBeenCalledWith(email, 'FORGOT_PASSWORD');
        });

        it('resetPassword: nên báo lỗi nếu chưa xác thực OTP hoặc hết hạn', async () => {
            (findUserByEmail as jest.Mock).mockResolvedValue({ id: 'u1', email });
            prismaMock.verificationCode.findFirst.mockResolvedValue(null);

            await expect(authService.resetPassword(email, 'pass'))
                .rejects.toThrow(ValidationError);
        });
    });
});
