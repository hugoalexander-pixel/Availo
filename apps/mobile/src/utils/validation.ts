import { isValidDateString, isValidTimeString } from "./dateTime";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function isNonEmptyString(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function validateRegisterFields(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};

  if (!isNonEmptyString(input.name)) {
    errors.name = "Nama lengkap wajib diisi.";
  }

  if (!isNonEmptyString(input.email)) {
    errors.email = "Email kampus wajib diisi.";
  } else if (!isValidEmail(input.email)) {
    errors.email = "Format email tidak valid.";
  }

  if (!input.password) {
    errors.password = "Password wajib diisi.";
  } else if (input.password.length < 8) {
    errors.password = "Password minimal 8 karakter.";
  }

  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Konfirmasi password tidak cocok.";
  }

  return errors;
}

export interface ReservationFieldErrors {
  FacilityId?: string;
  Date?: string;
  StartTime?: string;
  EndTime?: string;
  PartySize?: string;
  Purpose?: string;
}

export function validatePartySizeAndPurpose(input: {
  partySize: string;
  purpose: string;
  maxCapacity?: number;
}): Pick<ReservationFieldErrors, "PartySize" | "Purpose"> {
  const errors: Pick<ReservationFieldErrors, "PartySize" | "Purpose"> = {};

  const sizeNum = parsePositiveInt(input.partySize);
  if (!sizeNum) {
    errors.PartySize = "Jumlah peserta harus berupa bilangan bulat minimal 1 orang.";
  } else if (input.maxCapacity !== undefined && sizeNum > input.maxCapacity) {
    errors.PartySize = `Maksimal kapasitas ruangan adalah ${input.maxCapacity} orang.`;
  }

  if (!isNonEmptyString(input.purpose)) {
    errors.Purpose = "Tujuan reservasi wajib diisi.";
  }

  return errors;
}

export function validateCreateReservationFields(input: {
  facilityId: number | null;
  date: string;
  startTime: string;
  endTime: string;
  partySize: string;
  purpose: string;
  maxCapacity?: number;
}): ReservationFieldErrors {
  const errors: ReservationFieldErrors = {};

  if (!input.facilityId) {
    errors.FacilityId = "Pilih ruangan fasilitas terlebih dahulu.";
  }

  if (!isNonEmptyString(input.date) || !isValidDateString(input.date)) {
    errors.Date = "Tanggal tidak valid. Gunakan format YYYY-MM-DD (contoh: 2026-11-01).";
  }

  const startValid = isValidTimeString(input.startTime);
  const endValid = isValidTimeString(input.endTime);
  if (!startValid) {
    errors.StartTime = "Format jam tidak valid (00:00 - 23:59).";
  }
  if (!endValid) {
    errors.EndTime = "Format jam tidak valid (00:00 - 23:59).";
  }
  if (startValid && endValid && input.startTime.trim() >= input.endTime.trim()) {
    errors.EndTime = "Jam selesai harus setelah jam mulai.";
  }

  const shared = validatePartySizeAndPurpose({
    partySize: input.partySize,
    purpose: input.purpose,
    maxCapacity: input.maxCapacity,
  });

  return { ...errors, ...shared };
}
