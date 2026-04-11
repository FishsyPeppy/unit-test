/**
 * Chức năng: Tìm hiểu chuyên khoa - Danh sách Bác sĩ
 * Các trường hợp test (SQA): CK_21, CK_22, CK_23, CK_25, CK_27
 */
import doctorService from '@src/services/doctor.service';
import doctorDao from '@src/daos/doctor.dao';
import { ValidationError, CustomError } from '@src/core/Error';

// BƯỚC 1: Mock các phụ thuộc
jest.mock('@src/daos/doctor.dao');

describe('DoctorService Unit Tests - Chức năng Tìm hiểu chuyên khoa', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getDoctorsBySpecialization', () => {
        const mockDoctors = [
            { userId: 1, specialization: 'Nhãn khoa', staff: { user: { name: { firstName: 'Hùng', lastName: 'Nguyễn' } } } },
            { userId: 2, specialization: 'Nhãn khoa', staff: { user: { name: { firstName: 'Hà', lastName: 'Phạm' } } } }
        ];

        it('[CK_25] Nên trả về danh sách bác sĩ khi tên chuyên khoa hợp lệ', async () => {
            (doctorDao.getDoctorsBySpecialization as jest.Mock).mockResolvedValue({
                data: mockDoctors
            });

            const result = await doctorService.getDoctorsBySpecialization('Nhãn khoa');

            expect(result.doctors).toHaveLength(2);
            expect(result.doctors[0]!.specialization).toBe('Nhãn khoa');
            expect(doctorDao.getDoctorsBySpecialization).toHaveBeenCalledWith('Nhãn khoa');
        });

        it('[CK_27] Nên ném lỗi CustomError 404 khi không tìm thấy bác sĩ nào thuộc chuyên khoa', async () => {
            (doctorDao.getDoctorsBySpecialization as jest.Mock).mockResolvedValue({
                data: []
            });

            await expect(doctorService.getDoctorsBySpecialization('Cơ khí'))
                .rejects.toThrow('Không có bác sĩ nào thuộc chuyên khoa "Cơ khí"');
        });

        it('Nên ném lỗi ValidationError khi tên chuyên khoa không hợp lệ (trống)', async () => {
            await expect(doctorService.getDoctorsBySpecialization(''))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('getDoctors (Lọc nâng cao)', () => {
        it('[CK_21 - CK_23 logic] Nên lọc đúng danh sách bác sĩ theo kinh nghiệm hoặc các tiêu chí khác', async () => {
            const resultData = [{ userId: 1, experienceYears: 10 }];
            (doctorDao.getDoctors as jest.Mock).mockResolvedValue({
                data: resultData,
                metadata: { totalItems: 1, page: 1, limit: 10, totalPages: 1 }
            });

            const result = await doctorService.getDoctors({ minExperience: 5 });

            expect(result.data).toHaveLength(1);
            expect(result.data[0]!.experienceYears).toBe(10);
            expect(doctorDao.getDoctors).toHaveBeenCalled();
        });

        it('Nên báo lỗi logic nếu minExperience > maxExperience', async () => {
            await expect(doctorService.getDoctors({ minExperience: 10, maxExperience: 5 }))
                .rejects.toThrow(ValidationError);
        });
    });
});
