export type UserRole =
  | "complainant"
  | "huduma_staff"
  | "registry_officer"
  | "investigator"
  | "adr_officer"
  | "admin"
  | "advocate";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: UserProfile;
}

export type LawlyMode = "chat" | "intake_guidance" | "workflow_draft";

export interface LawlyCitation {
  article: string;
  title: string;
  source_url: string;
}

export interface LawlyTriageResult {
  summary: string;
  facts_to_verify: string[];
  missing_information: string[];
  suggested_next_steps: string[];
}

export interface LawlyResponse {
  assistant: string;
  answer: string;
  draft: string | null;
  citations: LawlyCitation[];
  triage: LawlyTriageResult | null;
  human_review_required: boolean;
}

export interface ComplaintCategory {
  id: string;
  name: string;
  description: string | null;
}

export interface ComplaintSummary {
  id: string;
  reference: string;
  title: string;
  category: string;
  status: string;
  completeness_status: string;
  advocate_name: string | null;
  incident_date: string | null;
  amount_involved: string | null;
  claimed_amount: string | null;
  claimed_currency: string;
  created_at: string;
  updated_at: string;
  case_reference: string | null;
}

export interface ComplaintDetail extends ComplaintSummary {
  description: string;
  advocate_law_firm: string | null;
  advocate_reference: string | null;
  advocate_contact: string | null;
  complainant_phone: string | null;
  complainant_address: string | null;
  preferred_communication: string | null;
  matter_reference: string | null;
  other_parties: string | null;
}

export interface CaseSummary {
  id: string;
  reference: string;
  complaint_id: string;
  status: string;
  priority: string | null;
  category: string;
  deadline: string | null;
  created_at: string;
}

export interface ApiFile {
  blob: Blob;
  fileName: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isFormData(body: BodyInit | null | undefined): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function errorMessage(body: unknown, fallback: string): string {
  if (typeof body !== "object" || body === null || !("detail" in body)) {
    return fallback;
  }

  const detail = body.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "object" && item !== null && "msg" in item) {
          return String(item.msg);
        }
        return "";
      })
      .filter(Boolean)
      .join("; ") || fallback;
  }
  return fallback;
}

async function createApiError(response: Response, fallback: string): Promise<ApiError> {
  const responseText = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(responseText);
  } catch {
    body = undefined;
  }
  const detail = responseText.trim().slice(0, 200) || response.statusText || fallback;
  return new ApiError(
    errorMessage(body, `Request failed (HTTP ${response.status}): ${detail}`),
    response.status,
  );
}

function createHeaders(options: RequestInit, token?: string): Headers {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !isFormData(options.body) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: createHeaders(options, token),
  });

  if (!response.ok) {
    throw await createApiError(response, "The request could not be completed.");
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function apiDownload(
  path: string,
  token: string,
): Promise<ApiFile> {
  const response = await fetch(path, {
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw await createApiError(response, "The file could not be downloaded.");
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  return {
    blob: await response.blob(),
    fileName: encodedName
      ? decodeURIComponent(encodedName)
      : plainName ?? "document",
  };
}

export async function getApiHealth(): Promise<{ status: string; service: string }> {
  return apiRequest("/api/v1/health", { cache: "no-store" });
}
