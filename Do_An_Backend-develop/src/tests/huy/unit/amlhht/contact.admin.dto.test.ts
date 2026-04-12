import { ContactQueryDto } from '@src/dtos/contact.dto';

describe('Kiểm thử DTO - Admin liên hệ hỗ trợ', () => {
	describe('ContactQueryDto (admin xem danh sách liên hệ hỗ trợ)', () => {
		it('nên hợp lệ khi truyền đầy đủ query đúng định dạng', () => {
			// TC_AMLHHT_DTO_001
			const result = ContactQueryDto.safeParse({
				page: '1',
				limit: '10',
				sortBy: 'createdAt',
				sortOrder: 'desc',
				search: 'nguyen',
				isRead: 'true',
				userId: '550e8400-e29b-41d4-a716-446655440000',
			});

			expect(result.success).toBe(true);
		});

		it('nên hợp lệ khi không truyền query nào', () => {
			// TC_AMLHHT_DTO_002
			const result = ContactQueryDto.safeParse({});
			expect(result.success).toBe(true);
		});

		it.each(['true', 'false'])(
			'nên hợp lệ khi lọc isRead = %s',
			(isReadValue) => {
				// TC_AMLHHT_DTO_003
				const result = ContactQueryDto.safeParse({
					isRead: isReadValue,
				});

				expect(result.success).toBe(true);
			}
		);

		it('nên báo lỗi khi isRead không thuộc true/false', () => {
			// TC_AMLHHT_DTO_004
			const result = ContactQueryDto.safeParse({
				isRead: 'maybe',
			});

			expect(result.success).toBe(false);
		});

		it('nên báo lỗi khi sortOrder không thuộc asc/desc', () => {
			// TC_AMLHHT_DTO_005
			const result = ContactQueryDto.safeParse({
				sortOrder: 'descending',
			});

			expect(result.success).toBe(false);
		});

		it('nên báo lỗi khi userId không đúng định dạng uuid', () => {
			// TC_AMLHHT_DTO_006
			const result = ContactQueryDto.safeParse({
				userId: 'admin-001',
			});

			expect(result.success).toBe(false);
		});

		it('nên báo lỗi khi isRead truyền kiểu boolean thay vì chuỗi', () => {
			// TC_AMLHHT_DTO_007
			const result = ContactQueryDto.safeParse({
				isRead: true,
			});

			expect(result.success).toBe(false);
		});
	});
});
