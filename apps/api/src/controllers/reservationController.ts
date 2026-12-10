import { Request, Response } from 'express';
import { ReservationService } from '../services/reservationService';
import { logger } from '../utils/logger';
import { isValidDateString, isValidTimeString, parsePositiveInt } from '../utils/validation';

const reservationService = new ReservationService();

export class ReservationController {
  async create(req: Request, res: Response) {
    const { FacilityId, Date, StartTime, EndTime, PartySize, Purpose } = req.body;

    try {
      const facilityId = parsePositiveInt(FacilityId);
      if (!facilityId || !Date || !StartTime || !EndTime || PartySize === undefined || PartySize === null) {
        logger.warn('Pembuatan reservasi gagal: data wajib tidak lengkap', {
          requestId: req.requestId,
          userId: req.user?.UserId,
        });
        res.status(400).json({ Message: 'FacilityId, Date, StartTime, EndTime, dan PartySize wajib diisi.' });
        return;
      }

      if (!isValidDateString(Date)) {
        res.status(400).json({ Message: 'Format atau tanggal reservasi tidak valid (gunakan YYYY-MM-DD).' });
        return;
      }

      if (!isValidTimeString(StartTime) || !isValidTimeString(EndTime)) {
        res.status(400).json({ Message: 'Format jam reservasi tidak valid (gunakan HH:mm pada 00:00-23:59).' });
        return;
      }

      if (typeof PartySize !== 'number' || !Number.isInteger(PartySize) || PartySize < 1) {
        logger.warn('Pembuatan reservasi gagal: partySize tidak valid', {
          requestId: req.requestId,
          partySize: PartySize,
        });
        res.status(400).json({ Message: 'Jumlah peserta harus minimal 1 orang.' });
        return;
      }

      const result = await reservationService.create({
        UserId: req.user!.UserId,
        FacilityId: facilityId,
        Date: Date.trim(),
        StartTime: StartTime.trim(),
        EndTime: EndTime.trim(),
        PartySize,
        Purpose,
      });

      logger.info('Reservasi berhasil dibuat', {
        requestId: req.requestId,
        reservationId: result.Id,
        userId: req.user!.UserId,
        facilityId: FacilityId,
        date: Date,
      });

      res.status(201).json({ Data: result, Message: 'Reservasi berhasil dibuat.' });
    } catch (err: any) {
      const errorMap: Record<string, { status: number; message: string }> = {
        FACILITY_NOT_FOUND: { status: 404, message: 'Fasilitas tidak ditemukan.' },
        CAPACITY_EXCEEDED: { status: 400, message: 'Jumlah peserta melebihi kapasitas ruangan.' },
        INVALID_DATE: { status: 400, message: 'Format atau tanggal reservasi tidak valid.' },
        INVALID_TIME_FORMAT: { status: 400, message: 'Format jam reservasi tidak valid.' },
        INVALID_TIME_RANGE: { status: 400, message: 'Waktu selesai harus setelah waktu mulai.' },
        DATE_IN_PAST: { status: 400, message: 'Tanggal reservasi tidak boleh di masa lalu.' },
        RESERVATION_CONFLICT: { status: 409, message: 'Sudah ada reservasi lain di slot waktu tersebut.' },
      };

      const mapped = errorMap[err.message];
      if (mapped) {
        logger.warn('Pembuatan reservasi ditolak oleh validasi bisnis', {
          requestId: req.requestId,
          userId: req.user?.UserId,
          facilityId: FacilityId,
          reason: mapped.message,
        });
        res.status(mapped.status).json({ Message: mapped.message });
        return;
      }

      logger.error('Pembuatan reservasi gagal karena kesalahan server', {
        requestId: req.requestId,
        error: err.message,
      });
      res.status(500).json({ Message: 'Terjadi kesalahan saat membuat reservasi.' });
    }
  }

  async getMyReservations(req: Request, res: Response) {
    try {
      const status = req.query.status as string | undefined;
      const reservations = await reservationService.getMyReservations(req.user!.UserId, status);
      res.json({ Data: reservations, Total: reservations.length, Message: 'Data reservasi berhasil dimuat.' });
    } catch {
      res.status(500).json({ Message: 'Gagal memuat data reservasi.' });
    }
  }

  async getById(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID reservasi harus berupa bilangan bulat positif.' });
        return;
      }
      const reservation = await reservationService.getById(id, req.user!.UserId, req.user!.Role);
      res.json({ Data: reservation });
    } catch (err: any) {
      if (err.message === 'RESERVATION_NOT_FOUND') {
        res.status(404).json({ Message: 'Reservasi tidak ditemukan.' });
        return;
      }
      if (err.message === 'NOT_OWNER') {
        res.status(403).json({ Message: 'Anda tidak memiliki akses untuk melihat reservasi ini.' });
        return;
      }
      res.status(500).json({ Message: 'Gagal memuat detail reservasi.' });
    }
  }

  async update(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID reservasi harus berupa bilangan bulat positif.' });
        return;
      }
      const { PartySize, Purpose } = req.body;
      const result = await reservationService.update(id, req.user!.UserId, { PartySize, Purpose }, req.user!.Role);

      logger.info('Reservasi berhasil diperbarui', {
        requestId: req.requestId,
        reservationId: id,
        userId: req.user!.UserId,
      });

      res.json({ Data: result, Message: 'Reservasi berhasil diperbarui.' });
    } catch (err: any) {
      const errorMap: Record<string, { status: number; message: string }> = {
        RESERVATION_NOT_FOUND: { status: 404, message: 'Reservasi tidak ditemukan.' },
        NOT_OWNER: { status: 403, message: 'Anda tidak memiliki akses untuk mengubah reservasi ini.' },
        CANNOT_EDIT: { status: 400, message: 'Hanya reservasi berstatus UPCOMING yang dapat diubah.' },
        CAPACITY_EXCEEDED: { status: 400, message: 'Jumlah peserta melebihi kapasitas ruangan.' },
        INVALID_PARTY_SIZE: { status: 400, message: 'Jumlah peserta minimal 1 orang.' },
      };

      const mapped = errorMap[err.message];
      if (mapped) {
        logger.warn('Pembaruan reservasi ditolak', {
          requestId: req.requestId,
          reservationId: req.params.Id,
          reason: mapped.message,
        });
        res.status(mapped.status).json({ Message: mapped.message });
        return;
      }
      res.status(500).json({ Message: 'Terjadi kesalahan saat memperbarui reservasi.' });
    }
  }

  async cancel(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID reservasi harus berupa bilangan bulat positif.' });
        return;
      }
      const result = await reservationService.cancel(id, req.user!.UserId, req.user!.Role);

      logger.info('Reservasi berhasil dibatalkan', {
        requestId: req.requestId,
        reservationId: id,
        userId: req.user!.UserId,
      });

      res.json({ Data: result, Message: 'Reservasi berhasil dibatalkan.' });
    } catch (err: any) {
      const errorMap: Record<string, { status: number; message: string }> = {
        RESERVATION_NOT_FOUND: { status: 404, message: 'Reservasi tidak ditemukan.' },
        NOT_OWNER: { status: 403, message: 'Anda tidak memiliki akses untuk membatalkan reservasi ini.' },
        CANNOT_CANCEL: { status: 400, message: 'Hanya reservasi berstatus UPCOMING yang dapat dibatalkan.' },
      };

      const mapped = errorMap[err.message];
      if (mapped) {
        logger.warn('Pembatalan reservasi ditolak', {
          requestId: req.requestId,
          reservationId: req.params.Id,
          reason: mapped.message,
        });
        res.status(mapped.status).json({ Message: mapped.message });
        return;
      }
      res.status(500).json({ Message: 'Terjadi kesalahan saat membatalkan reservasi.' });
    }
  }

  async earlyEnd(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID reservasi harus berupa bilangan bulat positif.' });
        return;
      }
      const result = await reservationService.earlyEnd(id, req.user!.UserId, req.user!.Role);

      logger.info('Reservasi diakhiri lebih awal (ruangan dibebaskan)', {
        requestId: req.requestId,
        reservationId: id,
        userId: req.user!.UserId,
      });

      res.json({ Data: result, Message: 'Ruangan telah dibebaskan. Terima kasih!' });
    } catch (err: any) {
      const errorMap: Record<string, { status: number; message: string }> = {
        RESERVATION_NOT_FOUND: { status: 404, message: 'Reservasi tidak ditemukan.' },
        NOT_OWNER: { status: 403, message: 'Anda tidak memiliki akses untuk mengakhiri reservasi ini.' },
        CANNOT_EARLY_END: { status: 400, message: 'Hanya reservasi berstatus UPCOMING atau ACTIVE yang dapat diakhiri lebih awal.' },
      };

      const mapped = errorMap[err.message];
      if (mapped) {
        logger.warn('Pengakhiran reservasi lebih awal ditolak', {
          requestId: req.requestId,
          reservationId: req.params.Id,
          reason: mapped.message,
        });
        res.status(mapped.status).json({ Message: mapped.message });
        return;
      }
      res.status(500).json({ Message: 'Terjadi kesalahan saat mengakhiri reservasi.' });
    }
  }

  async getFacilityReservations(req: Request, res: Response) {
    try {
      const facilityId = parsePositiveInt(req.params.Id);
      if (!facilityId) {
        res.status(400).json({ Message: 'ID fasilitas harus berupa bilangan bulat positif.' });
        return;
      }
      const date = req.query.date as string | undefined;
      if (date !== undefined && !isValidDateString(date)) {
        res.status(400).json({ Message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' });
        return;
      }
      const reservations = await reservationService.getFacilityReservations(facilityId, date);
      res.json({ Data: reservations, Total: reservations.length });
    } catch {
      res.status(500).json({ Message: 'Gagal memuat reservasi fasilitas.' });
    }
  }
}
