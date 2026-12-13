import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import newRequest from "@/utils/userRequest";

export const settingsKeys = {
  all: ["admin-settings"],
};

function assertOk(response, fallback) {
  if (response.data?.status === false) {
    const error = new Error(response.data?.message || fallback);
    error.response = response;
    throw error;
  }
  return response.data;
}

/**
 * Fetch site settings from GET /api/admin/settings
 */
export function useAdminSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: async () => {
      try {
        const response = await newRequest.get("/api/admin/settings");
        const body = assertOk(response, "Could not load settings");
        const data = body?.data;
        if (Array.isArray(data)) return data[0] ?? null;
        if (Array.isArray(data?.items)) return data.items[0] ?? null;
        return data && typeof data === "object" ? data : null;
      } catch (err) {
        if (err.response?.status === 404) return null;
        throw err;
      }
    },
  });
}

/**
 * Add or update settings via PUT /api/admin/settings.
 * Omit `id` to add; send `id` to update.
 */
export function useSaveSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const body = { ...payload };
      if (!body.id) {
        delete body.id;
      }
      const response = await newRequest.put("/api/admin/settings", body);
      return assertOk(response, "Could not save settings");
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.all });
    },
  });
}
