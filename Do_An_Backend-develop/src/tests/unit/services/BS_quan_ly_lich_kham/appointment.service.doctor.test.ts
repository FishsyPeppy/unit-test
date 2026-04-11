/**
 * Chức năng: Bác sĩ Quản lý lịch khám
 * Các trường hợp test (SQA): 12 cases (6 hàm x 2 cases)
 */
import appointmentService from '@src/services/appointment.service';
import appointmentDao from '@src/daos/appointment.dao';
import notificationService from '@src/services/notification.service';
import { CustomError, ValidationError } from '@src/core/Error';

// Mock các phụ thuộc
jest.mock('@src/daos/appointment.dao');
jest.mock('@src/services/notification.service');

// UUIDs giả định
const DOCTOR_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const PATIENT_ID = '550e8400-e29b-41d4-a716-446655440000';
const APP_ID = '7a1b3c4d-5e6f-7a8b-9c0d-e1f2a3b4c5d6';

// Helper tạo mock appointment đầy đủ để format không bị lỗi
const createFullMockApp = (overrides = {}) => ({
    id: APP_ID,
    startTime: new Date(Date.now() + 172800000), // +48h để bypass quy tắc 24h
    endTime: new Date(Date.now() + 172800000 + 1800000),
    status: 'pending',
    reason: 'Lý do khám bệnh hợp lệ dài trên 10 ký tự',
    notes: 'Ghi chú ban đầu',
    patientId: PATIENT_ID,
    doctorId: DOCTOR_ID,
    patient: {
        userId: PATIENT_ID,
        patientId: 'PAT-001',
        user: { email: 'patient@test.com', phone: '0123456789', avatar: null, name: { firstName: 'Van', lastName: 'A' } }
    },
    doctor: {
        userId: DOCTOR_ID,
        specialization: 'Nội khoa',
        level: 'Bác sĩ',
        staff: { user: { avatar: null, name: { firstName: 'John', lastName: 'Doe' } } }
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides
});

describe('AppointmentService Unit Tests - Bác sĩ Quản lý (Đầy đủ)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getAppointments', () => {
        it('Nên lấy danh sách lịch hẹn của bác sĩ thành công', async () => {
            (appointmentDao.getAppointments as jest.Mock).mockResolvedValue({
                data: [createFullMockApp()],
                metadata: { totalItems: 1 }
            });

            const result = await appointmentService.getAppointments({ doctorId: DOCTOR_ID });

            expect(result.appointments).toHaveLength(1);
        });

        it('Nên ném lỗi ValidationError khi ngày bắt đầu lớn hơn ngày kết thúc', async () => {
            await expect(appointmentService.getAppointments({ fromDate: '2030-12-31', toDate: '2030-01-01' }))
                .rejects.toThrow('fromDate phải nhỏ hơn hoặc bằng toDate');
        });
    });

    describe('getAppointmentById', () => {
        it('Nên lấy chi tiết lịch hẹn thành công', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(createFullMockApp());

            const result = await appointmentService.getAppointmentById(APP_ID);

            expect(result.id).toBe(APP_ID);
        });

        it('Nên ném lỗi 404 khi ID lịch hẹn không tồn tại', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(null);

            await expect(appointmentService.getAppointmentById(APP_ID))
                .rejects.toThrow('Không tìm thấy appointment');
        });
    });

    describe('approveAppointment', () => {        it('Nên phê duyệt lịch hẹn thành công (status chuyển confirmed)', async () => {
            const mockApp = createFullMockApp({ status: 'pending' });
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'confirmed' });

            const result = await appointmentService.approveAppointment(APP_ID, { notes: 'Bác sĩ đã xác nhận' }, 'doctor');

            expect(result.status).toBe('confirmed');
            expect(notificationService.createAndEmit).toHaveBeenCalled();
        });

        it('[BUG_BS_01] Bác sĩ đã nhấn Duyệt nhưng trạng thái vẫn là Pending (Lỗi mô phỏng)', async () => {
            const mockApp = createFullMockApp({ status: 'pending' });
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            
            // GIẢ LẬP LỖI: DAO cập nhật thất bại hoặc trả về dữ liệu cũ
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'pending' });

            const result = await appointmentService.approveAppointment(APP_ID, {}, 'doctor');

            // KỲ VỌNG: Phải là 'confirmed' => Sẽ FAILED vì thực tế trả về 'pending'
            expect(result.status).toBe('confirmed');
        });

        it('Nên ném lỗi khi phê duyệt lịch không ở trạng thái pending', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(createFullMockApp({ status: 'confirmed' }));

            await expect(appointmentService.approveAppointment(APP_ID, {}, 'doctor'))
                .rejects.toThrow('Chỉ có thể duyệt appointment đang ở trạng thái pending');
        });
    });

    describe('rejectAppointment', () => {
        it('Nên từ chối lịch hẹn với lý do hợp lệ', async () => {
            const mockApp = createFullMockApp({ status: 'pending' });
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'rejected' });

            const result = await appointmentService.rejectAppointment(APP_ID, { reasonCancel: 'Bác sĩ bận lịch phẫu thuật đột xuất' }, 'doctor');

            expect(result.status).toBe('rejected');
            expect(notificationService.createAndEmit).toHaveBeenCalled();
        });

        it('Nên ném lỗi khi không có quyền (ví dụ Role là patient)', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(createFullMockApp({ status: 'pending' }));

            await expect(appointmentService.rejectAppointment(APP_ID, { reasonCancel: 'Lý do dài trên 10 ký tự' }, 'patient'))
                .rejects.toThrow('Chỉ bác sĩ hoặc admin mới có quyền từ chối');
        });
    });

    describe('cancelAppointment', () => {
        it('Nên bác sĩ hủy lịch thành công', async () => {
            const mockApp = createFullMockApp();
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.cancelAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'cancelled' });

            const result = await appointmentService.cancelAppointment(APP_ID, { reason: 'BS dời lịch công tác' }, 'doctor');

            expect(result.status).toBe('cancelled');
            expect(notificationService.createAndEmit).toHaveBeenCalled();
        });

        it('Nên ném lỗi khi hủy một lịch đã quá hạn hoặc không tồn tại', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(null);

            await expect(appointmentService.cancelAppointment(APP_ID, { reason: 'Lý do dài đủ mười ký tự' }, 'doctor'))
                .rejects.toThrow('Không tìm thấy appointment');
        });
    });

    describe('updateAppointment', () => {
        it('Nên cập nhật ghi chú thành công', async () => {
            const mockApp = createFullMockApp();
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, notes: 'Đã khám xong' });

            const result = await appointmentService.updateAppointment(APP_ID, { notes: 'Đã khám xong' }, 'doctor');

            expect(result.notes).toBe('Đã khám xong');
        });

        it('Nên ném lỗi khi cập nhật lịch hẹn hủn/hoàn thành (nếu status không phù hợp)', async () => {
             // Giả định logic updateAppointment kiểm tra status hoặc Rules
             (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(createFullMockApp({ startTime: new Date(Date.now() - 1000) })); // startTime trong quá khứ

             await expect(appointmentService.updateAppointment(APP_ID, { notes: 'N/A' }, 'patient'))
                .rejects.toThrow('Không thể sửa/hủy appointment đã qua thời gian');
        });
    });
});
