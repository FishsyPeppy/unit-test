import type { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType, ValidationError } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/user.dao');
jest.mock('@src/helpers/generateCode');

const prisma = require('@src/config/prisma').default;
const { getUserWithPassword } = require('@src/daos/user.dao');
const { compareCode, hashCode } = require('@src/helpers/generateCode');
const userService = require('@src/services/user.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

const validChangePasswordPayload = {
    currentPassword: '123456',
    newPassword: '@12345678Huy',
    confirmPassword: '@12345678Huy',
};

const createValidPayload = () => ({
    ...validChangePasswordPayload,
});

describe('Kiểm thử chức năng đổi mật khẩu - service', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    it('nên báo lỗi khi không tìm thấy người dùng', async () => {
        // TC_DM_SV_001
        (getUserWithPassword as jest.Mock).mockResolvedValue(null);

        await expect(
            userService.changePasswordService('user-khong-ton-tai', {
                currentPassword: '123456',
                newPassword: '@12345678Huy',
                confirmPassword: '@12345678Huy',
            })
        ).rejects.toMatchObject({
            type: ErrorType.NOT_FOUND,
            message: 'Người dùng không tồn tại',
        });

        expect(compareCode).not.toHaveBeenCalled();
    });

    it('nên báo lỗi khi nhập sai mật khẩu hiện tại', async () => {
        // TC_DM_SV_002
        (getUserWithPassword as jest.Mock).mockResolvedValue({
            id: 'user-1',
            password: 'hashed-current-password',
        });
        (compareCode as jest.Mock).mockResolvedValue(false);

        await expect(
            userService.changePasswordService('user-1', {
                currentPassword: '1234567',
                newPassword: '@12345678Huy',
                confirmPassword: '@12345678Huy',
            })
        ).rejects.toBeInstanceOf(ValidationError);

        expect(hashCode).not.toHaveBeenCalled();
        expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('nên đổi mật khẩu thành công khi nhập đúng dữ liệu', async () => {
        // TC_DM_SV_003
        (getUserWithPassword as jest.Mock).mockResolvedValue({
            id: 'user-1',
            password: 'hashed-current-password',
        });
        (compareCode as jest.Mock).mockResolvedValue(true);
        (hashCode as jest.Mock).mockResolvedValue('hashed-new-password');
        prismaMock.user.update.mockResolvedValue({ id: 'user-1' } as any);

        const result = await userService.changePasswordService(
            'user-1',
            createValidPayload()
        );

        expect(result.message).toBe('Đổi mật khẩu thành công');
        expect(compareCode).toHaveBeenCalledWith(
            '123456',
            'hashed-current-password'
        );
        expect(hashCode).toHaveBeenCalledWith('@12345678Huy');
        expect(prismaMock.user.update).toHaveBeenCalledWith({
            where: { id: 'user-1' },
            data: { password: 'hashed-new-password' },
        });
    });

    it('nên báo lỗi hệ thống khi cập nhật mật khẩu thất bại', async () => {
        // TC_DM_SV_004
        (getUserWithPassword as jest.Mock).mockResolvedValue({
            id: 'user-1',
            password: 'hashed-current-password',
        });
        (compareCode as jest.Mock).mockResolvedValue(true);
        (hashCode as jest.Mock).mockResolvedValue('hashed-new-password');
        prismaMock.user.update.mockRejectedValue(new Error('db-error'));

        const changePasswordPromise = userService.changePasswordService(
            'user-1',
            createValidPayload()
        );

        await expect(changePasswordPromise).rejects.toBeInstanceOf(CustomError);
        await expect(changePasswordPromise).rejects.toMatchObject({
            type: ErrorType.INTERNAL_ERROR,
            message: 'Đổi mật khẩu thất bại',
        });
    });

    it('nên ném lỗi gốc khi compareCode bị exception', async () => {
        // TC_DM_SV_005
        (getUserWithPassword as jest.Mock).mockResolvedValue({
            id: 'user-1',
            password: 'hashed-current-password',
        });
        (compareCode as jest.Mock).mockRejectedValue(new Error('compare-error'));

        await expect(
            userService.changePasswordService('user-1', createValidPayload())
        ).rejects.toThrow('compare-error');

        expect(hashCode).not.toHaveBeenCalled();
    });

    it('nên ném lỗi gốc khi hashCode bị exception', async () => {
        // TC_DM_SV_006
        (getUserWithPassword as jest.Mock).mockResolvedValue({
            id: 'user-1',
            password: 'hashed-current-password',
        });
        (compareCode as jest.Mock).mockResolvedValue(true);
        (hashCode as jest.Mock).mockRejectedValue(new Error('hash-error'));

        await expect(
            userService.changePasswordService('user-1', createValidPayload())
        ).rejects.toThrow('hash-error');

        expect(prismaMock.user.update).not.toHaveBeenCalled();
    });
});
