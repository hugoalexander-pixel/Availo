import { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { apiClient, ApiError, NetworkError } from "../src/services/ApiClient";
import { Building, Facility, Reservation } from "../src/types/Models";
import { takePhotoWithCamera, pickPhotoFromGallery } from "../src/services/CameraService";
import { scheduleReservationReminder } from "../src/services/NotificationService";
import { saveReservationPhoto } from "../src/services/ReservationPhotoStorage";
import { Colors, Spacing, FontSize, BorderRadius } from "../src/constants/Theme";
import { validateCreateReservationFields } from "../src/utils/validation";
import { getFloorLabel, resolveFacilityFloor } from "../src/utils/facilityFormat";
import LoadingView from "../src/components/LoadingView";
import ErrorView from "../src/components/ErrorView";

interface FormErrors {
  FacilityId?: string;
  Date?: string;
  StartTime?: string;
  EndTime?: string;
  PartySize?: string;
  Purpose?: string;
  general?: string;
}

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function CreateReservationScreen() {
  const params = useLocalSearchParams<{ facilityId?: string; facilityName?: string }>();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loadingFacilities, setLoadingFacilities] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(
    params.facilityId ? Number(params.facilityId) : null
  );
  const [date, setDate] = useState(getTodayString());
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [partySize, setPartySize] = useState("4");
  const [purpose, setPurpose] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const [showFacilityPicker, setShowFacilityPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const fetchBuildingsAndFacilities = useCallback(async () => {
    setLoadingFacilities(true);
    setFetchError(null);
    try {
      const [buildingsRes, facilitiesRes] = await Promise.all([
        apiClient.get<{ Data: Building[] }>("/buildings"),
        apiClient.get<{ Data: Facility[] }>("/facilities"),
      ]);

      const fetchedBuildings = buildingsRes.Data || [];
      const fetchedFacilities = facilitiesRes.Data || [];

      setBuildings(fetchedBuildings);
      setFacilities(fetchedFacilities);

      const initialFacilityId = params.facilityId ? Number(params.facilityId) : null;
      const preselectedFacility = initialFacilityId
        ? fetchedFacilities.find((f) => f.Id === initialFacilityId)
        : undefined;

      if (preselectedFacility) {
        setSelectedBuildingId(preselectedFacility.Building?.Id ?? null);
        setSelectedFloor(resolveFacilityFloor(preselectedFacility.Floor, preselectedFacility.Name));
        setSelectedFacilityId(preselectedFacility.Id);
      } else if (fetchedBuildings.length > 0) {
        const defaultBuildingId = fetchedBuildings[0].Id;
        setSelectedBuildingId(defaultBuildingId);
        const floorsInDefault = Array.from(
          new Set(
            fetchedFacilities
              .filter((f) => f.Building?.Id === defaultBuildingId)
              .map((f) => resolveFacilityFloor(f.Floor, f.Name))
          )
        ).sort((a, b) => a - b);
        setSelectedFloor(floorsInDefault.length > 0 ? floorsInDefault[0] : null);
      }
    } catch (e: any) {
      console.warn("Gagal memuat gedung dan fasilitas untuk form:", e);
      setFetchError(e?.message || "Gagal memuat daftar gedung dan ruangan.");
    } finally {
      setLoadingFacilities(false);
    }
  }, [params.facilityId]);

  useEffect(() => {
    fetchBuildingsAndFacilities();
  }, [fetchBuildingsAndFacilities]);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.Id === selectedBuildingId),
    [buildings, selectedBuildingId]
  );

  const buildingFacilities = useMemo(
    () =>
      selectedBuildingId
        ? facilities.filter((f) => f.Building?.Id === selectedBuildingId)
        : facilities,
    [facilities, selectedBuildingId]
  );

  const availableFloors = useMemo(() => {
    const floors = new Set<number>();
    for (const f of buildingFacilities) {
      floors.add(resolveFacilityFloor(f.Floor, f.Name));
    }
    return Array.from(floors).sort((a, b) => a - b);
  }, [buildingFacilities]);

  const floorFacilities = useMemo(
    () =>
      selectedFloor !== null
        ? buildingFacilities.filter(
            (f) => resolveFacilityFloor(f.Floor, f.Name) === selectedFloor
          )
        : buildingFacilities,
    [buildingFacilities, selectedFloor]
  );

  const selectedFacility = facilities.find((f) => f.Id === selectedFacilityId);

  const fieldErrors = validateCreateReservationFields({
    facilityId: selectedFacilityId,
    date,
    startTime,
    endTime,
    partySize,
    purpose,
    maxCapacity: selectedFacility?.Capacity,
  });

  const errors: FormErrors = {
    FacilityId: (touched.FacilityId || submitted) ? fieldErrors.FacilityId : undefined,
    Date: (touched.Date || submitted) ? fieldErrors.Date : undefined,
    StartTime: (touched.StartTime || submitted) ? fieldErrors.StartTime : undefined,
    EndTime: (touched.EndTime || submitted) ? fieldErrors.EndTime : undefined,
    PartySize: (touched.PartySize || submitted) ? fieldErrors.PartySize : undefined,
    Purpose: (touched.Purpose || submitted) ? fieldErrors.Purpose : undefined,
    general: generalError || undefined,
  };

  function markTouched(field: string) {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }

  function handlePickPhoto() {
    Alert.alert(
      "Dokumentasi Kondisi Ruangan 📸",
      "Pilih sumber foto kondisi awal ruangan:",
      [
        {
          text: "Buka Kamera",
          onPress: async () => {
            const res = await takePhotoWithCamera();
            if (!res.cancelled && res.uri) {
              setPhotoUri(res.uri);
            }
          },
        },
        {
          text: "Pilih dari Galeri",
          onPress: async () => {
            const res = await pickPhotoFromGallery();
            if (!res.cancelled && res.uri) {
              setPhotoUri(res.uri);
            }
          },
        },
        { text: "Batal", style: "cancel" },
      ]
    );
  }

  async function handleSubmit() {
    setSubmitted(true);
    setGeneralError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setIsSubmitting(true);

    try {
      const payload = {
        FacilityId: selectedFacilityId,
        Date: date.trim(),
        StartTime: `${startTime.trim()}:00`,
        EndTime: `${endTime.trim()}:00`,
        PartySize: Number(partySize),
        Purpose: purpose.trim(),
      };

      const res = await apiClient.post<{ Data: Reservation; Message: string }>(
        "/reservations",
        payload
      );

      const createdReservation = res.Data;

      // 1. Simpan foto lokal perangkat jika ada
      if (photoUri && createdReservation?.Id) {
        await saveReservationPhoto(createdReservation.Id, photoUri);
      }

      // 2. Jadwalkan notifikasi lokal
      await scheduleReservationReminder({
        facilityName: selectedFacility?.Name || "Ruangan Kampus",
        date: date.trim(),
        startTime: startTime.trim(),
      });

      Alert.alert(
        "Reservasi Berhasil! 🎉",
        `Ruangan ${selectedFacility?.Name} telah direservasi untuk ${date.trim()} jam ${startTime.trim()}.\n\nPengingat notifikasi telah dijadwalkan di perangkat Anda.`,
        [{ text: "Lihat Booking Saya", onPress: () => router.replace("/") }]
      );
    } catch (err: any) {
      if (err instanceof ApiError) {
        setGeneralError(err.message);
      } else if (err instanceof NetworkError) {
        setGeneralError(err.message);
      } else {
        setGeneralError("Gagal membuat reservasi. Periksa koneksi ke server.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loadingFacilities) {
    return <LoadingView message="Memuat daftar gedung dan ruangan..." />;
  }

  if (fetchError) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Reservasi Ruangan",
            headerShown: true,
            headerStyle: { backgroundColor: Colors.primary },
            headerTintColor: Colors.white,
          }}
        />
        <ErrorView message={fetchError} onRetry={fetchBuildingsAndFacilities} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen
        options={{
          title: "Reservasi Ruangan",
          headerShown: true,
          headerStyle: { backgroundColor: Colors.primary },
          headerTintColor: Colors.white,
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        {errors.general && (
          <View style={styles.generalErrorBox}>
            <Text style={styles.generalErrorText}>⚠️ {errors.general}</Text>
          </View>
        )}

        {/* Step 1: Pemilihan Gedung */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Pilih Gedung *</Text>
          {buildings.length === 0 ? (
            <View style={styles.emptyFacilityBox}>
              <Text style={styles.emptyFacilityText}>
                Belum ada data gedung yang tersedia.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.buildingRow}
            >
              {buildings.map((b) => {
                const isSelected = selectedBuildingId === b.Id;
                return (
                  <TouchableOpacity
                    key={b.Id}
                    style={[
                      styles.buildingPill,
                      isSelected && styles.buildingPillSelected,
                    ]}
                    onPress={() => {
                      setSelectedBuildingId(b.Id);
                      const nextFloors = Array.from(
                        new Set(
                          facilities
                            .filter((f) => f.Building?.Id === b.Id)
                            .map((f) => resolveFacilityFloor(f.Floor, f.Name))
                        )
                      ).sort((a, bFloor) => a - bFloor);
                      setSelectedFloor(nextFloors.length > 0 ? nextFloors[0] : null);
                      if (selectedFacility && selectedFacility.Building?.Id !== b.Id) {
                        setSelectedFacilityId(null);
                      }
                      setShowFacilityPicker(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.buildingPillText,
                        isSelected && styles.buildingPillTextSelected,
                      ]}
                    >
                      🏢 {b.Name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Step 2: Pemilihan Lantai */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            Pilih Lantai {selectedBuilding ? `(${selectedBuilding.Name})` : ""} *
          </Text>
          {availableFloors.length === 0 ? (
            <View style={styles.emptyFacilityBox}>
              <Text style={styles.emptyFacilityText}>
                Belum ada lantai tersedia di gedung ini.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.buildingRow}
            >
              {availableFloors.map((floor) => {
                const isSelected = selectedFloor === floor;
                return (
                  <TouchableOpacity
                    key={floor}
                    style={[
                      styles.buildingPill,
                      isSelected && styles.buildingPillSelected,
                    ]}
                    onPress={() => {
                      setSelectedFloor(floor);
                      if (
                        selectedFacility &&
                        resolveFacilityFloor(selectedFacility.Floor, selectedFacility.Name) !== floor
                      ) {
                        setSelectedFacilityId(null);
                      }
                      setShowFacilityPicker(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.buildingPillText,
                        isSelected && styles.buildingPillTextSelected,
                      ]}
                    >
                      {floor === 0 ? "Ground Floor" : `Lantai ${floor}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Step 3: Pemilihan Ruangan / Fasilitas berdasarkan Gedung & Lantai */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            Pilih Ruangan ({floorFacilities.length} tersedia) *
          </Text>
          <TouchableOpacity
            style={[styles.inputButton, errors.FacilityId && styles.inputError]}
            onPress={() => setShowFacilityPicker(!showFacilityPicker)}
          >
            <Text style={[styles.inputText, !selectedFacility && styles.placeholderText]}>
              {selectedFacility
                ? `${selectedFacility.Name} — ${getFloorLabel(selectedFacility.Floor, selectedFacility.Name)} (Kap. ${selectedFacility.Capacity})`
                : selectedBuilding && selectedFloor !== null
                ? `Pilih ruangan di ${selectedBuilding.Name} (${getFloorLabel(selectedFloor)})...`
                : "Pilih gedung dan lantai terlebih dahulu..."}
            </Text>
            <Text style={styles.chevron}>{showFacilityPicker ? "▲" : "▼"}</Text>
          </TouchableOpacity>

          {showFacilityPicker && (
            <View style={styles.pickerDropdown}>
              {floorFacilities.length === 0 ? (
                <View style={styles.emptyFacilityBox}>
                  <Text style={styles.emptyFacilityText}>
                    Tidak ada ruangan tersedia di lantai ini.
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.pickerScroll} nestedScrollEnabled>
                  {floorFacilities.map((f) => {
                    const isSelected = selectedFacilityId === f.Id;
                    const floorLabel = getFloorLabel(f.Floor, f.Name);
                    return (
                      <TouchableOpacity
                        key={f.Id}
                        style={[
                          styles.pickerOption,
                          isSelected && styles.pickerOptionSelected,
                        ]}
                        onPress={() => {
                          setSelectedFacilityId(f.Id);
                          setShowFacilityPicker(false);
                          markTouched("FacilityId");
                        }}
                      >
                        <View style={styles.pickerOptionRow}>
                          <Text
                            style={[
                              styles.pickerOptionCode,
                              isSelected && styles.pickerOptionTextSelected,
                            ]}
                          >
                            {f.Name}
                          </Text>
                          <Text style={styles.pickerOptionCapacity}>
                            Kap. {f.Capacity} org
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.pickerOptionFloor,
                            isSelected && styles.pickerOptionTextSelected,
                          ]}
                        >
                          {floorLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}
          {errors.FacilityId && <Text style={styles.errorText}>{errors.FacilityId}</Text>}
        </View>

        {/* Tanggal Reservasi */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Tanggal Reservasi (YYYY-MM-DD) *</Text>
          <TextInput
            style={[styles.textInput, errors.Date && styles.inputError]}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={Colors.textTertiary}
            value={date}
            onChangeText={(v) => {
              setDate(v);
              markTouched("Date");
            }}
            onBlur={() => markTouched("Date")}
            keyboardType="numbers-and-punctuation"
          />
          {errors.Date && <Text style={styles.errorText}>{errors.Date}</Text>}
        </View>

        {/* Waktu Mulai & Waktu Selesai */}
        <View style={styles.timeRow}>
          <View style={styles.timeField}>
            <Text style={styles.label}>Jam Mulai *</Text>
            <TextInput
              style={[styles.textInput, errors.StartTime && styles.inputError]}
              placeholder="09:00"
              placeholderTextColor={Colors.textTertiary}
              value={startTime}
              onChangeText={(v) => {
                setStartTime(v);
                markTouched("StartTime");
              }}
              onBlur={() => markTouched("StartTime")}
              keyboardType="numbers-and-punctuation"
            />
            {errors.StartTime && <Text style={styles.errorText}>{errors.StartTime}</Text>}
          </View>
          <View style={styles.timeSeparator}>
            <Text style={styles.timeSeparatorText}>—</Text>
          </View>
          <View style={styles.timeField}>
            <Text style={styles.label}>Jam Selesai *</Text>
            <TextInput
              style={[styles.textInput, errors.EndTime && styles.inputError]}
              placeholder="11:00"
              placeholderTextColor={Colors.textTertiary}
              value={endTime}
              onChangeText={(v) => {
                setEndTime(v);
                markTouched("EndTime");
              }}
              onBlur={() => markTouched("EndTime")}
              keyboardType="numbers-and-punctuation"
            />
            {errors.EndTime && <Text style={styles.errorText}>{errors.EndTime}</Text>}
          </View>
        </View>

        {/* Jumlah Peserta */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            Jumlah Peserta * {selectedFacility ? `(Maks: ${selectedFacility.Capacity})` : ""}
          </Text>
          <TextInput
            style={[styles.textInput, errors.PartySize && styles.inputError]}
            placeholder="Contoh: 5"
            placeholderTextColor={Colors.textTertiary}
            value={partySize}
            onChangeText={(v) => {
              setPartySize(v);
              markTouched("PartySize");
            }}
            onBlur={() => markTouched("PartySize")}
            keyboardType="number-pad"
          />
          {errors.PartySize && <Text style={styles.errorText}>{errors.PartySize}</Text>}
        </View>

        {/* Tujuan Reservasi */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Tujuan Penggunaan Ruangan *</Text>
          <TextInput
            style={[styles.textInput, styles.textArea, errors.Purpose && styles.inputError]}
            placeholder="Contoh: Diskusi tugas akhir dan presentasi project..."
            placeholderTextColor={Colors.textTertiary}
            value={purpose}
            onChangeText={(v) => {
              setPurpose(v);
              markTouched("Purpose");
            }}
            onBlur={() => markTouched("Purpose")}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
          {errors.Purpose && <Text style={styles.errorText}>{errors.Purpose}</Text>}
        </View>

        {/* Advanced Feature 2: Foto Kondisi Ruangan (Kamera / Galeri) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Dokumentasi Foto Kondisi Ruangan</Text>
          <Text style={styles.photoHint}>
            Ambil foto ruangan sebelum penggunaan untuk bukti kondisi fasilitas (disimpan di perangkat).
          </Text>

          {photoUri ? (
            <View style={styles.photoPreviewWrapper}>
              <Image source={{ uri: photoUri }} style={styles.photoPreview} />
              <View style={styles.photoActions}>
                <TouchableOpacity style={styles.photoActionBtn} onPress={handlePickPhoto}>
                  <Text style={styles.photoActionBtnText}>🔄 Ganti Foto</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.photoActionBtn, styles.photoDeleteBtn]}
                  onPress={() => setPhotoUri(null)}
                >
                  <Text style={styles.photoDeleteText}>🗑️ Hapus</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.addPhotoBox} onPress={handlePickPhoto}>
              <Text style={styles.addPhotoIcon}>📷</Text>
              <Text style={styles.addPhotoTitle}>Ambil / Unggah Foto Ruangan</Text>
              <Text style={styles.addPhotoSubtitle}>Kamera atau Galeri</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.submitButtonText}>Konfirmasi Reservasi</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  generalErrorBox: {
    backgroundColor: Colors.errorLight,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.error + "40",
  },
  generalErrorText: {
    color: Colors.error,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  fieldGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: FontSize.xs,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: Spacing.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  inputText: {
    fontSize: FontSize.md,
    color: Colors.text,
    flex: 1,
  },
  placeholderText: {
    color: Colors.textTertiary,
  },
  chevron: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    marginLeft: Spacing.sm,
  },
  textInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontSize: FontSize.md,
    color: Colors.text,
  },
  textArea: {
    minHeight: 80,
    paddingTop: Spacing.md,
  },
  inputError: {
    borderColor: Colors.error,
  },
  errorText: {
    fontSize: FontSize.xs,
    color: Colors.error,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  buildingRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  buildingPill: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  buildingPillSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  buildingPillText: {
    fontSize: FontSize.sm,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  buildingPillTextSelected: {
    color: Colors.white,
  },
  emptyFacilityBox: {
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyFacilityText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  pickerDropdown: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.xs,
    elevation: 4,
    overflow: "hidden",
  },
  pickerScroll: {
    maxHeight: 260,
  },
  pickerOption: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primaryLight + "15",
  },
  pickerOptionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  pickerOptionCode: {
    fontSize: FontSize.md,
    fontWeight: "700",
    color: Colors.text,
  },
  pickerOptionCapacity: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  pickerOptionFloor: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
    fontWeight: "700",
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  timeField: {
    flex: 1,
  },
  timeSeparator: {
    paddingTop: 32,
    paddingHorizontal: Spacing.xs,
  },
  timeSeparatorText: {
    fontSize: FontSize.lg,
    color: Colors.textTertiary,
  },
  photoHint: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  addPhotoBox: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderStyle: "dashed",
    borderRadius: BorderRadius.md,
    padding: Spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  addPhotoIcon: {
    fontSize: 32,
    marginBottom: Spacing.xs,
  },
  addPhotoTitle: {
    fontSize: FontSize.sm,
    fontWeight: "700",
    color: Colors.primary,
  },
  addPhotoSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  photoPreviewWrapper: {
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  photoPreview: {
    width: "100%",
    height: 180,
    resizeMode: "cover",
  },
  photoActions: {
    flexDirection: "row",
    padding: Spacing.sm,
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  photoActionBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surfaceElevated,
    alignItems: "center",
  },
  photoActionBtnText: {
    fontSize: FontSize.xs,
    fontWeight: "600",
    color: Colors.text,
  },
  photoDeleteBtn: {
    backgroundColor: Colors.errorLight,
  },
  photoDeleteText: {
    fontSize: FontSize.xs,
    fontWeight: "600",
    color: Colors.error,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    marginTop: Spacing.md,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: Colors.textTertiary,
  },
  submitButtonText: {
    color: Colors.white,
    fontSize: FontSize.lg,
    fontWeight: "700",
  },
});
