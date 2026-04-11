/**
 * Chức năng: Bệnh nhân, Hồ sơ khám bệnh
 * Các trường hợp test (SQA): HSKB_01 - HSKB_20 (Logic Backend)
 */
import ehrService from '@src/services/ehr.service';
import medicalRecordService from '@src/services/medical-record.service';
import * as ehrDao from '@src/daos/ehr.dao';
import * as medicalRecordDao from '@src/daos/medical-record.dao';
import fileAssetDao from '@src/daos/fileAsset.dao';
import prisma from '@src/config/prisma';
import { CustomError } from '@src/core/Error';

// Mock các phụ thuộc
jest.mock('@src/daos/ehr.dao');
jest.mock('@src/daos/medical-record.dao');
jest.mock('@src/daos/fileAsset.dao');
jest.mock('@src/daos/visit.dao');
jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: {
        medicalRecord: {
            findMany: jest.fn(),
        },
        user: {
            findFirst: jest.fn(),
        },
        patient: {
            findUnique: jest.fn(),
        }
    }
}));

const PATIENT_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const EHR_ID = 'ehr-123';

describe('MedicalRecord & EHR Service Unit Tests - Hồ sơ khám bệnh', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('EHRService - getEHRByPatientId', () => {
        it('Nên lấy hồ sơ EHR thành công kèm danh sách khám', async () => {
            (ehrDao.findEHRByPatientId as jest.Mock).mockResolvedValue({ id: EHR_ID, patientId: PATIENT_ID, visits: [{ id: 'v1' }] });
            (prisma.medicalRecord.findMany as jest.Mock).mockResolvedValue([{ id: 'mr1', visitId: 'v1' }]);
            (fileAssetDao.getFileAssetsOfMedicalRecord as jest.Mock).mockResolvedValue([]);

            const result = await ehrService.getEHRByPatientId(PATIENT_ID);

            expect(result.id).toBe(EHR_ID);
        });
        it('Nên ném lỗi khi bệnh nhân chưa có hồ sơ EHR', async () => {
            (ehrDao.findEHRByPatientId as jest.Mock).mockResolvedValue(null);

            await expect(ehrService.getEHRByPatientId('none'))
                .rejects.toThrow('Hồ sơ bệnh án chưa được tạo');
        });

        it('[BUG_HSKB_18] Kiểm tra ảnh đại diện bệnh nhân (Lỗi mô phỏng)', async () => {
            // Mock DAO trả về hồ sơ nhưng KHÔNG có ảnh đại diện (giả lập lỗi dữ liệu)
            (ehrDao.findEHRByPatientId as jest.Mock).mockResolvedValue({ 
                id: EHR_ID, 
                patientId: PATIENT_ID, 
                patient: { user: { avatar: null } } // LỖI: Trả về null
            });
            (prisma.user.findFirst as jest.Mock).mockResolvedValue({ avatar: null });

            const result = await ehrService.getEHRByPatientId(PATIENT_ID);

            // KỲ VỌNG: Phải có avatar (not null) => Sẽ FAILED vì thực tế là null
            expect(result.patient.user.avatar).not.toBeNull();
        });
    });

    describe('EHRService - Health Info', () => {
        it('Nên lấy thông tin sức khỏe thành công', async () => {
            (ehrDao.findHealthInfoByPatientId as jest.Mock).mockResolvedValue({ weight: 70, height: 175 });

            const result = await ehrService.getHealthInfoByPatientId(PATIENT_ID);

            expect(result.weight).toBe(70);
        });

        it('Nên cập nhật thông số và tính lại BMI chính xác', async () => {
            const mockUpdate = { weight: 80, height: 180 };
            (ehrDao.updateHealthInfoByPatientId as jest.Mock).mockResolvedValue(mockUpdate);

            const result = await ehrService.updateHealthInfo(PATIENT_ID, mockUpdate);

            // BMI = 80 / (1.8 * 1.8) = 24.69
            expect(result.bmi).toBe(24.69);
        });

        it('Nên ném lỗi khi không tìm thấy thông tin sức khỏe', async () => {
            (ehrDao.findHealthInfoByPatientId as jest.Mock).mockResolvedValue(null);

            await expect(ehrService.getHealthInfoByPatientId(PATIENT_ID))
                .rejects.toThrow('Thông tin sức khỏe chưa được tạo');
        });

        it('Nên ném lỗi Validation khi BMI không hợp lệ (ví dụ quá cao)', async () => {
            const invalidData = { weight: 500, height: 100 }; // BMI cực cao

            await expect(ehrService.updateHealthInfo(PATIENT_ID, invalidData))
                .rejects.toThrow('Chỉ số BMI không hợp lệ');
        });
    });

    describe('MedicalRecordService - getMedicalRecordsList', () => {
        it('Nên lấy danh sách lịch sử khám thành công', async () => {
            (medicalRecordDao.getMedicalRecords as jest.Mock).mockResolvedValue({
                data: [{ id: 'mr1' }],
                pagination: { total: 1 }
            });

            const result = await medicalRecordService.getMedicalRecordsList({ page: '1' });

            expect(result.data).toHaveLength(1);
        });

        it('Nên trả về danh sách trống khi không có bản ghi nào', async () => {
            (medicalRecordDao.getMedicalRecords as jest.Mock).mockResolvedValue({ data: [], pagination: { total: 0 } });

            const result = await medicalRecordService.getMedicalRecordsList({});

            expect(result.data).toHaveLength(0);
        });
    });

    describe('MedicalRecordService - getMedicalRecordById', () => {
        it('Nên xem chi tiết kết quả khám thành công', async () => {
            const mockRecord = { id: 'mr1', doctorId: 'doc-1', fileAssets: [] };
            (medicalRecordDao.findMedicalRecordById as jest.Mock).mockResolvedValue(mockRecord);

            const result = await medicalRecordService.getMedicalRecordById('mr1');

            expect(result.id).toBe('mr1');
        });

        it('Nên ném lỗi 403 khi bác sĩ không có quyền xem hồ sơ (nếu truyền doctorId sai)', async () => {
            (medicalRecordDao.findMedicalRecordById as jest.Mock).mockResolvedValue({ id: 'mr1', doctorId: 'doc-correct' });

            await expect(medicalRecordService.getMedicalRecordById('mr1', 'doc-wrong'))
                .rejects.toThrow('You do not have permission');
        });
    });
});
