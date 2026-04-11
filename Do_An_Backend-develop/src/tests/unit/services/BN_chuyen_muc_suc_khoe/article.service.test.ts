/**
 * Chức năng: Chuyên mục sức khỏe (Dành cho Bệnh nhân)
 * Các trường hợp test (SQA): CMSK_01 - CMSK_15 (Logic Backend)
 */
import articleService from '@src/services/article.service';
import * as articleDao from '@src/daos/article.dao';
import { CustomError } from '@src/core/Error';

// Mock các phụ thuộc từ DAO
jest.mock('@src/daos/article.dao');

describe('ArticleService Unit Tests - Chuyên mục sức khỏe (Rút gọn)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getArticleBySlug', () => {
        const mockArticle = { id: 'art-1', title: 'Bài viết sức khỏe 1', slug: 'bai-viet-1' };

        it('Nên lấy bài viết thành công theo slug và gọi hàm tăng view count', async () => {
            (articleDao.findArticleBySlug as jest.Mock).mockResolvedValue(mockArticle);
            (articleDao.incrementViewCount as jest.Mock).mockResolvedValue(null);

            const result = await articleService.getArticleBySlug('bai-viet-1');

            expect(result.id).toBe('art-1');
            expect(articleDao.findArticleBySlug).toHaveBeenCalledWith('bai-viet-1');
            expect(articleDao.incrementViewCount).toHaveBeenCalledWith('art-1');
        });

        it('Nên trả về lỗi 404 khi bài viết không tồn tại (slug sai)', async () => {
            (articleDao.findArticleBySlug as jest.Mock).mockResolvedValue(null);

            await expect(articleService.getArticleBySlug('invalid-slug'))
                .rejects.toThrow('Article not found! (slug)');
        });
    });

    describe('getArticlesByCategory', () => {
        const mockArticles = [
            { id: '1', title: 'Bài viết 1', categoryId: 'cat-1' }
        ];

        it('Nên lấy danh sách bài viết theo chuyên mục thành công', async () => {
            (articleDao.findArticlesByCategory as jest.Mock).mockResolvedValue({
                data: mockArticles,
                metadata: { totalItems: 1 }
            });

            const result = await articleService.getArticlesByCategory('cat-1', { page: '1', limit: '10' });

            expect(result.data).toHaveLength(1);
            expect(articleDao.findArticlesByCategory).toHaveBeenCalledWith('cat-1', expect.anything());
        });

        it('Nên ném lỗi 404 khi không tìm thấy bài viết nào cho chuyên mục đó', async () => {
            (articleDao.findArticlesByCategory as jest.Mock).mockResolvedValue({ data: [] });

            await expect(articleService.getArticlesByCategory('empty-cat', {}))
                .rejects.toThrow('No articles found for this category');
        });
    });

    describe('getLatestArticlesByAllCategories', () => {
        it('Nên lấy danh sách bài viết mới nhất thành công', async () => {
            (articleDao.findLatestArticlesByAllCategory as jest.Mock).mockResolvedValue({
                data: [{ id: 'latest' }],
                metadata: { totalItems: 1 }
            });

            const result = await articleService.getLatestArticlesByAllCategories({
                page: '1', limit: '10', sortBy: 'createdAt', sortOrder: 'desc'
            });

            expect(result.data).toHaveLength(1);
            expect(articleDao.findLatestArticlesByAllCategory).toHaveBeenCalled();
        });

        it('Nên ném lỗi 404 khi hệ thống không có bài viết nào', async () => {
            (articleDao.findLatestArticlesByAllCategory as jest.Mock).mockResolvedValue({ data: [] });

            await expect(articleService.getLatestArticlesByAllCategories({
                 page: '1', limit: '10', sortBy: 'createdAt', sortOrder: 'desc'
            })).rejects.toThrow('No latest articles found');
        });
    });

    describe('getFeaturedArticles', () => {
        it('Nên lấy danh sách bài viết nổi bật thành công', async () => {
            (articleDao.findFeaturedArticles as jest.Mock).mockResolvedValue({
                data: [{ id: 'featured', featured: true }]
            });

            const result = await articleService.getFeaturedArticles({ page: '1', limit: '5' });

            expect(result.data).toHaveLength(1);
            expect(result.data[0]!.id).toBe('featured');
        });

        it('Nên ném lỗi 404 khi không tìm thấy bài viết nổi bật nào', async () => {
            (articleDao.findFeaturedArticles as jest.Mock).mockResolvedValue({ data: [] });

            await expect(articleService.getFeaturedArticles({ page: '1', limit: '5' }))
                .rejects.toThrow('No featured articles found');
        });
    });
});
