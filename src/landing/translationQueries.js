import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import newRequest from "@/utils/userRequest";

export const translationKeys = {
  all: ["admin-translations"],
  detail: (id) => ["admin-translations", id],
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
 * Fetch all translations from /api/admin/translation
 */
export function useAdminTranslations() {
  return useQuery({
    queryKey: translationKeys.all,
    queryFn: async () => {
      try {
        const response = await newRequest.get("/api/admin/translation");
        const body = assertOk(response, "Could not load translations");
        const data = body?.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.items)) return data.items;
        if (Array.isArray(data?.translations)) return data.translations;
        return [];
      } catch (err) {
        if (err.response?.status === 404) return [];
        throw err;
      }
    },
  });
}

/**
 * Add or update a translation via PUT /api/admin/translation
 * Omit id to add; send id to update.
 */
export function useSaveTranslation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const body = { ...payload };
      if (!body.id) {
        delete body.id;
      }
      const response = await newRequest.put("/api/admin/translation", body);
      return assertOk(response, "Could not save this translation");
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: translationKeys.all });
      queryClient.invalidateQueries({ queryKey: ["admin-translation-missing"] });
      if (variables?.id) {
        queryClient.invalidateQueries({ queryKey: translationKeys.detail(variables.id) });
      }
    },
  });
}

/**
 * Fetch missing/untranslated fields grouped by entity.
 * GET /api/admin/translation?lang=ar&languageCode=ar&entityType=Section&page=1&limit=10
 * Returns { language, direction, entityType, items, pagination, truncated }.
 */
export function useTranslationMissing({ languageCode, entityType, page = 1, limit = 10, kind, search } = {}) {
  const query = typeof search === "string" ? search.trim() : "";
  return useQuery({
    queryKey: ["admin-translation-missing", languageCode, entityType, page, limit, kind, query],
    enabled: Boolean(languageCode),
    queryFn: async () => {
      const response = await newRequest.get("/api/admin/translation", {
        params: {
          ...(kind ? { kind } : {}),
          lang: languageCode,
          languageCode,
          ...(kind === "dynamic" || !kind ? { entityType } : {}),
          ...(query ? { search: query } : {}),
          page,
          limit,
        },
      });
      const body = assertOk(response, "Could not load missing translations");
      return body?.data ?? { items: [], pagination: {} };
    },
  });
}

/**
 * Save a single dynamic translation.
 * PUT /api/admin/translation
 * { kind: "dynamic", languageCode, entityType, entityId, field, value }
 */
export function useSaveDynamicTranslation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await newRequest.put("/api/admin/translation", payload);
      return assertOk(response, "Could not save this translation");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-translation-missing"] });
      queryClient.invalidateQueries({ queryKey: translationKeys.all });
    },
  });
}

/**
 * Bulk-save dynamic translations for one entity.
 * PUT /api/admin/translation
 * { action: "bulk", kind: "dynamic", languageCode, entityType, items: [{ entityId, field, value }] }
 */
export function useBulkSaveTranslations() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await newRequest.put("/api/admin/translation", payload);
      return assertOk(response, "Could not save translations");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-translation-missing"] });
      queryClient.invalidateQueries({ queryKey: translationKeys.all });
    },
  });
}

/**
 * Perform translation actions via PUT /api/admin/translation with `action` field.
 * Supported: "bulk", "import", "delete"
 */
export function useTranslationAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, ...rest }) => {
      const response = await newRequest.put("/api/admin/translation", { id, action, ...rest });
      return assertOk(response, `Could not ${action} this translation`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: translationKeys.all });
    },
  });
}
