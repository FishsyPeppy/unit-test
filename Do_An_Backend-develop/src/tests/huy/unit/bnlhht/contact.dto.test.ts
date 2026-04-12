const { CreateContactDto, ContactQueryDto } = require('@src/dtos/contact.dto');

describe('Kiểm thử DTO - Liên hệ hỗ trợ và xem phản hồi của bệnh nhân', () => {
    describe('Nhóm test validate CreateContactDto (gửi liên hệ hỗ trợ)', () => {
        it('nên báo lỗi khi họ tên để trống', () => {
            // TC_BNLHHT_DTO_001
            const result = CreateContactDto.safeParse({
                fullname: '',
                email: 'benhnhan@example.com',
                phone: '0987654321',
                subject: 'Cần hỗ trợ',
                content: 'Nội dung cần hỗ trợ',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi email sai định dạng', () => {
            // TC_BNLHHT_DTO_002
            const result = CreateContactDto.safeParse({
                fullname: 'Nguyễn Văn A',
                email: 'benhnhan@example',
                phone: '0987654321',
                subject: 'Cần hỗ trợ',
                content: 'Nội dung cần hỗ trợ',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi số điện thoại không đủ 10-15 chữ số', () => {
            // TC_BNLHHT_DTO_003
            const result = CreateContactDto.safeParse({
                fullname: 'Nguyễn Văn A',
                email: 'benhnhan@example.com',
                phone: '09876',
                subject: 'Cần hỗ trợ',
                content: 'Nội dung cần hỗ trợ',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi tiêu đề vượt quá 200 ký tự', () => {
            // TC_BNLHHT_DTO_004
            const result = CreateContactDto.safeParse({
                fullname: 'Nguyễn Văn A',
                email: 'benhnhan@example.com',
                phone: '0987654321',
                subject: 'a'.repeat(201),
                content: 'Nội dung cần hỗ trợ',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi nội dung góp ý để trống', () => {
            // TC_BNLHHT_DTO_005
            const result = CreateContactDto.safeParse({
                fullname: 'Nguyễn Văn A',
                email: 'benhnhan@example.com',
                phone: '0987654321',
                subject: 'Cần hỗ trợ',
                content: '',
            });

            expect(result.success).toBe(false);
        });

        it('nên hợp lệ khi dữ liệu đầy đủ và đúng định dạng', () => {
            // TC_BNLHHT_DTO_006
            const result = CreateContactDto.safeParse({
                fullname: '  Nguyễn Văn A  ',
                email: 'BENHNHAN@EXAMPLE.COM',
                phone: '0987654321',
                subject: '  Cần hỗ trợ đặt lịch  ',
                content: '  Tôi muốn được tư vấn thêm về dịch vụ.  ',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.fullname).toBe('Nguyễn Văn A');
                expect(result.data.email).toBe('benhnhan@example.com');
                expect(result.data.subject).toBe('Cần hỗ trợ đặt lịch');
                expect(result.data.content).toBe('Tôi muốn được tư vấn thêm về dịch vụ.');
            }
        });

        it('nên hợp lệ khi không truyền subject', () => {
            // TC_BNLHHT_DTO_007
            const result = CreateContactDto.safeParse({
                fullname: 'Nguyễn Văn B',
                email: 'benhnhanb@example.com',
                phone: '0911222333',
                content: 'Cần hỗ trợ đăng ký khám',
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.subject).toBeUndefined();
            }
        });
    });

    describe('Nhóm test validate ContactQueryDto (xem danh sách phản hồi)', () => {
        it('nên hợp lệ khi truyền các tham số query đúng định dạng', () => {
            // TC_BNLHHT_DTO_008
            const result = ContactQueryDto.safeParse({
                page: '1',
                limit: '10',
                sortBy: 'createdAt',
                sortOrder: 'desc',
                isRead: 'true',
            });

            expect(result.success).toBe(true);
        });

        it('nên hợp lệ khi không truyền query nào', () => {
            // TC_BNLHHT_DTO_009
            const result = ContactQueryDto.safeParse({});

            expect(result.success).toBe(true);
        });

        it('nên báo lỗi khi isRead không thuộc true/false', () => {
            // TC_BNLHHT_DTO_010
            const result = ContactQueryDto.safeParse({
                isRead: 'maybe',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi sortOrder không thuộc asc/desc', () => {
            // TC_BNLHHT_DTO_011
            const result = ContactQueryDto.safeParse({
                sortOrder: 'descending',
            });

            expect(result.success).toBe(false);
        });

        it('nên báo lỗi khi userId không đúng định dạng uuid', () => {
            // TC_BNLHHT_DTO_012
            const result = ContactQueryDto.safeParse({
                userId: 'user-khong-phai-uuid',
            });

            expect(result.success).toBe(false);
        });
    });
});
