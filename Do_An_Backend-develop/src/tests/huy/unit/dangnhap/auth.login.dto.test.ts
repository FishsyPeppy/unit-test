const { LoginDto } = require('@src/dtos/auth.dto');

describe('Kiểm thử chức năng đăng nhập - DTO', () => {
    describe('Nhóm test validate dữ liệu đầu vào (LoginDto)', () => {
        it('nên báo lỗi khi thiếu email và mật khẩu', () => {
            // TC_DN_DTO_001
            const result = LoginDto.safeParse({ email: '', password: '' });
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi email và mật khẩu đúng định dạng', () => {
            // TC_DN_DTO_002
            const result = LoginDto.safeParse({
                email: 'haihuy9a@gmail.com',
                password: '123456',
            });
            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi email sai định dạng', () => {
            // TC_DN_DTO_003
            const result = LoginDto.safeParse({
                email: 'haihuy9a@gmail',
                password: '123456',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu dưới 6 ký tự', () => {
            // TC_DN_DTO_004
            const result = LoginDto.safeParse({
                email: 'haihuy9a@gmail.com',
                password: '12345',
            });
            expect(result.success).toBe(false);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi mật khẩu toàn khoảng trắng', () => {
            // TC_DN_DTO_005
            const result = LoginDto.safeParse({
                email: 'haihuy9a@gmail.com',
                password: '       ',
            });
            expect(result.success).toBe(false);
        });
    });
});
