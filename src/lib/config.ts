// Base URL of the Griha Pravesh API. Set EXPO_PUBLIC_API_URL in .env for each environment.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
