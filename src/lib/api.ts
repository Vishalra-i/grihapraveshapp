import { API_URL } from "./config";

export class ApiError extends Error {
  readonly status: number;
  readonly details: Record<string, string[]> | undefined;

  constructor(status: number, message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
};

// Set by the auth provider. Called when the server says the session is no longer valid.
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your internet connection and try again.");
  }

  const data = (await response.json().catch(() => ({}))) as { error?: string; details?: Record<string, string[]> } & T;

  if (!response.ok) {
    // An expired or revoked session signs the user out. Sign-in failures do not.
    if (response.status === 401 && options.token && onSessionExpired) onSessionExpired();
    throw new ApiError(response.status, data.error ?? "Something went wrong. Please try again.", data.details);
  }
  return data as T;
}

// Returns the first field error if there is one, otherwise the general message.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // Only text values are field messages. Other details (such as stock shortages) are lists of objects and must not be shown as text.
    const fieldMessages = error.details
      ? Object.values(error.details).flat().filter((v): v is string => typeof v === "string" && v.length > 0)
      : [];
    return fieldMessages[0] ?? error.message;
  }
  return "Something went wrong. Please try again.";
}
