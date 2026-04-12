import type { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType, ValidationError } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@prisma/client', () => ({
    UserRole: {
        patient: 'patient',
    },
}));

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/services/otp.service');
jest.mock('@src/daos/role.dao');
jest.mock('@src/daos/auth.dao');
jest.mock('@src/helpers/generateCode');
jest.mock('@src/helpers/generateId');
jest.mock('@src/helpers/queryBuilder', () => ({
    __esModule: true,
    createQueryBuilder: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const roleService = require('@src/daos/role.dao').default;
const otpService = require('@src/services/otp.service').default;
const { findUserByEmail } = require('@src/daos/auth.dao');
const { hashCode } = require('@src/helpers/generateCode');
const { generateIdForModel } = require('@src/helpers/generateId');
const { createQueryBuilder } = require('@src/helpers/queryBuilder');
const authService = require('@src/services/auth.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

const validRegisterPayload = {
    username: 'benhnhan01',
    email: 'patient@example.com',
    password: '123456',
    birthday: '1998-01-01',
    gender: 'male',
    phone: '0912345678',
    address: {
        detail: '12 Nguyen Trai',
        ward: 'Ben Thanh',
        district: '1',
        city: 'Ho Chi Minh',
        country: 'Viet Nam',
    },
    name: {
        firstName: 'Nguyen',
        lastName: 'An',
    },
};

const createValidRegisterPayload = () => ({
    ...validRegisterPayload,
    address: {
        ...validRegisterPayload.address,
    },
    name: {
        ...validRegisterPayload.name,
    },
});

const mockRegisterSuccessDependencies = () => {
    (createQueryBuilder as jest.Mock).mockReturnValue({
        findUnique: jest.fn().mockResolvedValue(null),
    });
    (hashCode as jest.Mock).mockResolvedValue('hashed-password');
    (roleService.getRoleByName as jest.Mock).mockResolvedValue({
        id: 1,
        prefix: 'BN',
    });
    (generateIdForModel as jest.Mock).mockResolvedValue('BN000001');

    (prismaMock.$transaction as any).mockImplementation(async (callback: any) =>
        callback(prismaMock)
    );
    prismaMock.address.create.mockResolvedValue({ id: 'address-1' } as any);
    prismaMock.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'patient@example.com',
    } as any);
    prismaMock.authentication.create.mockResolvedValue({
        id: 'auth-1',
        userId: 'user-1',
    } as any);
    prismaMock.name.create.mockResolvedValue({ id: 'name-1' } as any);
    prismaMock.patient.create.mockResolvedValue({
        id: 'patient-1',
        patientId: 'BN000001',
        userId: 'user-1',
    } as any);

    (otpService.createAndSend as jest.Mock).mockResolvedValue({
        success: true,
        message: 'Đã gửi OTP thành công',
        time: 300,
    });
};

describe('Kiểm thử chức năng đăng kí - service', () => {
    describe('Nhóm test logic service registerPatient', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên đăng kí thành công khi dữ liệu hợp lệ', async () => {
            // TC_DK_SV_001
            mockRegisterSuccessDependencies();

            const result = await authService.registerPatient(
                createValidRegisterPayload()
            );

            expect(result.data.user.id).toBe('user-1');
            expect(result.data.patient.patientId).toBe('BN000001');
            expect(prismaMock.user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        username: 'benhnhan01',
                        password: 'hashed-password',
                        roleId: 1,
                    }),
                })
            );
            expect(prismaMock.authentication.create).toHaveBeenCalledWith({
                data: {
                    userId: 'user-1',
                    isVerified: false,
                },
            });
            expect(otpService.createAndSend).toHaveBeenCalledWith(
                'patient@example.com',
                'REGISTER',
                'user-1',
                'Xác thực đăng ký tài khoản bệnh nhân'
            );
        });

        it('nên chuyển district về null khi không truyền district', async () => {
            // TC_DK_SV_002
            mockRegisterSuccessDependencies();
            const payload = createValidRegisterPayload();
            payload.address.district = undefined as any;

            await authService.registerPatient(payload);

            expect(prismaMock.address.create).toHaveBeenCalledWith({
                data: expect.objectContaining({ district: null }),
            });
        });

        it('nên báo lỗi khi email đã tồn tại', async () => {
            // TC_DK_SV_003
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'existing-user' }),
            });

            await expect(
                authService.registerPatient(createValidRegisterPayload())
            ).rejects.toBeInstanceOf(ValidationError);

            expect(roleService.getRoleByName).not.toHaveBeenCalled();
            expect(prismaMock.$transaction).not.toHaveBeenCalled();
        });

        it('nên báo lỗi khi không tìm thấy role bệnh nhân', async () => {
            // TC_DK_SV_004
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null),
            });
            (hashCode as jest.Mock).mockResolvedValue('hashed-password');
            (roleService.getRoleByName as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.registerPatient(createValidRegisterPayload())
            ).rejects.toMatchObject({
                type: ErrorType.INTERNAL_ERROR,
                message: 'Chức năng chưa triển khai cho bệnh nhân',
            });
        });

        it('nên báo lỗi khi ngày sinh không hợp lệ ở tầng service', async () => {
            // TC_DK_SV_005
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null),
            });
            (hashCode as jest.Mock).mockResolvedValue('hashed-password');
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({
                id: 1,
                prefix: 'BN',
            });

            await expect(
                authService.registerPatient({
                    ...createValidRegisterPayload(),
                    birthday: 'not-a-date',
                })
            ).rejects.toBeInstanceOf(ValidationError);

            expect(prismaMock.$transaction).not.toHaveBeenCalled();
        });

        it('nên báo lỗi hệ thống khi transaction thất bại', async () => {
            // TC_DK_SV_006
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null),
            });
            (hashCode as jest.Mock).mockResolvedValue('hashed-password');
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({
                id: 1,
                prefix: 'BN',
            });
            (prismaMock.$transaction as any).mockRejectedValue(new Error('db-error'));

            await expect(
                authService.registerPatient(createValidRegisterPayload())
            ).rejects.toBeInstanceOf(CustomError);

            expect(otpService.createAndSend).not.toHaveBeenCalled();
        });

        it('nên báo lỗi hệ thống khi gửi OTP thất bại do exception', async () => {
            // TC_DK_SV_007
            mockRegisterSuccessDependencies();
            (otpService.createAndSend as jest.Mock).mockRejectedValue(
                new Error('otp-error')
            );

            await expect(
                authService.registerPatient(createValidRegisterPayload())
            ).rejects.toMatchObject({
                type: ErrorType.INTERNAL_ERROR,
                message: 'Đăng ký tài khoản thất bại. Vui lòng thử lại',
            });
        });

        it('nên trả về otpResult kể cả khi OTP service trả success = false', async () => {
            // TC_DK_SV_008
            mockRegisterSuccessDependencies();
            (otpService.createAndSend as jest.Mock).mockResolvedValue({
                success: false,
                message: 'Hãy đợi 60 giây trước khi yêu cầu OTP mới',
                time: 300,
            });

            const result = await authService.registerPatient(
                createValidRegisterPayload()
            );

            expect(result.otpResult.success).toBe(false);
            expect(result.otpResult.time).toBe(300);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi số điện thoại đã tồn tại', async () => {
            // TC_DK_SV_009
            mockRegisterSuccessDependencies();
            const userQuery = {
                findUnique: jest
                    .fn()
                    .mockResolvedValueOnce(null)
                    .mockResolvedValueOnce({ id: 'existing-phone-user' }),
            };
            (createQueryBuilder as jest.Mock).mockReturnValue(userQuery);

            await expect(
                authService.registerPatient(createValidRegisterPayload())
            ).rejects.toBeInstanceOf(ValidationError);
        });
    });

    describe('Nhóm test logic service verifyRegistrationOTP', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên xác thực thành công khi OTP hợp lệ', async () => {
            // TC_DK_OTP_001
            (otpService.verify as jest.Mock).mockResolvedValue({
                success: true,
                message: 'OTP xác thực thành công',
            });
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: 'patient@example.com',
            });
            (otpService.delete as jest.Mock).mockResolvedValue(undefined);

            const result = await authService.verifyRegistrationOTP(
                'patient@example.com',
                '123456'
            );

            expect(result.message).toBe('Email đã xác nhận thành công');
            expect(prismaMock.authentication.update).toHaveBeenCalledWith({
                where: { userId: 'user-1' },
                data: { isVerified: true },
            });
            expect(otpService.delete).toHaveBeenCalledWith(
                'patient@example.com',
                'REGISTER'
            );
        });

        it('nên báo lỗi khi OTP không hợp lệ', async () => {
            // TC_DK_OTP_002
            (otpService.verify as jest.Mock).mockResolvedValue({
                success: false,
                message: 'Mã OTP không chính xác',
            });

            await expect(
                authService.verifyRegistrationOTP('patient@example.com', '000000')
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên báo lỗi khi không tìm thấy người dùng theo email', async () => {
            // TC_DK_OTP_003
            (otpService.verify as jest.Mock).mockResolvedValue({
                success: true,
                message: 'OTP xác thực thành công',
            });
            (findUserByEmail as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.verifyRegistrationOTP('patient@example.com', '123456')
            ).rejects.toBeInstanceOf(ValidationError);
        });
    });

    describe('Nhóm test logic service resendRegistrationOTP', () => {
        beforeEach(() => {
            mockReset(prismaMock);
            jest.clearAllMocks();
        });

        it('nên báo lỗi khi email không tồn tại', async () => {
            // TC_DK_RESEND_001
            (findUserByEmail as jest.Mock).mockResolvedValue(null);

            await expect(
                authService.resendRegistrationOTP('khongtontai@example.com')
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên báo lỗi khi email đã xác thực', async () => {
            // TC_DK_RESEND_002
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: 'patient@example.com',
            });
            prismaMock.authentication.findUnique.mockResolvedValue({
                isVerified: true,
            } as any);

            await expect(
                authService.resendRegistrationOTP('patient@example.com')
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên báo lỗi khi resend OTP trả success = false', async () => {
            // TC_DK_RESEND_003
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: 'patient@example.com',
            });
            prismaMock.authentication.findUnique.mockResolvedValue({
                isVerified: false,
            } as any);
            (otpService.resend as jest.Mock).mockResolvedValue({
                success: false,
                message: 'Hãy đợi 60 giây trước khi yêu cầu OTP mới',
                time: 300,
            });

            await expect(
                authService.resendRegistrationOTP('patient@example.com')
            ).rejects.toBeInstanceOf(ValidationError);
        });

        it('nên gửi lại OTP thành công khi tài khoản chưa xác thực', async () => {
            // TC_DK_RESEND_004
            (findUserByEmail as jest.Mock).mockResolvedValue({
                id: 'user-1',
                email: 'patient@example.com',
            });
            prismaMock.authentication.findUnique.mockResolvedValue({
                isVerified: false,
            } as any);
            (otpService.resend as jest.Mock).mockResolvedValue({
                success: true,
                message: 'Đã gửi OTP thành công',
                time: 300,
            });

            const result = await authService.resendRegistrationOTP(
                'patient@example.com'
            );

            expect(result.success).toBe(true);
            expect(result.time).toBe(300);
        });
    });
});
