/**
 * Chức năng: Admin Quản lý lịch hẹn
 * Các trường hợp test (SQA): 8 cases (4 hàm x 2 cases)
 */
import appointmentService from '@src/services/appointment.service';
import appointmentDao from '@src/daos/appointment.dao';
import doctorDao from '@src/daos/doctor.dao';
import notificationService from '@src/services/notification.service';
import prisma from '@src/config/prisma';
import { CustomError } from '@src/core/Error';

// Mock các phụ thuộc
jest.mock('@src/daos/appointment.dao');
jest.mock('@src/daos/doctor.dao');
jest.mock('@src/daos/doctor-service.dao');
jest.mock('@src/services/notification.service');
jest.mock('@src/config/prisma', () => ({
    $transaction: jest.fn((callback) => callback(mockPrismaTransaction)),
    $queryRaw: jest.fn(),
    appointment: {
        count: jest.fn(),
        create: jest.fn(),
    }
}));

const mockPrismaTransaction = {
    $queryRaw: jest.fn(),
    appointment: {
        count: jest.fn(),
        create: jest.fn(),
    }
};

// UUIDs
const ADMIN_ID = '3e4f5a6b-7c8d-9e0f-a1b2-c3d4e5f6g7h8';
const DOCTOR_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const PATIENT_ID = '550e8400-e29b-41d4-a716-446655440000';
const APP_ID = '7a1b3c4d-5e6f-7a8b-9c0d-e1f2a3b4c5d6';

const createFullMockApp = (overrides = {}) => ({
    id: APP_ID,
    startTime: new Date(Date.now() + 86400000),
    status: 'pending',
    patientId: PATIENT_ID,
    doctorId: DOCTOR_ID,
    patient: { user: { name: { firstName: 'Van', lastName: 'A' }, email: 'p@test.com' } },
    doctor: { staff: { user: { name: { firstName: 'John', lastName: 'Doe' } } } },
    ...overrides
});

describe('AppointmentService Unit Tests - Admin Quản lý (Rút gọn)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getAppointments', () => {
        it('Admin nên lấy được toàn bộ danh sách lịch hẹn thành công', async () => {
            (appointmentDao.getAppointments as jest.Mock).mockResolvedValue({
                data: [createFullMockApp()],
                metadata: { totalItems: 100, page: 1, totalPages: 10 }
            });

            const result = await appointmentService.getAppointments({ page: '1', limit: '10' });

            expect(result.pagination.totalItems).toBe(100);
            expect(appointmentDao.getAppointments).toHaveBeenCalled();
        });

        it('Admin nên lọc được lịch hẹn theo khoảng ngày thành công', async () => {
            (appointmentDao.getAppointments as jest.Mock).mockResolvedValue({ data: [], metadata: {} });

            await appointmentService.getAppointments({ fromDate: '2026-01-01', toDate: '2026-01-31' });

            expect(appointmentDao.getAppointments).toHaveBeenCalledWith(expect.objectContaining({
                fromDate: expect.any(Date),
                toDate: expect.any(Date)
            }));
        });

        it('[BUG_AD_01] Tìm kiếm lịch hẹn theo tên bệnh nhân "Van A" không ra kết quả (Lỗi mô phỏng)', async () => {
            // Mock DAO trả về rỗng dù thực tế có bệnh nhân tên Van A
            (appointmentDao.getAppointments as jest.Mock).mockResolvedValue({
                data: [],
                metadata: { totalItems: 0, page: 1, totalPages: 0 }
            });

            const result = await appointmentService.getAppointments({ search: 'Van A' });

            // KỲ VỌNG: Tìm theo tên phải có kết quả (> 0) => Sẽ FAILED vì thực tế trả về 0
            expect(result.appointments.length).toBeGreaterThan(0);
        });
    });

    describe('createAppointment', () => {
        const mockData = {
            doctorId: DOCTOR_ID,
            patientId: PATIENT_ID,
            startTime: '2030-01-01T10:00:00Z',
            reason: 'Admin đặt lịch hộ bệnh nhân'
        };

        it('Admin đặt lịch hộ thành công khi không có xung đột', async () => {
            (doctorDao.getDoctorById as jest.Mock).mockResolvedValue({ userId: DOCTOR_ID });
            (appointmentDao.hasConflictingAppointment as jest.Mock).mockResolvedValue(false);
            
            mockPrismaTransaction.$queryRaw.mockResolvedValue([{ user_id: DOCTOR_ID }]);
            mockPrismaTransaction.appointment.count.mockResolvedValue(0);
            mockPrismaTransaction.appointment.create.mockResolvedValue(createFullMockApp());

            const result = await appointmentService.createAppointment(mockData, ADMIN_ID);

            expect(result.id).toBe(APP_ID);
        });

        it('Admin đặt lịch thất bại khi slot đã đầy', async () => {
            (doctorDao.getDoctorById as jest.Mock).mockResolvedValue({ userId: DOCTOR_ID });
            
            mockPrismaTransaction.$queryRaw.mockResolvedValue([{ user_id: DOCTOR_ID }]);
            mockPrismaTransaction.appointment.count.mockResolvedValue(1); // Giả định maxSlot = 1
            
            // Trong service logic, if scheduleId is not provided, it count conflicts
            // If we provide scheduleId, it checks maxSlot
            const dataWithSchedule = { ...mockData, scheduleId: '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b' };
            mockPrismaTransaction.$queryRaw.mockResolvedValue([{ id: dataWithSchedule.scheduleId, max_slot: 1, start_time: new Date('2030-01-01T00:00:00Z'), end_time: new Date('2030-01-02T00:00:00Z') }]);

            await expect(appointmentService.createAppointment(dataWithSchedule, ADMIN_ID))
                .rejects.toThrow('Slot thời gian này đã đầy');
        });
    });

    describe('updateAppointment', () => {
        it('Admin cập nhật lịch hẹn thành công (Vượt qua quy tắc 24h)', async () => {
            const mockApp = createFullMockApp({ startTime: new Date(Date.now() + 3600000) }); // Chỉ còn 1h nữa khám
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, notes: 'Admin updated' });

            const result = await appointmentService.updateAppointment(APP_ID, { notes: 'Admin updated' }, 'admin');

            expect(result.notes).toBe('Admin updated');
        });

        it('Admin cập nhật thất bại khi ID lịch hẹn không tồn tại', async () => {
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(null);

            await expect(appointmentService.updateAppointment('none', {}, 'admin'))
                .rejects.toThrow('Không tìm thấy appointment');
        });
    });

    describe('approveAppointment / rejectAppointment', () => {
        it('Admin phê duyệt lịch hẹn thành công', async () => {
            const mockApp = createFullMockApp();
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'confirmed' });

            const result = await appointmentService.approveAppointment(APP_ID, {}, 'admin');

            expect(result.status).toBe('confirmed');
        });

        it('Admin từ chối lịch hẹn thành công', async () => {
            const mockApp = createFullMockApp();
            (appointmentDao.getAppointmentById as jest.Mock).mockResolvedValue(mockApp);
            (appointmentDao.updateAppointment as jest.Mock).mockResolvedValue({ ...mockApp, status: 'rejected' });

            const result = await appointmentService.rejectAppointment(APP_ID, { reasonCancel: 'Lý do từ chối trên mười ký tự' }, 'admin');

            expect(result.status).toBe('rejected');
        });
    });
});
