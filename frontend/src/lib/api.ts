export interface Config {
  url: string;
  key: string;
}
export interface Analysis {
  overall_score: number;
  category_scores: Record<string, number>;
  feedback: string;
  suggestions: string[];
  highlights: { top_skills: string[] };
}
export interface Item {
  id: string;
  filename: string;
  status:
    "uploading" | "ready" | "processing" | "completed" | "failed" | "deleting";
}
export interface Resume extends Item {
  upload_date: string;
  batch_id: string | null;
  score: number | null;
  is_analyzed: boolean;
}
export interface Batch {
  items: Item[];
  status: string;
  total_files: number;
  total_candidates: number;
  summary_stats: { average_score: number | null; median_score: number | null };
  ranked_candidates: {
    rank: number;
    resume_id: string;
    original_filename: string;
    analysis: Analysis;
  }[];
}
interface Upload {
  id: string;
  path: string;
}
export const token = sessionStorage.getItem("recruit-token");
function reset() {
  sessionStorage.removeItem("recruit-token");
  location.reload();
}
export async function signIn(config: Config, email: string, password: string) {
  const response = await fetch(
    config.url + "/auth/v1/token?grant_type=password",
    {
      method: "POST",
      headers: { apikey: config.key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
    },
  );
  if (!response.ok)
    throw Error("Sign-in failed. Check your email and password.");
  const { access_token } = await response.json();
  if (!access_token) throw Error("Missing session. Try signing in again.");
  sessionStorage.setItem("recruit-token", access_token);
  location.reload();
}
export async function signOut(config: Config) {
  try {
    await fetch(config.url + "/auth/v1/logout?scope=local", {
      method: "POST",
      headers: { apikey: config.key, Authorization: "Bearer " + token },
    });
  } finally {
    reset();
  }
}
async function checked(response: Response, fallback?: string) {
  if (response.status === 401 && token) reset();
  if (!response.ok) {
    const info = await response.json().catch(() => null);
    throw Error(
      fallback ??
        (typeof info?.detail === "string"
          ? info.detail
          : "Request failed. Check your input and try again."),
    );
  }
  return response;
}
export async function apiResponse(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  return checked(
    await fetch("/api/v1" + path, {
      method,
      headers,
      body: JSON.stringify(body),
    }),
  );
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await apiResponse(path, method, body);
  return response.json();
}
export function reserve(files: File[], batch: boolean) {
  return request<{ batch_id: string | null; uploads: Upload[] }>(
    "/upload?batch=" + batch,
    "POST",
    files.map((file) => ({ filename: file.name, file_size: file.size })),
  );
}
export const confirmUpload = (id: string) =>
  request("/resumes/" + id + "/confirm", "POST");
export const analyze = (id: string) =>
  request<{ analysis: Analysis }>("/analyze/" + id, "POST");
export async function send(config: Config, file: File, item: Upload) {
  const type = item.path.endsWith(".pdf")
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  await checked(
    await fetch(
      config.url + "/storage/v1/object/smartrecruit-resumes/" + item.path,
      {
        method: "POST",
        headers: {
          apikey: config.key,
          Authorization: "Bearer " + token,
          "Content-Type": type,
        },
        body: file,
      },
    ),
    "Upload failed. Check your connection and file, then retry.",
  );
  await confirmUpload(item.id);
}
export async function download(id: string) {
  const blob = await (
    await apiResponse("/batch/" + id + "/download_csv")
  ).blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "batch-" + id + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
