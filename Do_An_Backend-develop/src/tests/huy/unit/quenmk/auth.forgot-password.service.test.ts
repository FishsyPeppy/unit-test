import type { PrismaClient } from '@prisma/client';
import { ValidationError } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/auth.dao');
jest.mock('@src/services/otp.service');
jest.mock('@src/helpers/generateCode');
jest.mock('@src/helpers/queryBuilder', () => ({
    __esModule: true,
    createQueryBuilder: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const { findUserByEmail } = require('@src/daos/auth.dao');
const otpService = require('@src/services/otp.service').default;
const { hashCode } = require('@src/helpers/generateCode');
const authService = require('@src/services/auth.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

const validEmail = 'haihuy9a@gmail.com';
const validOtp = '123456';
const validPassword = '@12345678Huy';

describe('Kiểm thử chức năng quên mật khẩu - service', () => {
    describe('Nhóm test logic service requestForgotPassword', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên báo lỗi khi email không tồn tại', async () => {
            // TC_QMK_SV_001
            (findUserByEmail as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.requestForgotPassword(validEmail)
            ).rejects.toBeInstanceOf(ValidationError);

            expect(otpService.createAndSend).not.toHaveBeenCalled();
        });

        it('nên báo lỗi khi OTP service trả success = false', async () => {
            // TC_QMK_SV_002
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            (otpService.createAndSend as jest.Mock).mockResolvedValue({
                success: false,
                message: 'Hãy đợi 60 giây trước khi yêu cầu OTP mới',
                time: 300,
            });

            await expect(
                authService.requestForgotPassword(validEmail)
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên gửi OTP thành công khi email hợp lệ', async () => {
            // TC_QMK_SV_003
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            (otpService.createAndSend as jest.Mock).mockResolvedValue({
                success: true,
                message: 'Đã gửi OTP thành công',
                time: 300,
            });

            const result = await authService.requestForgotPassword(validEmail);

            expect(result.success).toBe(true);
            expect(result.message).toBe('Đã gửi OTP về email của bạn');
            expect(otpService.createAndSend).toHaveBeenCalledWith(
                validEmail,
                'FORGOT_PASSWORD',
                'user-1',
                'Yêu cầu đặt lại mật khẩu'
            );
        });

        it('nên ném lỗi gốc khi OTP service throw exception', async () => {
            // TC_QMK_SV_004
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            (otpService.createAndSend as jest.Mock).mockRejectedValue(
                new Error('otp-exception')
            );

            await expect(
                authService.requestForgotPassword(validEmail)
            ).rejects.toThrow('otp-exception');
        });
    });

    describe('Nhóm test logic service verifyForgotPasswordOTP', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên báo lỗi khi email không tồn tại', async () => {
            // TC_QMK_SV_005
            (findUserByEmail as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.verifyForgotPasswordOTP(validEmail, validOtp)
            ).rejects.toBeInstanceOf(ValidationError);

            expect(otpService.verify).not.toHaveBeenCalled();
        });

        it('nên báo lỗi khi otp không hợp lệ hoặc hết hạn', async () => {
            // TC_QMK_SV_006
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            (otpService.verify as jest.Mock).mockResolvedValue({
                success: false,
                message: 'Mã OTP không chính xác hoặc đã hết hạn',
            });

            await expect(
                authService.verifyForgotPasswordOTP(validEmail, '000000')
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên xác thực OTP thành công khi dữ liệu hợp lệ', async () => {
            // TC_QMK_SV_007
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            (otpService.verify as jest.Mock).mockResolvedValue({
                success: true,
                message: 'OTP xác thực thành công',
            });

            const result = await authService.verifyForgotPasswordOTP(
                validEmail,
                validOtp
            );

            expect(result.message).toBe(
                'Xác thực OTP thành công. Bạn có thể đặt lại mật khẩu'
            );
            expect(otpService.verify).toHaveBeenCalledWith(
                validEmail,
                validOtp,
                'FORGOT_PASSWORD'
            );
        });
    });

    describe('Nhóm test logic service resetPassword', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên báo lỗi khi email không tồn tại', async () => {
            // TC_QMK_SV_008
            (findUserByEmail as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.resetPassword(validEmail, validPassword)
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên báo lỗi khi chưa có OTP xác thực hợp lệ trong 15 phút', async () => {
            // TC_QMK_SV_009
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            prismaMock.verificationCode.findFirst.mockResolvedValue(null);

            await expect(
                authService.resetPassword(validEmail, validPassword)
            ).rejects.toBeInstanceOf(ValidationError);

            expect(hashCode).not.toHaveBeenCalled();
            expect(prismaMock.user.update).not.toHaveBeenCalled();
        });

        it('nên đặt lại mật khẩu thành công khi có OTP xác thực hợp lệ', async () => {
            // TC_QMK_SV_010
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            prismaMock.verificationCode.findFirst.mockResolvedValue({
                id: 'verification-code-1',
                email: validEmail,
                used: true,
            } as any);
            (hashCode as jest.Mock).mockResolvedValue('hashed-password');
            prismaMock.user.update.mockResolvedValue({
                id: 'user-1',
            } as any);
            (otpService.delete as jest.Mock).mockResolvedValue(undefined);

            const result = await authService.resetPassword(
                validEmail,
                validPassword
            );

            expect(result.message).toBe('Đặt lại mật khẩu thành công');
            expect(prismaMock.verificationCode.findFirst).toHaveBeenCalledWith({
                where: {
                    email: validEmail,
                    type: 'FORGOT_PASSWORD',
                    used: true,
                    createdAt: {
                        gte: expect.any(Date),
                    },
                },
                orderBy: {
                    createdAt: 'desc',
                },
            });
            expect(hashCode).toHaveBeenCalledWith(validPassword);
            expect(prismaMock.user.update).toHaveBeenCalledWith({
                where: {
                    id: 'user-1',
                },
                data: {
                    password: 'hashed-password',
                },
            });
            expect(otpService.delete).toHaveBeenCalledWith(
                validEmail,
                'FORGOT_PASSWORD'
            );
        });

        it('nên ném lỗi gốc khi cập nhật mật khẩu thất bại', async () => {
            // TC_QMK_SV_011
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            prismaMock.verificationCode.findFirst.mockResolvedValue({
                id: 'verification-code-1',
                email: validEmail,
                used: true,
            } as any);
            (hashCode as jest.Mock).mockResolvedValue('hashed-password');
            prismaMock.user.update.mockRejectedValue(new Error('db-error'));

            await expect(
                authService.resetPassword(validEmail, validPassword)
            ).rejects.toThrow('db-error');
        });

        it('nên ném lỗi gốc khi hash password thất bại', async () => {
            // TC_QMK_SV_012
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: validEmail,
            });
            prismaMock.verificationCode.findFirst.mockResolvedValue({
                id: 'verification-code-1',
                email: validEmail,
                used: true,
            } as any);
            (hashCode as jest.Mock).mockRejectedValue(new Error('hash-error'));

            await expect(
                authService.resetPassword(validEmail, validPassword)
            ).rejects.toThrow('hash-error');
        });
    });
});
