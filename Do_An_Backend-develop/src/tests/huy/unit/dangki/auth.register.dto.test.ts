const { RegisterPatientDto } = require('@src/dtos/auth.dto');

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

describe('Kiểm thử chức năng đăng kí - DTO', () => {
    describe('Nhóm test validate dữ liệu đầu vào (RegisterPatientDto)', () => {
        it('nên báo lỗi khi thiếu toàn bộ trường bắt buộc', () => {
            // TC_DK_DTO_001
            const result = RegisterPatientDto.safeParse({});
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi dữ liệu đăng kí đầy đủ và đúng định dạng', () => {
            // TC_DK_DTO_002
            const result = RegisterPatientDto.safeParse(validRegisterPayload);
            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi email không hợp lệ', () => {
            // TC_DK_DTO_003
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                email: 'patient example.com',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi mật khẩu ngắn hơn 6 ký tự', () => {
            // TC_DK_DTO_004
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                password: '12345',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi số điện thoại chứa ký tự không phải số', () => {
            // TC_DK_DTO_005
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                phone: '09123abcde',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi số điện thoại ngắn hơn 10 ký tự', () => {
            // TC_DK_DTO_006
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                phone: '091234567',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi giới tính không thuộc danh sách cho phép', () => {
            // TC_DK_DTO_007
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                gender: 'unknown',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi ngày sinh không hợp lệ', () => {
            // TC_DK_DTO_008
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                birthday: 'not-a-date',
            });
            expect(result.success).toBe(false);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi username chỉ chứa khoảng trắng', () => {
            // TC_DK_DTO_009
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                username: '     ',
            });
            expect(result.success).toBe(false);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi confirmPassword không khớp password', () => {
            // TC_DK_DTO_010
            const result = RegisterPatientDto.safeParse({
                ...createValidRegisterPayload(),
                password: '123456',
                confirmPassword: '654321',
            });
            expect(result.success).toBe(false);
        });
    });
});
