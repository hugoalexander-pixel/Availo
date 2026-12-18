import { Platform } from "react-native";
import * as Device from "expo-device";

let customApiUrl: string | null = null;

function isProductionBuild(): boolean {
  return (
    process.env.EXPO_PUBLIC_APP_ENV === "production" ||
    process.env.EAS_BUILD_PROFILE === "production" ||
    process.env.NODE_ENV === "production"
  );
}

function normalizeApiUrl(url: string): string {
  const normalized = url.trim().replace(/\/+$/, "");
  if (isProductionBuild() && !normalized.startsWith("https://")) {
    throw new Error("Build production wajib menggunakan EXPO_PUBLIC_API_URL dengan HTTPS.");
  }
  return normalized;
}

export function getApiBaseUrl(): string {
  const configuredUrl = customApiUrl || process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configuredUrl) {
    return normalizeApiUrl(configuredUrl);
  }

  if (isProductionBuild()) {
    throw new Error("EXPO_PUBLIC_API_URL wajib diisi dengan URL HTTPS untuk build production.");
  }

  if (Platform.OS === "android" && !Device.isDevice) {
    return "http://10.0.2.2:3000/api";
  }

  return "http://localhost:3000/api";
}

export function setCustomApiUrl(url: string | null): void {
  customApiUrl = url ? normalizeApiUrl(url) : null;
}
