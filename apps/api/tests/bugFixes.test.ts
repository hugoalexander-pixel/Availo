/**
 * Regression tests for BUG-01 through BUG-05
 */

const mockUserFindUnique = jest.fn();
const mockUserCreate = jest.fn();
const mockFacilityFindUnique = jest.fn();
const mockReservationFindUnique = jest.fn();
const mockReservationFindFirst = jest.fn();
const mockReservationCreate = jest.fn();
const mockNotificationUpdate = jest.fn();
const mockNotificationFindUnique = jest.fn();

jest.mock('../src/utils/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      findUnique: (...args: any[]) => mockUserFindUnique(...args),
      create: (...args: any[]) => mockUserCreate(...args),
    },
    facility: {
      findUnique: (...args: any[]) => mockFacilityFindUnique(...args),
    },
    reservation: {
      findUnique: (...args: any[]) => mockReservationFindUnique(...args),
      findFirst: (...args: any[]) => mockReservationFindFirst(...args),
      create: (...args: any[]) => mockReservationCreate(...args),
    },
    notification: {
      findUnique: (...args: any[]) => mockNotificationFindUnique(...args),
      update: (...args: any[]) => mockNotificationUpdate(...args),
    },
  },
}));

import { AuthController } from '../src/controllers/authController';
import { ReservationController } from '../src/controllers/reservationController';
import { FacilityController } from '../src/controllers/facilityController';
import { NotificationController } from '../src/controllers/notificationController';
import { ReservationService } from '../src/services/reservationService';
import {
  isValidDateString,
  isValidTimeString,
  isValidEmail,
  normalizeEmail,
  parsePositiveInt,
} from '../src/utils/validation';

function mockRes() {
  const res: any = {};
  res.statusCode = 200;
  res.body = null;
  res.status = jest.fn((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((data: any) => {
    res.body = data;
    return res;
  });
  res.send = jest.fn(() => res);
  return res;
}

describe('Regression Tests: Bug Fixes (BUG-01..BUG-05)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Shared Validation Helpers', () => {
    test('parsePositiveInt menolak non-angka, 0, dan negatif', () => {
      expect(parsePositiveInt('12')).toBe(12);
      expect(parsePositiveInt(5)).toBe(5);
      expect(parsePositiveInt('abc')).toBeNull();
      expect(parsePositiveInt('0')).toBeNull();
      expect(parsePositiveInt('-3')).toBeNull();
      expect(parsePositiveInt('1.5')).toBeNull();
    });

    test('isValidDateString menolak tanggal kalender tidak sah', () => {
      expect(isValidDateString('2027-02-28')).toBe(true);
      expect(isValidDateString('2027-99-99')).toBe(false);
      expect(isValidDateString('2027-02-30')).toBe(false);
      expect(isValidDateString('bukan-tanggal')).toBe(false);
    });

    test('isValidTimeString menolak jam di luar 00:00-23:59', () => {
      expect(isValidTimeString('09:30')).toBe(true);
      expect(isValidTimeString('23:59:00')).toBe(true);
      expect(isValidTimeString('25:00')).toBe(false);
      expect(isValidTimeString('10:99')).toBe(false);
    });

    test('normalizeEmail dan isValidEmail bekerja konsisten', () => {
      expect(normalizeEmail('  User1@Kampus.AC.ID ')).toBe('user1@kampus.ac.id');
      expect(isValidEmail('user@kampus.ac.id')).toBe(true);
      expect(isValidEmail('not-an-email')).toBe(false);
    });
  });

  describe('BUG-01 & BUG-05: Auth Register Security & Validation', () => {
    const authController = new AuthController();

    test('BUG-01: register memaksa Role = MAHASISWA walau body mengirim PENGELOLA', async () => {
      mockUserFindUnique.mockResolvedValue(null);
      mockUserCreate.mockImplementation(async ({ data }: any) => ({
        Id: 10,
        ...data,
      }));

      const req: any = {
        body: {
          Name: 'User Biasa',
          Email: 'UserBiasa@Kampus.ac.id',
          Password: 'password123',
          Role: 'PENGELOLA',
        },
        requestId: 'test-req-1',
      };
      const res = mockRes();

      await authController.register(req, res);

      expect(res.statusCode).toBe(201);
      expect(mockUserCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            Email: 'userbiasa@kampus.ac.id',
            Role: 'MAHASISWA',
          }),
        })
      );
      expect(res.body.Data.User.Role).toBe('MAHASISWA');
    });

    test('BUG-05: register menolak nama spasi-saja dan email tidak valid dengan 400', async () => {
      const req: any = {
        body: { Name: '   ', Email: 'not-an-email', Password: 'password123' },
        requestId: 'test-req-2',
      };
      const res = mockRes();

      await authController.register(req, res);

      expect(res.statusCode).toBe(400);
      expect(mockUserCreate).not.toHaveBeenCalled();
    });
  });

  describe('BUG-02: IDOR Ownership Check on Reservations', () => {
    const reservationController = new ReservationController();
    const reservationService = new ReservationService();

    test('BUG-02: GET /reservations/:Id ditolak (403) jika diakses user lain bukan PENGELOLA', async () => {
      mockReservationFindUnique.mockResolvedValue({
        Id: 1,
        UserId: 1,
        FacilityId: 1,
        Status: 'UPCOMING',
        Facility: { Name: 'Ruang 301', Building: { Name: 'Gedung A' } },
        User: { Id: 1, Name: 'Pemilik' },
      });

      const req: any = {
        params: { Id: '1' },
        user: { UserId: 2, Email: 'lain@kampus.ac.id', Role: 'MAHASISWA' },
      };
      const res = mockRes();

      await reservationController.getById(req, res);

      expect(res.statusCode).toBe(403);
    });

    test('BUG-02: GET /reservations/:Id diizinkan untuk PENGELOLA', async () => {
      mockReservationFindUnique.mockResolvedValue({
        Id: 1,
        UserId: 1,
        FacilityId: 1,
        Date: new Date('2027-02-10'),
        StartTime: new Date('2027-02-10T10:00:00'),
        EndTime: new Date('2027-02-10T12:00:00'),
        PartySize: 4,
        Purpose: 'Diskusi',
        Status: 'UPCOMING',
        CreatedAt: new Date(),
        Facility: { Name: 'Ruang 301', Building: { Name: 'Gedung A' } },
        User: { Id: 1, Name: 'Pemilik' },
      });

      const result = await reservationService.getById(1, 99, 'PENGELOLA');
      expect(result.Id).toBe(1);
    });
  });

  describe('BUG-03 & BUG-04: Invalid Date/Time & Non-Numeric IDs Return 400', () => {
    const reservationController = new ReservationController();
    const facilityController = new FacilityController();
    const notificationController = new NotificationController();

    test('BUG-03: POST /reservations dengan tanggal 2027-99-99 mengembalikan 400', async () => {
      const req: any = {
        body: {
          FacilityId: 1,
          Date: '2027-99-99',
          StartTime: '10:00:00',
          EndTime: '12:00:00',
          PartySize: 2,
        },
        user: { UserId: 1, Role: 'MAHASISWA' },
        requestId: 'test-req-3',
      };
      const res = mockRes();

      await reservationController.create(req, res);

      expect(res.statusCode).toBe(400);
      expect(mockReservationCreate).not.toHaveBeenCalled();
    });

    test('BUG-04: parameter :Id non-numerik mengembalikan 400 tanpa memanggil Prisma', async () => {
      const facReq: any = { params: { Id: 'abc' } };
      const facRes = mockRes();
      await facilityController.getById(facReq, facRes);
      expect(facRes.statusCode).toBe(400);
      expect(mockFacilityFindUnique).not.toHaveBeenCalled();

      const resReq: any = { params: { Id: 'abc' }, user: { UserId: 1, Role: 'MAHASISWA' } };
      const resRes = mockRes();
      await reservationController.getById(resReq, resRes);
      expect(resRes.statusCode).toBe(400);
      expect(mockReservationFindUnique).not.toHaveBeenCalled();

      const notifReq: any = { params: { Id: 'abc' }, user: { UserId: 1, Role: 'MAHASISWA' } };
      const notifRes = mockRes();
      await notificationController.markAsRead(notifReq, notifRes);
      expect(notifRes.statusCode).toBe(400);
      expect(mockNotificationFindUnique).not.toHaveBeenCalled();
    });
  });
});
