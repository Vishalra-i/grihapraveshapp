import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// Native devices keep the token in the secure keychain. Web uses localStorage.
const KEY = "griha.session.token";

export async function saveToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    window.localStorage.setItem(KEY, token);
    return;
  }
  await SecureStore.setItemAsync(KEY, token);
}

export async function readToken(): Promise<string | null> {
  if (Platform.OS === "web") return window.localStorage.getItem(KEY);
  return SecureStore.getItemAsync(KEY);
}

export async function clearToken(): Promise<void> {
  if (Platform.OS === "web") {
    window.localStorage.removeItem(KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KEY);
}
