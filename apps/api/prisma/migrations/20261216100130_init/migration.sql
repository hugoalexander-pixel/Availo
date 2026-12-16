-- CreateEnum
CREATE TYPE "Role" AS ENUM ('MAHASISWA', 'PENGELOLA');

-- CreateEnum
CREATE TYPE "FacilityType" AS ENUM ('RUANG_KELAS', 'RUANG_DISKUSI', 'LABORATORIUM', 'AULA', 'RUANG_RAPAT');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EARLY_ENDED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('FACILITY_AVAILABLE', 'RESERVATION_REMINDER', 'RESERVATION_CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "Id" SERIAL NOT NULL,
    "Name" TEXT NOT NULL,
    "Email" TEXT NOT NULL,
    "Password" TEXT NOT NULL,
    "Role" "Role" NOT NULL DEFAULT 'MAHASISWA',
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Building" (
    "Id" SERIAL NOT NULL,
    "Name" TEXT NOT NULL,
    "Code" TEXT NOT NULL,
    "Description" TEXT,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Building_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Facility" (
    "Id" SERIAL NOT NULL,
    "BuildingId" INTEGER NOT NULL,
    "Name" TEXT NOT NULL,
    "Type" "FacilityType" NOT NULL,
    "Capacity" INTEGER NOT NULL,
    "Floor" INTEGER NOT NULL,
    "Description" TEXT,
    "ImageUrl" TEXT,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Amenity" (
    "Id" SERIAL NOT NULL,
    "Name" TEXT NOT NULL,
    "Icon" TEXT,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Amenity_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "FacilityAmenity" (
    "Id" SERIAL NOT NULL,
    "FacilityId" INTEGER NOT NULL,
    "AmenityId" INTEGER NOT NULL,

    CONSTRAINT "FacilityAmenity_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Reservation" (
    "Id" SERIAL NOT NULL,
    "UserId" INTEGER NOT NULL,
    "FacilityId" INTEGER NOT NULL,
    "Date" DATE NOT NULL,
    "StartTime" TIMESTAMP(3) NOT NULL,
    "EndTime" TIMESTAMP(3) NOT NULL,
    "ActualEndTime" TIMESTAMP(3),
    "PartySize" INTEGER NOT NULL,
    "Purpose" TEXT,
    "Status" "ReservationStatus" NOT NULL DEFAULT 'UPCOMING',
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reservation_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "Id" SERIAL NOT NULL,
    "UserId" INTEGER NOT NULL,
    "FacilityId" INTEGER NOT NULL,
    "Message" TEXT NOT NULL,
    "Type" "NotificationType" NOT NULL,
    "IsRead" BOOLEAN NOT NULL DEFAULT false,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "FacilityWatch" (
    "Id" SERIAL NOT NULL,
    "UserId" INTEGER NOT NULL,
    "FacilityId" INTEGER NOT NULL,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FacilityWatch_pkey" PRIMARY KEY ("Id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_Email_key" ON "User"("Email");

-- CreateIndex
CREATE UNIQUE INDEX "Building_Code_key" ON "Building"("Code");

-- CreateIndex
CREATE UNIQUE INDEX "Amenity_Name_key" ON "Amenity"("Name");

-- CreateIndex
CREATE UNIQUE INDEX "FacilityAmenity_FacilityId_AmenityId_key" ON "FacilityAmenity"("FacilityId", "AmenityId");

-- CreateIndex
CREATE UNIQUE INDEX "FacilityWatch_UserId_FacilityId_key" ON "FacilityWatch"("UserId", "FacilityId");

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_BuildingId_fkey" FOREIGN KEY ("BuildingId") REFERENCES "Building"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacilityAmenity" ADD CONSTRAINT "FacilityAmenity_FacilityId_fkey" FOREIGN KEY ("FacilityId") REFERENCES "Facility"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacilityAmenity" ADD CONSTRAINT "FacilityAmenity_AmenityId_fkey" FOREIGN KEY ("AmenityId") REFERENCES "Amenity"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_UserId_fkey" FOREIGN KEY ("UserId") REFERENCES "User"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_FacilityId_fkey" FOREIGN KEY ("FacilityId") REFERENCES "Facility"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_UserId_fkey" FOREIGN KEY ("UserId") REFERENCES "User"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_FacilityId_fkey" FOREIGN KEY ("FacilityId") REFERENCES "Facility"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacilityWatch" ADD CONSTRAINT "FacilityWatch_UserId_fkey" FOREIGN KEY ("UserId") REFERENCES "User"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacilityWatch" ADD CONSTRAINT "FacilityWatch_FacilityId_fkey" FOREIGN KEY ("FacilityId") REFERENCES "Facility"("Id") ON DELETE CASCADE ON UPDATE CASCADE;
