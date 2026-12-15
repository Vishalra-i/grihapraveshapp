// API base URL is injected by Expo at build time.
// Configure EXPO_PUBLIC_API_URL in Vercel Project Settings.
const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || "https://grihapraveshapi-1.onrender.com";

if (!configuredApiUrl) {
  throw new Error(
    "Missing EXPO_PUBLIC_API_URL. Set it in Vercel Project Settings and redeploy."
  );
}

export const API_URL = configuredApiUrl.replace(/\/+$/, "");
