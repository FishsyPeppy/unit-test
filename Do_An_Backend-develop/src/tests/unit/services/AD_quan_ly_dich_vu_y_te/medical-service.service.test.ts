import medicalServiceService from '@src/services/medical-service.service';
import medicalServiceDao from '@src/daos/medical-service.dao';
import doctorDao from '@src/daos/doctor.dao';
import { createQueryBuilder } from '@src/helpers/queryBuilder';
import { ValidationError, CustomError } from '@src/core/Error';

/**
 * UNIT TEST STRATEGY: MOCKING (Kiểm thử đơn vị cho Quản lý dịch vụ y tế)
 * Aligned with UI: Medical Service Table (Name, Price, Unit, Dept, Status)
 */

jest.mock('@src/daos/medical-service.dao');
jest.mock('@src/daos/doctor.dao');
jest.mock('@src/helpers/queryBuilder');

describe('MedicalServiceService Unit Tests (Quản lý dịch vụ y tế)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getMedicalServices', () => {
        /**
         * Test Case ID: TC-MED-01
         * Objective: Kiểm tra lấy danh sách dịch vụ y tế và format dữ liệu hiển thị trên UI.
         */
        it('TC-MED-01: nên trả về danh sách dịch vụ với giá tiền đã được format', async () => {
            const mockResult = {
                data: [
                    {
                        id: 's1',
                        name: 'Chụp MRI',
                        price: 500000,
                        percentApplyHealthInsurance: 80,
                        _count: { serviceUsage: 15 }
                    }
                ],
                metadata: { total: 1 }
            };
            (medicalServiceDao.getMedicalServices as jest.Mock).mockResolvedValue(mockResult);

            const result = await medicalServiceService.getMedicalServices({ page: 1, limit: 10 });

            expect(result.data[0].priceFormatted).toContain('500.000');
            expect(result.data[0].isPopular).toBe(true); // usage 15 > 10
            expect(result.data[0].hasInsuranceSupport).toBe(true);
        });

        /**
         * Test Case ID: TC-MED-02
         * Objective: Kiểm tra validation giá tiền.
         */
        it('TC-MED-02: nên báo lỗi nếu giá tối thiểu > giá tối đa', async () => {
            await expect(medicalServiceService.getMedicalServices({ minPrice: 1000, maxPrice: 500 }))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('createMedicalService', () => {
        const createData = {
            name: 'Siêu âm',
            price: 200000,
            roomId: 'r1',
            departmentId: 'd1'
        };

        /**
         * Test Case ID: TC-MED-03
         * Objective: Tạo dịch vụ mới thành công.
         */
        it('TC-DEPT-03: nên tạo dịch vụ mới khi phòng và khoa tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockImplementation((model) => ({
                findUnique: jest.fn().mockResolvedValue({ id: 'any' })
            }));
            (medicalServiceDao.createMedicalService as jest.Mock).mockResolvedValue({ id: 's2', ...createData });

            const result = await medicalServiceService.createMedicalService(createData as any);

            expect(result.id).toBe('s2');
            expect(medicalServiceDao.createMedicalService).toHaveBeenCalledWith(createData);
        });

        /**
         * Test Case ID: TC-MED-04
         * Objective: Kiểm tra lỗi khi phòng không tồn tại.
         */
        it('TC-MED-04: nên báo lỗi nếu phòng khám không tồn tại', async () => {
             (createQueryBuilder as jest.Mock).mockImplementation((model) => ({
                findUnique: jest.fn().mockResolvedValue(model === 'room' ? null : { id: 'd1' })
            }));

            await expect(medicalServiceService.createMedicalService(createData as any))
                .rejects.toThrow('Phòng khám không tồn tại');
        });
    });

    describe('createDoctorService (Gán bác sĩ vào dịch vụ)', () => {
        const docServiceData = {
            doctorId: 'doc1',
            medicalServiceId: 'ms1'
        };

        /**
         * Test Case ID: TC-MED-05
         * Objective: Kiểm tra ràng buộc bác sĩ phải thuộc khoa của dịch vụ.
         */
        it('TC-MED-05: nên báo lỗi nếu bác sĩ không thuộc khoa của dịch vụ y tế', async () => {
            const mockDoctor = { 
                id: 'doc1', 
                staff: { department: { id: 'd1' } } 
            };
            const mockService = { id: 'ms1', departmentId: 'd2' }; // Khác khoa d1

            (doctorDao.getDoctorById as jest.Mock).mockResolvedValue(mockDoctor);
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(mockService)
            });

            await expect(medicalServiceService.createDoctorService(docServiceData))
                .rejects.toThrow('Bác sĩ không thuộc khoa của dịch vụ y tế');
        });

        /**
         * Test Case ID: TC-MED-06
         * Objective: Gán bác sĩ thành công khi cùng khoa.
         */
        it('TC-MED-06: nên cho phép gán bác sĩ khi cùng khoa với dịch vụ', async () => {
             const mockDoctor = { 
                id: 'doc1', 
                staff: { department: { id: 'd1' } } 
            };
            const mockService = { id: 'ms1', departmentId: 'd1' }; // Cùng khoa d1

            (doctorDao.getDoctorById as jest.Mock).mockResolvedValue(mockDoctor);
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(mockService)
            });
            (medicalServiceDao.createDoctorService as jest.Mock).mockResolvedValue({ success: true });

            const result = await medicalServiceService.createDoctorService(docServiceData);
            expect(result.success).toBe(true);
        });
    });

    describe('deleteMedicalService', () => {
        /**
         * Test Case ID: TC-MED-07
         * Objective: Kiểm tra xóa dịch vụ y tế.
         */
        it('TC-MED-07: nên xóa dịch vụ thành công nếu tồn tại', async () => {
            (medicalServiceDao.getMedicalServiceById as jest.Mock).mockResolvedValue({ id: 'ms1' });
            (medicalServiceDao.deleteMedicalService as jest.Mock).mockResolvedValue(undefined);

            await medicalServiceService.deleteMedicalService('ms1');
            expect(medicalServiceDao.deleteMedicalService).toHaveBeenCalledWith('ms1');
        });
    });
});
