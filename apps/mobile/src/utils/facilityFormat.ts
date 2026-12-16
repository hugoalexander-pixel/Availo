/**
 * Menentukan nomor lantai berdasarkan kode ruangan atau nilai Floor dari database.
 * - Kode berawalan AG / BG -> 0 (Ground Floor)
 * - Digit pertama setelah huruf gedung (misal A115 -> 1) -> lantai tersebut
 * - Fallback ke nilai floor dari database
 */
export function resolveFacilityFloor(floor: number, roomCode?: string): number {
  if (roomCode) {
    const trimmed = roomCode.trim().toUpperCase();
    if (/^[A-Z]G/.test(trimmed)) {
      return 0;
    }
    const match = trimmed.match(/^[A-Z](\d)/);
    if (match) {
      return Number(match[1]);
    }
  }
  return floor;
}

/**
 * Mengembalikan keterangan lantai yang mudah dipahami dari nilai Floor atau kode ruangan.
 * Contoh: Floor 0 / kode "AG01" -> "Area Ground Floor", Floor 1 / kode "A115" -> "Area lantai 1".
 */
export function getFloorLabel(floor: number, roomCode?: string): string {
  const resolved = resolveFacilityFloor(floor, roomCode);
  if (resolved === 0) {
    return "Area Ground Floor";
  }
  return `Area lantai ${resolved}`;
}
