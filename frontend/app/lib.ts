export type Data = Record<string, any>;
export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function api(path: string, body?: unknown, key?: string): Promise<any> {
  let response: Response;
  const token = typeof window !== "undefined" ? sessionStorage.getItem("restock.session") || "" : "";
  const storedRole = typeof window !== "undefined" ? localStorage.getItem("restock.role") || "" : "";
  const actor = storedRole === "Lending partner" ? "lender" : storedRole.toLowerCase();
  try {
    response = await fetch(API + "/api" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body instanceof FormData ? {} : {"Content-Type":"application/json"}),
        ...(key ? {"Idempotency-Key":key} : {}),
        ...(token ? {"Authorization": `Bearer ${token}`} : {}),
        "X-Demo-Actor": ["merchant","distributor","lender"].includes(actor) ? actor : "demo",
      },
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the Restock service. Check your connection and try again.");
  }
  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = data?.message || "The request could not be completed. Please try again.";
    const error = new Error(message) as Error & { code?: string; status?: number };
    error.code = data?.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

export const uid = () => crypto.randomUUID();

export function groupIndian(n: number): string {
  const s = String(Math.trunc(Math.abs(n)));
  if (s.length <= 3) return s;
  const last = s.slice(-3);
  let head = s.slice(0, -3);
  const parts: string[] = [];
  while (head.length > 2) {
    parts.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) parts.unshift(head);
  return [...parts, last].join(",");
}

export function money(paise: number = 0): string {
  const p = Math.round(Number(paise) || 0);
  const sign = p < 0 ? "−" : "";
  const abs = Math.abs(p);
  const rupees = Math.floor(abs / 100);
  const frac = abs % 100;
  return `${sign}₹${groupIndian(rupees)}.${String(frac).padStart(2, "0")}`;
}

export function formatCurrencyText(text: string): string {
  return text.replace(/(₹|Rs\.?|INR)\s?(\d{4,})(\.\d+)?/g, (_match, prefix, whole, frac) =>
    `${prefix}${groupIndian(Number(whole))}${frac || ""}`,
  );
}

export function compactMoney(paise: number = 0): string {
  const n = paise / 100;
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `₹${Math.round(n / 1000)}k`;
  return `₹${Math.round(n)}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function prettyDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? value + "T00:00:00" : value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function shortDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? value + "T00:00:00" : value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export function dateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  let h = d.getHours();
  const suffix = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${h}:${String(d.getMinutes()).padStart(2, "0")} ${suffix}`;
}
export function timeOnly(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  let h = d.getHours();
  const suffix = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, "0")} ${suffix}`;
}
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
export function initials(name?: string): string {
  if (!name) return "—";
  return name
    .split(/\s+/)
    .filter((w) => !["&", "and", "the"].includes(w.toLowerCase()))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || name.slice(0, 2).toUpperCase();
}

export type Tone = "neutral" | "info" | "good" | "warn" | "bad";
export const invoiceStatus: Record<string, { label: string; tone: Tone }> = {
  uploaded: { label: "Uploaded", tone: "neutral" },
  verified: { label: "Verified", tone: "good" },
  review: { label: "Needs review", tone: "warn" },
  blocked: { label: "Blocked", tone: "bad" },
  financed: { label: "Financed", tone: "info" },
  paid: { label: "Paid", tone: "good" },
};
export const loanStatus: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "info" },
  completed: { label: "Completed", tone: "good" },
  defaulted_frozen: { label: "Overdue · credit frozen", tone: "bad" },
};
export const repaymentStatus: Record<string, { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "good" },
  partial: { label: "Partial", tone: "warn" },
  missed: { label: "Missed", tone: "bad" },
  scheduled: { label: "Scheduled", tone: "neutral" },
};
export const decisionStatus: Record<string, { label: string; tone: Tone }> = {
  eligible: { label: "Eligible", tone: "good" },
  manual_review: { label: "Needs review", tone: "warn" },
  not_eligible: { label: "Not eligible", tone: "bad" },
};
export const sourceLabel: Record<string, string> = {
  live_ai: "Live AI extraction",
  manual_entry: "Manual entry",
  sample_preextracted: "Pre-extracted sample",
  synthetic_seed: "Seed data",
};
export const explanationSource: Record<string, string> = {
  ai_generated: "AI-assisted wording",
  template_fallback: "Offline template",
};
export function humanSource(source?: string): string {
  if (!source) return "—";
  if (sourceLabel[source]) return sourceLabel[source];
  return source.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
}

export const applicationStatus: Record<string, { label: string; tone: Tone }> = {
  pending_lender: { label: "Awaiting lender review", tone: "warn" },
  approved: { label: "Approved", tone: "good" },
  rejected: { label: "Declined", tone: "bad" },
  accepted: { label: "Accepted", tone: "info" },
};
