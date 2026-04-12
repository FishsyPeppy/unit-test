const { UpdateUserProfileDto, AvatarUserDto } = require('@src/dtos/user.dto');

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

const createAvatarFiles = (size: number, mimetype = 'image/png') => [
    {
        originalname: 'avatar.png',
        path: '/tmp/avatar.png',
        mimetype,
        size,
    },
];

describe('Kiểm thử chức năng thông tin cá nhân - DTO', () => {
    describe('Nhóm test validate form cập nhật thông tin cá nhân (UpdateUserProfileDto)', () => {
        it('nên hợp lệ khi cập nhật với dữ liệu đầy đủ và đúng định dạng', () => {
            // TC_TTCN_DTO_001
            const result = UpdateUserProfileDto.safeParse(createValidProfilePayload());
            expect(result.success).toBe(true);
        });

        it('nên hợp lệ khi chỉ cập nhật một phần dữ liệu (partial update)', () => {
            // TC_TTCN_DTO_002
            const result = UpdateUserProfileDto.safeParse({ phone: '09123456789' });
            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi address là JSON string không hợp lệ', () => {
            // TC_TTCN_DTO_003
            const result = UpdateUserProfileDto.safeParse({
                ...createValidProfilePayload(),
                address: '{"detail":',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi số điện thoại ít hơn 10 ký tự', () => {
            // TC_TTCN_DTO_004
            const result = UpdateUserProfileDto.safeParse({
                ...createValidProfilePayload(),
                phone: '091234567',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi số điện thoại chứa ký tự không phải số', () => {
            // TC_TTCN_DTO_005
            const result = UpdateUserProfileDto.safeParse({
                ...createValidProfilePayload(),
                phone: '09123abcde',
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi chọn giá trị ngoài combobox giới tính', () => {
            // TC_TTCN_DTO_006
            const result = UpdateUserProfileDto.safeParse({
                ...createValidProfilePayload(),
                gender: 'nam',
            });
            expect(result.success).toBe(false);
        });

        it('nên parse được address và name khi gửi dưới dạng JSON string', () => {
            // TC_TTCN_DTO_007
            const validPayload = createValidProfilePayload();
            const result = UpdateUserProfileDto.safeParse({
                ...validPayload,
                address: JSON.stringify(validPayload.address),
                name: JSON.stringify(validPayload.name),
            });
            expect(result.success).toBe(true);
        });

        const emptyFieldCases: Array<[string, (payload: any) => void, boolean]> = [
            ['birthday', (payload) => (payload.birthday = ''), false],
            ['gender', (payload) => (payload.gender = ''), false],
            ['phone', (payload) => (payload.phone = ''), false],
            ['address.detail', (payload) => (payload.address.detail = ''), false],
            ['address.ward', (payload) => (payload.address.ward = ''), false],
            ['address.district', (payload) => (payload.address.district = ''), true],
            ['address.city', (payload) => (payload.address.city = ''), false],
            ['address.country', (payload) => (payload.address.country = ''), false],
            ['name.firstname', (payload) => (payload.name.firstname = ''), false],
            ['name.lastname', (payload) => (payload.name.lastname = ''), false],
        ];

        it.each(emptyFieldCases)(
            'nên trả về %s cho case để trống trường %s',
            (_field, mutatePayload, expectedSuccess) => {
                // TC_TTCN_DTO_008
                const payload = createValidProfilePayload();
                mutatePayload(payload);
                const result = UpdateUserProfileDto.safeParse(payload);
                expect(result.success).toBe(expectedSuccess);
            }
        );

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi firstname chỉ chứa dấu cách', () => {
            // TC_TTCN_DTO_009
            const result = UpdateUserProfileDto.safeParse({
                ...createValidProfilePayload(),
                name: {
                    firstname: '    ',
                    lastname: 'Ha',
                },
            });
            expect(result.success).toBe(false);
        });
    });

    describe('Nhóm test validate avatar (AvatarUserDto)', () => {
        it('nên hợp lệ khi không truyền avatar mới', () => {
            // TC_TTCN_AVATAR_001
            const result = AvatarUserDto.safeParse({});
            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi truyền nhiều hơn 1 file avatar', () => {
            // TC_TTCN_AVATAR_002
            const result = AvatarUserDto.safeParse({
                newAvatar: [
                    ...createAvatarFiles(100 * 1024),
                    {
                        originalname: 'avatar2.png',
                        path: '/tmp/avatar2.png',
                        mimetype: 'image/png',
                        size: 100 * 1024,
                    },
                ],
            });
            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi chọn ảnh lớn hơn 2MB (5.74MB)', () => {
            // TC_TTCN_AVATAR_003
            const result = AvatarUserDto.safeParse({
                newAvatar: createAvatarFiles(6018826),
            });
            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi chọn ảnh nhỏ hơn 2MB (78.2KB)', () => {
            // TC_TTCN_AVATAR_004
            const result = AvatarUserDto.safeParse({
                newAvatar: createAvatarFiles(80077),
            });
            expect(result.success).toBe(true);
        });

        it('nên hợp lệ khi chọn ảnh bằng đúng 2MB', () => {
            // TC_TTCN_AVATAR_005
            const result = AvatarUserDto.safeParse({
                newAvatar: createAvatarFiles(2 * 1024 * 1024),
            });
            expect(result.success).toBe(true);
        });

        it('nên hợp lệ khi chọn ảnh 2047KB (biên dưới 2MB)', () => {
            // TC_TTCN_AVATAR_006
            const result = AvatarUserDto.safeParse({
                newAvatar: createAvatarFiles(2047 * 1024),
            });
            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi định dạng ảnh không hợp lệ', () => {
            // TC_TTCN_AVATAR_007
            const result = AvatarUserDto.safeParse({
                newAvatar: createAvatarFiles(100 * 1024, 'application/pdf'),
            });
            expect(result.success).toBe(false);
        });
    });
});
