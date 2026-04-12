import { CustomError, ErrorType, ValidationError } from '@src/core/Error';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/auth.dao');
jest.mock('@src/daos/user.dao');

const { findUserById } = require('@src/daos/auth.dao');
const { getUserProfile, updateUserProfile } = require('@src/daos/user.dao');
const userService = require('@src/services/user.service').default;

const createValidProfilePayload = () => ({
    email: 'huy.ha@example.com',
    birthday: '1999-10-11',
    gender: 'male',
    phone: '09123456789',
    address: {
        detail: 'so 8',
        ward: 'Giang Vo',
        district: 'Thanh Hung',
        city: 'Vinh',
        country: 'Viet Nam',
    },
    name: {
        firstname: 'Huy',
        lastname: 'Ha',
    },
});

describe('Kiểm thử chức năng thông tin cá nhân - service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('nên lấy thông tin cá nhân thành công', async () => {
        // TC_TTCN_SV_001
        (getUserProfile as jest.Mock).mockResolvedValue({
            id: 'user-1',
            email: 'huy.ha@example.com',
        });

        const result = await userService.getUserProfileService('user-1');

        expect(result).toMatchObject({
            id: 'user-1',
            email: 'huy.ha@example.com',
        });
        expect(getUserProfile).toHaveBeenCalledWith('user-1');
    });

    it('nên báo lỗi khi không tìm thấy thông tin cá nhân', async () => {
        // TC_TTCN_SV_002
        (getUserProfile as jest.Mock).mockResolvedValue(null);

        await expect(
            userService.getUserProfileService('user-khong-ton-tai')
        ).rejects.toMatchObject({
            type: ErrorType.NOT_FOUND,
            message: 'Người dùng không tồn tại',
        });
    });

    it('nên báo lỗi khi cập nhật profile cho user không tồn tại', async () => {
        // TC_TTCN_SV_003
        (findUserById as jest.Mock).mockResolvedValue(null);

        await expect(
            userService.updateUserProfileService(
                'user-khong-ton-tai',
                createValidProfilePayload()
            )
        ).rejects.toMatchObject({
            type: ErrorType.NOT_FOUND,
            message: 'Người dùng không tồn tại',
        });

        expect(updateUserProfile).not.toHaveBeenCalled();
    });

    it('nên báo lỗi khi ngày sinh là tương lai', async () => {
        // TC_TTCN_SV_004
        (findUserById as jest.Mock).mockResolvedValue({ id: 'user-1' });

        const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const updateProfilePromise = userService.updateUserProfileService('user-1', {
            ...createValidProfilePayload(),
            birthday: futureDate,
        });

        await expect(updateProfilePromise).rejects.toBeInstanceOf(ValidationError);
        await expect(updateProfilePromise).rejects.toMatchObject({
            type: ErrorType.VALIDATION_ERROR,
        });

        expect(updateUserProfile).not.toHaveBeenCalled();
    });

    it('nên cập nhật profile thành công khi dữ liệu hợp lệ', async () => {
        // TC_TTCN_SV_005
        (findUserById as jest.Mock).mockResolvedValue({ id: 'user-1' });
        (updateUserProfile as jest.Mock).mockResolvedValue({ id: 'user-1' });

        const result = await userService.updateUserProfileService(
            'user-1',
            createValidProfilePayload()
        );

        expect(result).toMatchObject({ id: 'user-1' });
        expect(findUserById).toHaveBeenCalledWith('user-1');
        expect(updateUserProfile).toHaveBeenCalledWith(
            'user-1',
            expect.objectContaining({
                phone: '09123456789',
                gender: 'male',
            })
        );
    });

    it('nên báo lỗi hệ thống khi cập nhật profile thất bại ở DAO', async () => {
        // TC_TTCN_SV_006
        (findUserById as jest.Mock).mockResolvedValue({ id: 'user-1' });
        (updateUserProfile as jest.Mock).mockRejectedValue(new Error('db-error'));

        const updateProfilePromise = userService.updateUserProfileService(
            'user-1',
            createValidProfilePayload()
        );

        await expect(updateProfilePromise).rejects.toBeInstanceOf(CustomError);
        await expect(updateProfilePromise).rejects.toMatchObject({
            type: ErrorType.INTERNAL_ERROR,
            message: 'Cập nhật thông tin thất bại',
        });
    });
});
