import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import newRequest from "@/utils/userRequest";

export const mediaKeys = {
  all: ["admin-media"],
  list: (params) => ["admin-media", "list", params],
  detail: (id) => ["admin-media", "detail", id],
  folders: () => ["admin-media", "folders"],
};

function assertOk(response, fallback) {
  if (response.data?.status === false) {
    const error = new Error(response.data?.message || fallback);
    error.response = response;
    throw error;
  }
  return response.data;
}

function unwrapList(body) {
  const data = body?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/**
 * Fetch media records via GET /api/admin/media.
 * Supports query params: id, view="folders", folder, search, page, limit.
 */
export function useAdminMedia(params = {}) {
  const query = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  return useQuery({
    queryKey: mediaKeys.list(query),
    queryFn: async () => {
      const response = await newRequest.get("/api/admin/media", { params: query });
      const body = assertOk(response, "Could not load media");
      const items = unwrapList(body);
      const data = body?.data;
      const pagination = data?.pagination && typeof data.pagination === "object" ? data.pagination : null;
      if (pagination) items.pagination = pagination;
      return items;
    },
  });
}

/**
 * Fetch a single media record by id via GET /api/admin/media?id=...
 */
export function useAdminMediaDetail(id) {
  return useQuery({
    queryKey: mediaKeys.detail(id),
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await newRequest.get("/api/admin/media", { params: { id } });
      const body = assertOk(response, "Could not load this media");
      const data = body?.data;
      return data && typeof data === "object" ? data : null;
    },
  });
}

/**
 * Fetch folder list via GET /api/admin/media?view=folders
 */
export function useAdminMediaFolders() {
  return useQuery({
    queryKey: mediaKeys.folders(),
    queryFn: async () => {
      const response = await newRequest.get("/api/admin/media", { params: { view: "folders" } });
      const body = assertOk(response, "Could not load folders");
      return unwrapList(body);
    },
  });
}

/**
 * Add or update media via PUT /api/admin/media.
 *
 * - JSON body: { id, altText, folder } to update metadata.
 * - JSON body: { id, action: "delete", force? } to delete.
 * - FormData with a `file` field to upload a new file.
 */
export function useSaveAdminMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      let body = payload;
      let headers;
      if (payload instanceof FormData) {
        headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = JSON.stringify(payload);
        headers = { "Content-Type": "application/json" };
      }
      const response = await newRequest.put("/api/admin/media", body, { headers });
      return assertOk(response, "Could not save media");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mediaKeys.all });
    },
  });
}
