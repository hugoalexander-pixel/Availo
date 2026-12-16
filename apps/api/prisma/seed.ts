import { PrismaClient, Role, FacilityType } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const pengelola = await prisma.user.upsert({
    where: { Email: 'pengelola@kampus.ac.id' },
    update: {},
    create: {
      Name: 'Admin Pengelola',
      Email: 'pengelola@kampus.ac.id',
      Password: passwordHash,
      Role: Role.PENGELOLA,
    },
  });

  const mahasiswa = await prisma.user.upsert({
    where: { Email: 'mahasiswa@kampus.ac.id' },
    update: {},
    create: {
      Name: 'Budi Santoso',
      Email: 'mahasiswa@kampus.ac.id',
      Password: passwordHash,
      Role: Role.MAHASISWA,
    },
  });

  const budi = await prisma.user.upsert({
    where: { Email: 'budi@kampus.ac.id' },
    update: {},
    create: {
      Name: 'Budi Santoso',
      Email: 'budi@kampus.ac.id',
      Password: passwordHash,
      Role: Role.MAHASISWA,
    },
  });

  const buildingsData = [
    { Name: 'Gedung A', Code: 'GD-A', Description: 'Gedung perkuliahan dan diskusi A' },
    { Name: 'Gedung B', Code: 'GD-B', Description: 'Gedung laboratorium dan kelas B' },
  ];

  const buildings = [];
  for (const b of buildingsData) {
    const building = await prisma.building.upsert({
      where: { Code: b.Code },
      update: {},
      create: b,
    });
    buildings.push(building);
  }

  const amenitiesData = [
    { Name: 'Whiteboard', Icon: '📝' },
    { Name: 'AC', Icon: '❄️' },
    { Name: 'Wi-Fi', Icon: '📶' },
    { Name: 'Proyektor', Icon: '📽️' },
    { Name: 'Sound System', Icon: '🔊' },
    { Name: 'Komputer', Icon: '💻' },
    { Name: 'Stop Kontak', Icon: '🔌' },
  ];

  const amenities = [];
  for (const a of amenitiesData) {
    const amenity = await prisma.amenity.upsert({
      where: { Name: a.Name },
      update: {},
      create: a,
    });
    amenities.push(amenity);
  }

  const amenityMap: Record<string, number> = {};
  for (const a of amenities) {
    amenityMap[a.Name] = a.Id;
  }

  const classroomSpecs = [
    // Gedung A: 5 + 15 + 20 + 10 = 50 kelas
    { building: buildings[0], prefix: 'A', floor: 0, floorCode: 'G', count: 5, floorLabel: 'Area Ground Floor', capacity: 36 },
    { building: buildings[0], prefix: 'A', floor: 1, floorCode: '1', count: 15, floorLabel: 'Area lantai 1', capacity: 40 },
    { building: buildings[0], prefix: 'A', floor: 2, floorCode: '2', count: 20, floorLabel: 'Area lantai 2', capacity: 40 },
    { building: buildings[0], prefix: 'A', floor: 3, floorCode: '3', count: 10, floorLabel: 'Area lantai 3', capacity: 36 },
    // Gedung B: 3 + 6 + 5 + 3 = 17 kelas
    { building: buildings[1], prefix: 'B', floor: 0, floorCode: 'G', count: 3, floorLabel: 'Area Ground Floor', capacity: 36 },
    { building: buildings[1], prefix: 'B', floor: 1, floorCode: '1', count: 6, floorLabel: 'Area lantai 1', capacity: 40 },
    { building: buildings[1], prefix: 'B', floor: 2, floorCode: '2', count: 5, floorLabel: 'Area lantai 2', capacity: 36 },
    { building: buildings[1], prefix: 'B', floor: 3, floorCode: '3', count: 3, floorLabel: 'Area lantai 3', capacity: 32 },
  ];

  const facilitiesData = classroomSpecs.flatMap((spec) =>
    Array.from({ length: spec.count }, (_, idx) => {
      const code = `${spec.prefix}${spec.floorCode}${String(idx + 1).padStart(2, '0')}`;
      return {
        Name: code,
        BuildingId: spec.building.Id,
        Type: FacilityType.RUANG_KELAS,
        Capacity: spec.capacity,
        Floor: spec.floor,
        Description: `Ruang kelas ${code} • ${spec.floorLabel} ${spec.building.Name}`,
        amenities: ['Proyektor', 'Whiteboard', 'AC', 'Wi-Fi', 'Stop Kontak'],
      };
    })
  );

  const validClassroomKeys = new Set(
    facilitiesData.map((f) => `${f.BuildingId}:${f.Name}`)
  );

  // Hapus hanya ruang kelas lama yang tidak termasuk daftar baru dan tidak punya reservasi,
  // sehingga fasilitas non-kelas serta data reservasi yang sudah ada tetap aman.
  const existingClassrooms = await prisma.facility.findMany({
    where: { Type: FacilityType.RUANG_KELAS },
    select: {
      Id: true,
      Name: true,
      BuildingId: true,
      Reservations: { select: { Id: true }, take: 1 },
    },
  });

  for (const oldClass of existingClassrooms) {
    if (!validClassroomKeys.has(`${oldClass.BuildingId}:${oldClass.Name}`) && oldClass.Reservations.length === 0) {
      await prisma.facility.delete({ where: { Id: oldClass.Id } });
    }
  }

  for (const f of facilitiesData) {
    const { amenities: amenityNames, ...facilityData } = f;
    const existing = await prisma.facility.findFirst({
      where: {
        Name: facilityData.Name,
        BuildingId: facilityData.BuildingId,
      },
    });

    const facility = existing
      ? await prisma.facility.update({
          where: { Id: existing.Id },
          data: facilityData,
        })
      : await prisma.facility.create({ data: facilityData });

    for (const amenityName of amenityNames) {
      const amenityId = amenityMap[amenityName];
      if (!amenityId) continue;
      await prisma.facilityAmenity.upsert({
        where: {
          FacilityId_AmenityId: {
            FacilityId: facility.Id,
            AmenityId: amenityId,
          },
        },
        update: {},
        create: {
          FacilityId: facility.Id,
          AmenityId: amenityId,
        },
      });
    }
  }

  console.log('Seed selesai!');
  console.log(`  Users: ${pengelola.Name}, ${mahasiswa.Name}`);
  console.log(`  Buildings: ${buildings.length}`);
  console.log(`  Amenities: ${amenities.length}`);
  console.log(`  Facilities: ${facilitiesData.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
