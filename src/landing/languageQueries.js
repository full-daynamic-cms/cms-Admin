import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import newRequest from "@/utils/userRequest";

export const languageKeys = {
  all: ["admin-languages"],
  detail: (id) => ["admin-languages", id],
};

function assertOk(response, fallback) {
  if (response.data?.status === false) {
    const error = new Error(response.data?.message || fallback);
    error.response = response;
    throw error;
  }
  return response.data;
}

export function isLanguageActive(lang) {
  return lang?.isActive !== false && lang?.status !== "inactive";
}

/**
 * Fetch all languages from /api/admin/language
 */
export function useAdminLanguages() {
  return useQuery({
    queryKey: languageKeys.all,
    queryFn: async () => {
      try {
        const response = await newRequest.get("/api/admin/language");
        const body = assertOk(response, "Could not load languages");
        const data = body?.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.items)) return data.items;
        if (Array.isArray(data?.languages)) return data.languages;
        return [];
      } catch (err) {
        if (err.response?.status === 404) return [];
        throw err;
      }
    },
  });
}

/**
 * Add or update a language via PUT /api/admin/language
 * Omit id to add; send id to update.
 */
export function useSaveLanguage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const body = { ...payload };
      if (!body.id) {
        delete body.id;
      }
      const response = await newRequest.put("/api/admin/language", body);
      return assertOk(response, "Could not save this language");
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: languageKeys.all });
      if (variables?.id) {
        queryClient.invalidateQueries({ queryKey: languageKeys.detail(variables.id) });
      }
    },
  });
}

/**
 * Perform language actions via PUT /api/admin/language with `action` field.
 * Supported: "delete"
 */
export function useLanguageAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }) => {
      const response = await newRequest.put("/api/admin/language", { id, action });
      return assertOk(response, `Could not ${action} this language`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: languageKeys.all });
    },
  });
}
