const { ChangePasswordDto } = require('@src/dtos/user.dto');

const validChangePasswordPayload = {
    currentPassword: '123456',
    newPassword: '@12345678Huy',
    confirmPassword: '@12345678Huy',
};

const createValidPayload = () => ({
    ...validChangePasswordPayload,
});

describe('Kiểm thử chức năng đổi mật khẩu - DTO', () => {
    describe('Nhóm test validate dữ liệu đầu vào (ChangePasswordDto)', () => {
        it('nên báo lỗi khi mật khẩu hiện tại, mật khẩu mới, xác nhận mật khẩu để trống', () => {
            // TC_DM_DTO_001
            const result = ChangePasswordDto.safeParse({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu mới không đủ độ phức tạp', () => {
            // TC_DM_DTO_002
            const result = ChangePasswordDto.safeParse({
                currentPassword: '123456',
                newPassword: '12345678',
                confirmPassword: '12345678',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu mới ngắn hơn 8 ký tự', () => {
            // TC_DM_DTO_003
            const result = ChangePasswordDto.safeParse({
                currentPassword: '123456',
                newPassword: '@Huy123',
                confirmPassword: '@Huy123',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu mới và xác nhận mật khẩu không khớp', () => {
            // TC_DM_DTO_004
            const result = ChangePasswordDto.safeParse({
                currentPassword: '123456',
                newPassword: '@Huy1234',
                confirmPassword: '@Huy12345',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu mới dài hơn 32 ký tự', () => {
            // TC_DM_DTO_005
            const result = ChangePasswordDto.safeParse({
                currentPassword: '123456',
                newPassword: '@Abcd1234Abcd1234Abcd1234Abcd12345',
                confirmPassword: '@Abcd1234Abcd1234Abcd1234Abcd12345',
            });

            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi dữ liệu đổi mật khẩu đúng định dạng', () => {
            // TC_DM_DTO_006
            const result = ChangePasswordDto.safeParse(createValidPayload());

            expect(result.success).toBe(true);
        });
    });
});
