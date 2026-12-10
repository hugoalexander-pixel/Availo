import { Request, Response } from 'express';
import { FacilityService } from '../services/facilityService';
import { FacilityType } from '@prisma/client';
import { isValidDateString, parsePositiveInt } from '../utils/validation';

const facilityService = new FacilityService();

export class FacilityController {
  async list(req: Request, res: Response) {
    try {
      const buildingId = req.query.buildingId !== undefined ? parsePositiveInt(req.query.buildingId) : undefined;
      if (req.query.buildingId !== undefined && buildingId === null) {
        res.status(400).json({ Message: 'Parameter buildingId harus berupa bilangan bulat positif.' });
        return;
      }

      const minCapacity = req.query.minCapacity !== undefined ? parsePositiveInt(req.query.minCapacity) : undefined;
      if (req.query.minCapacity !== undefined && minCapacity === null) {
        res.status(400).json({ Message: 'Parameter minCapacity harus berupa bilangan bulat positif.' });
        return;
      }

      const date = req.query.date as string | undefined;
      if (date !== undefined && !isValidDateString(date)) {
        res.status(400).json({ Message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' });
        return;
      }

      const filters = {
        buildingId: buildingId ?? undefined,
        type: req.query.type as FacilityType | undefined,
        minCapacity: minCapacity ?? undefined,
        search: req.query.search as string | undefined,
        date,
        time: req.query.time as string | undefined,
      };

      const facilities = await facilityService.list(filters);
      res.json({ Data: facilities, Total: facilities.length, Message: 'Data fasilitas berhasil dimuat.' });
    } catch {
      res.status(500).json({ Message: 'Gagal memuat data fasilitas.' });
    }
  }

  async getById(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID fasilitas harus berupa bilangan bulat positif.' });
        return;
      }
      const facility = await facilityService.getById(id);
      res.json({ Data: facility });
    } catch (err: any) {
      if (err.message === 'FACILITY_NOT_FOUND') {
        res.status(404).json({ Message: 'Fasilitas tidak ditemukan.' });
        return;
      }
      res.status(500).json({ Message: 'Gagal memuat detail fasilitas.' });
    }
  }

  async create(req: Request, res: Response) {
    try {
      const facility = await facilityService.create(req.body);
      res.status(201).json({ Data: facility, Message: 'Fasilitas berhasil ditambahkan.' });
    } catch {
      res.status(500).json({ Message: 'Gagal menambahkan fasilitas.' });
    }
  }

  async update(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID fasilitas harus berupa bilangan bulat positif.' });
        return;
      }
      const facility = await facilityService.update(id, req.body);
      res.json({ Data: facility, Message: 'Fasilitas berhasil diperbarui.' });
    } catch {
      res.status(500).json({ Message: 'Gagal memperbarui fasilitas.' });
    }
  }

  async delete(req: Request, res: Response) {
    try {
      const id = parsePositiveInt(req.params.Id);
      if (!id) {
        res.status(400).json({ Message: 'ID fasilitas harus berupa bilangan bulat positif.' });
        return;
      }
      await facilityService.delete(id);
      res.status(204).send();
    } catch {
      res.status(500).json({ Message: 'Gagal menghapus fasilitas.' });
    }
  }
}
