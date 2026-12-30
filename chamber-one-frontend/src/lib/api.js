import axios from "axios";

// Same backend, just point this at wherever it's hosted.
// Locally: http://localhost:5000/api  — set VITE_API_URL in .env to override.
const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Origin without the trailing /api — used to resolve `/uploads/...` photo paths
// the backend returns (e.g. "/uploads/xyz.jpg" -> "http://localhost:5000/uploads/xyz.jpg").
export const apiOrigin = baseURL.replace(/\/api\/?$/, "");

export function resolveUploadUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${apiOrigin}${path}`;
}

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("chamberone_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authApi = {
  register: (payload) => api.post("/auth/register", payload),
  login: (payload) => api.post("/auth/login", payload),
  me: () => api.get("/auth/me"),
};

// Advocate-only. Note: the "users" table has no phone column, so a client's
// phone number currently has nowhere to be stored server-side — only an
// advocate's does, via advocate_profiles.
export const advocateApi = {
  getMyProfile: () => api.get("/advocates/me/profile"),
  // Send a FormData when a photo file is included (multer needs multipart),
  // otherwise a plain object is fine — axios sets the right content-type either way.
  updateProfile: (payload) =>
    api.put("/advocates/me/profile", payload, {
      headers: payload instanceof FormData ? { "Content-Type": "multipart/form-data" } : {},
    }),
  getDashboard: () => api.get("/advocates/me/dashboard"),
};

// Public — no auth needed. Only returns advocates whose account AND profile
// are both admin-approved.
export const publicApi = {
  browseAdvocates: (params) => api.get("/advocates", { params }),
  getCategories: () => api.get("/advocates/categories"),
  getAdvocate: (id) => api.get(`/advocates/${id}`),
};

// Admin-only.
export const adminApi = {
  getDashboard: () => api.get("/admin/dashboard"),
  listAdvocates: (params) => api.get("/admin/advocates", { params }),
  // body is { status: 'approved'|'rejected' } for account approval,
  // or { profile_status: 'approved'|'rejected' } for profile approval.
  updateAdvocateStatus: (userId, body) => api.patch(`/admin/advocates/${userId}`, body),
};

// Cases — a client sends a request to an advocate; the advocate accepts/rejects.
export const casesApi = {
  // payload: { advocate_id, title, description } as FormData when files are attached
  create: (payload) =>
    api.post("/cases", payload, {
      headers: payload instanceof FormData ? { "Content-Type": "multipart/form-data" } : {},
    }),
  // Works for both roles — a client sees cases they sent, an advocate sees cases sent to them.
  mine: () => api.get("/cases/my"),
  getById: (id) => api.get(`/cases/${id}`),
  // status: 'approved' | 'rejected' | 'in_progress' | 'closed'
  updateStatus: (id, status, message) => api.patch(`/cases/${id}/status`, { status, message }),
};

export const notificationsApi = {
  list: () => api.get("/notifications"),
  unreadCount: () => api.get("/notifications/unread-count"),
  markRead: (notification_id) => api.post("/notifications/read", notification_id ? { notification_id } : {}),
  remove: (id) => api.delete(`/notifications/${id}`),
};

// Per-case chat — only meaningful once a case is accepted, but the backend
// doesn't enforce that; it's a UX gate we apply on the frontend.
export const chatApi = {
  get: (caseId) => api.get(`/cases/${caseId}/chat`),
  unreadCount: (caseId) => api.get(`/cases/${caseId}/chat/unread`),
  send: (caseId, payload) =>
    api.post(`/cases/${caseId}/chat`, payload, {
      headers: payload instanceof FormData ? { "Content-Type": "multipart/form-data" } : {},
    }),
};

// Case plan — after accepting a case the advocate sends the client a plan: the
// stages from filing to ending, each with an optional hearing date and a BDT
// amount. Stages are then completed one by one and both sides track progress.
export const plansApi = {
  // The fixed, ordered list of stages to choose from.
  catalog: () => api.get("/case-stage-catalog"),
  // `plan` is null until the advocate has sent one.
  get: (caseId) => api.get(`/cases/${caseId}/plan`),
  // payload: { note, stages: [{ id?, stage_key, title, description, has_hearing, hearing_date, amount }] }
  save: (caseId, payload) => api.put(`/cases/${caseId}/plan`, payload),
  // Advocate only. status: 'completed' | 'pending' (pending = undo the latest completion).
  setStageStatus: (stageId, status) => api.patch(`/plan-stages/${stageId}/status`, { status }),
  // Every document on the case: the request's attachments + all files sent against stages.
  files: (caseId) => api.get(`/cases/${caseId}/shared-files`),
};

// Everything the "Case Tracking" sidebar page needs, for either role, in one call.
export const trackingApi = {
  list: () => api.get("/tracking"),
};

// A hearing date sent on its own, outside the plan. Notifies the client.
export const hearingsApi = {
  forCase: (caseId) => api.get(`/cases/${caseId}/hearings`),
  // payload: { hearing_type, scheduled_date: 'YYYY-MM-DD', court_note? }
  create: (caseId, payload) => api.post(`/cases/${caseId}/hearings`, payload),
};

// Updates + files against one plan stage (Filing … Ending). The client uses it
// to send the advocate documents / progress for that stage; the advocate can
// reply or ask for more. Each side is notified. `can_post` comes from the server.
export const stageUpdatesApi = {
  list: (stageId) => api.get(`/plan-stages/${stageId}/updates`),
  // files: File[] (up to 5, jpg/png/pdf/doc/docx, 10 MB each)
  send: (stageId, { message, files = [] }) => {
    const form = new FormData();
    if (message) form.append("message", message);
    files.forEach((file) => form.append("files", file));
    return api.post(`/plan-stages/${stageId}/updates`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

// Read-only overviews.
export const overviewApi = {
  // Client: their hearings · advocate: theirs · admin: everyone's.
  upcomingHearings: () => api.get("/upcoming-hearings"),
  // Admin only: every case with plan progress.
  monitoring: () => api.get("/admin/monitoring"),
};

// Blog ("Legal Insights"): a photo or video + caption, filed under a practice area.
// Reads are public; advocates (approved) and admins can publish and delete.
export const blogApi = {
  list: (params) => api.get("/blogs", { params }), // { category, type, page, limit }
  categories: () => api.get("/blogs/categories"), // practice areas that have posts, with counts
  get: (id) => api.get(`/blogs/${id}`), // { post, related }
  mine: () => api.get("/blogs/mine"), // advocate: own posts · admin: every post
  // form: FormData(media, category, caption, title?)
  create: (form, onProgress) =>
    api.post("/blogs", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    }),
  remove: (id) => api.delete(`/blogs/${id}`),
  // form: FormData with any of media, category, caption, title (author or admin).
  update: (id, form, onProgress) =>
    api.put(`/blogs/${id}`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    }),
};

// Admin edits any advocate's profile (details + photo); publish=true puts it live on the homepage.
adminApi.editAdvocate = (userId, form) =>
  api.put(`/admin/advocates/${userId}`, form, { headers: { "Content-Type": "multipart/form-data" } });
