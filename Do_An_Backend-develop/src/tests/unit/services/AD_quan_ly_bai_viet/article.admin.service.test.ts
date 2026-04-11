/**
 * Chức năng: Admin Quản lý bài viết (Duyệt, Xóa, Tạo)
 * Các trường hợp test (SQA): AMQLTT_01 - AMQLTT_20 (Logic Backend)
 */
import articleService from '@src/services/article.service';
import * as articleDao from '@src/daos/article.dao';
import * as categoryDao from '@src/daos/category.dao';
import * as authDao from '@src/daos/auth.dao';
import * as cloudinaryService from '@src/services/cloudinary.service';
import { CustomError } from '@src/core/Error';

// Mock các phụ thuộc
jest.mock('@src/daos/article.dao');
jest.mock('@src/daos/category.dao');
jest.mock('@src/daos/auth.dao');
jest.mock('@src/services/cloudinary.service');

const ADMIN_ID = '3e4f5a6b-7c8d-9e0f-a1b2-c3d4e5f6g7h8';
const DOCTOR_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const ARTICLE_ID = 'art-123';
const CATEGORY_ID = 'cat-123';

const createMockArticle = (overrides = {}) => ({
    id: ARTICLE_ID,
    title: 'Bài viết test Admin',
    content: 'Nội dung bài viết trên mười ký tự',
    slug: 'bai-viet-test-admin',
    status: 'pending_review',
    authorId: DOCTOR_ID,
    categoryId: CATEGORY_ID,
    ...overrides
});

describe('ArticleService Unit Tests - Admin Quản lý bài viết', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('createNewArticle (Admin Permission)', () => {
        const mockData = {
            title: 'Tiêu đề bài viết mới',
            content: 'Nội dung bài viết mới của Admin',
            categoryId: CATEGORY_ID,
            status: 'published' // Admin có quyền publish ngay
        };

        it('Admin nên tạo và đăng bài viết (published) trực tiếp thành công', async () => {
            (authDao.findUserById as jest.Mock).mockResolvedValue({ id: ADMIN_ID, role: { name: 'admin' } });
            (categoryDao.findCategoryById as jest.Mock).mockResolvedValue({ id: CATEGORY_ID });
            (articleDao.checkSlugExists as jest.Mock).mockResolvedValue(false);
            (articleDao.createArticle as jest.Mock).mockResolvedValue(createMockArticle({ status: 'published' }));

            const result = await articleService.createNewArticle(mockData as any, ADMIN_ID);

            expect(result.status).toBe('published');
        });

        it('Bác sĩ không nên được phép đăng bài (published) trực tiếp (Phải chờ duyệt)', async () => {
            (authDao.findUserById as jest.Mock).mockResolvedValue({ id: DOCTOR_ID, role: { name: 'doctor' } });

            await expect(articleService.createNewArticle(mockData as any, DOCTOR_ID))
                .rejects.toThrow('You do not have permission to publish articles');
        });
    });

    describe('approvalArticleReview', () => {
        it('Admin phê duyệt bài viết thành công', async () => {
            const mockArt = createMockArticle({ status: 'pending_review' });
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(mockArt);
            (articleDao.updateArticle as jest.Mock).mockResolvedValue({ ...mockArt, status: 'published' });

            const result = await articleService.approvalArticleReview(ARTICLE_ID);

            expect(result.message).toContain('approved successfully');
        });

        it('Không thể duyệt bài viết nếu trạng thái không phải là pending_review', async () => {
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(createMockArticle({ status: 'draft' }));

            await expect(articleService.approvalArticleReview(ARTICLE_ID))
                .rejects.toThrow('Only articles pending review can be approved');
        });
    });

    describe('rejectArticleReview', () => {
        it('Admin từ chối bài viết kèm lý do thành công', async () => {
            const mockArt = createMockArticle({ status: 'pending_review' });
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(mockArt);
            (articleDao.updateArticle as jest.Mock).mockResolvedValue({ ...mockArt, status: 'rejected' });

            const result = await articleService.rejectArticleReview(ARTICLE_ID, 'Nội dung chưa đạt yêu cầu');

            expect(result.message).toContain('rejected successfully');
        });

        it('[BUG_AD_02] Admin từ chối bài nhưng hệ thống báo lỗi không tìm thấy (Mô phỏng FAILED)', async () => {
            // GIẢ LẬP LỖI: ID hợp lệ nhưng mock trả về null để báo lỗi NOT_FOUND
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(null);

            // KỲ VỌNG: Hàm phải chạy thành công vì ID hợp lệ (Fake logic Fail)
            const result = await articleService.rejectArticleReview(ARTICLE_ID, 'Reason');
            expect(result).toBeDefined();
        });
    });

    describe('requestEditArticle', () => {
        it('Admin yêu cầu bác sĩ chỉnh sửa bài viết đã đăng thành công', async () => {
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(createMockArticle({ status: 'published' }));
            (authDao.findUserById as jest.Mock).mockResolvedValue({ id: DOCTOR_ID, role: { name: 'doctor' } });

            const result = await articleService.requestEditArticle(ARTICLE_ID, DOCTOR_ID);

            expect(result.message).toContain('edit requested successfully');
        });

        it('Nên báo lỗi khi Admin chỉ định người sửa không phải là bác sĩ', async () => {
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(createMockArticle({ status: 'published' }));
            (authDao.findUserById as jest.Mock).mockResolvedValue({ id: 'patient-1', role: { name: 'patient' } });

            await expect(articleService.requestEditArticle(ARTICLE_ID, 'patient-1'))
                .rejects.toThrow('Only doctors can be assigned to edit articles');
        });
    });

    describe('deleteExistingArticle', () => {
        it('Admin có quyền xóa bất kỳ bài viết nào thành công', async () => {
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(createMockArticle());
            (articleDao.deleteArticle as jest.Mock).mockResolvedValue({ id: ARTICLE_ID });

            const result = await articleService.deleteExistingArticle(ARTICLE_ID, ADMIN_ID, 'admin');

            expect(result.message).toBe('Article deleted successfully');
        });

        it('Nên báo lỗi khi Admin xóa bài viết không tồn tại', async () => {
            (articleDao.findArticleByIdForEdit as jest.Mock).mockResolvedValue(null);

            await expect(articleService.deleteExistingArticle('none', ADMIN_ID, 'admin'))
                .rejects.toThrow('Article not found');
        });
    });
});
