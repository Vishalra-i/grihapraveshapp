import { Platform } from "react-native";
import { API_URL } from "./config";
import { errorMessage } from "./api";

// Downloads a file from the API with the signed-in token. On the web it is saved by the browser.
// On a phone it is saved to the app's cache and the share sheet opens, so the user can save it, print it or send it.
export async function saveFile(path: string, token: string | null, filename: string, mimeType: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Download failed (${response.status}).`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());

  if (Platform.OS === "web") {
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }

  // Loaded only on phones, so the web build does not depend on native file APIs.
  const { File, Paths } = await import("expo-file-system");
  const Sharing = await import("expo-sharing");
  const file = new File(Paths.cache, filename);
  try {
    file.create();
  } catch {
    // The file already exists from an earlier download. It is overwritten below.
  }
  await file.write(bytes);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename, UTI: mimeType === "application/pdf" ? "com.adobe.pdf" : undefined });
  }
}

// Opens a PDF for printing. On the web the browser's PDF viewer opens in a new tab, and its print button prints.
// On a phone the system print dialog opens.
export async function printPdf(path: string, token: string | null, filename: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Could not get the PDF (${response.status}).`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());

  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const opened = window.open(url, "_blank");
    if (!opened) {
      // Pop-up blocked: fall back to a download the user can open and print.
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }

  const { File, Paths } = await import("expo-file-system");
  const Print = await import("expo-print");
  const file = new File(Paths.cache, filename);
  try {
    file.create();
  } catch {
    // Already exists from an earlier print. It is overwritten below.
  }
  await file.write(bytes);
  await Print.printAsync({ uri: file.uri });
}

export { errorMessage };
