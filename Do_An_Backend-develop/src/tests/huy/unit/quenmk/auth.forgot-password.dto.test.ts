const {
    RequestForgotPasswordDto,
    VerifyForgotPasswordDto,
    ResetPasswordDto,
} = require('@src/dtos/auth.dto');

const validEmail = 'haihuy9a@gmail.com';
const validOtp = '123456';
const validPassword = '@12345678Huy';

describe('Kiểm thử chức năng quên mật khẩu - DTO', () => {
    describe('Nhóm test validate DTO RequestForgotPasswordDto', () => {
        it('nên báo lỗi khi email để trống', () => {
            // TC_QMK_DTO_001
            const result = RequestForgotPasswordDto.safeParse({ email: '' });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi email sai định dạng', () => {
            // TC_QMK_DTO_002
            const result = RequestForgotPasswordDto.safeParse({
                email: 'haihuy9a@gmail',
            });
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi email đúng định dạng', () => {
            // TC_QMK_DTO_003
            const result = RequestForgotPasswordDto.safeParse({
                email: validEmail,
            });
            expect(result.success).toBe(true);
        });
    });

    describe('Nhóm test validate DTO VerifyForgotPasswordDto', () => {
        it('nên báo lỗi khi otp để trống', () => {
            // TC_QMK_DTO_004
            const result = VerifyForgotPasswordDto.safeParse({
                email: validEmail,
                otp: '',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi otp ngắn hơn 6 ký tự', () => {
            // TC_QMK_DTO_005
            const result = VerifyForgotPasswordDto.safeParse({
                email: validEmail,
                otp: '12345',
            });
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi otp đủ 6 ký tự', () => {
            // TC_QMK_DTO_006
            const result = VerifyForgotPasswordDto.safeParse({
                email: validEmail,
                otp: validOtp,
            });
            expect(result.success).toBe(true);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi otp toàn dấu cách', () => {
            // TC_QMK_DTO_007
            const result = VerifyForgotPasswordDto.safeParse({
                email: validEmail,
                otp: '      ',
            });
            expect(result.success).toBe(false);
        });
    });

    describe('Nhóm test validate DTO ResetPasswordDto', () => {
        it('nên báo lỗi khi mật khẩu mới để trống', () => {
            // TC_QMK_DTO_008
            const result = ResetPasswordDto.safeParse({
                email: validEmail,
                password: '',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu mới chưa đủ mạnh', () => {
            // TC_QMK_DTO_009
            const result = ResetPasswordDto.safeParse({
                email: validEmail,
                password: '12345678',
            });
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi mật khẩu mới đúng định dạng', () => {
            // TC_QMK_DTO_010
            const result = ResetPasswordDto.safeParse({
                email: validEmail,
                password: validPassword,
            });
            expect(result.success).toBe(true);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi confirmPassword không khớp', () => {
            // TC_QMK_DTO_011
            const result = ResetPasswordDto.safeParse({
                email: validEmail,
                password: validPassword,
                confirmPassword: '@12345678Khac',
            });
            expect(result.success).toBe(false);
        });
    });
});
