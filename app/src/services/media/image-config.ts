function parseEnvNumber(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const profileImageConfig = {
  maxWidth: parseEnvNumber(process.env.EXPO_PUBLIC_PROFILE_IMAGE_MAX_WIDTH, 2048),
  maxHeight: parseEnvNumber(process.env.EXPO_PUBLIC_PROFILE_IMAGE_MAX_HEIGHT, 2048),
  maxSizeBytes: parseEnvNumber(process.env.EXPO_PUBLIC_PROFILE_IMAGE_MAX_SIZE_BYTES, 2_097_152),
  initialQuality: parseEnvNumber(process.env.EXPO_PUBLIC_PROFILE_IMAGE_INITIAL_QUALITY, 0.9),
  minQuality: parseEnvNumber(process.env.EXPO_PUBLIC_PROFILE_IMAGE_MIN_QUALITY, 0.7),
  maxPhotos: parseEnvNumber(process.env.EXPO_PUBLIC_MAX_PROFILE_PHOTOS, 10),
};
