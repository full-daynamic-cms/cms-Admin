import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import newRequest from "@/utils/userRequest";

export const contactKeys = {
  all: ["admin-contacts"],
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
 * Fetch all contact messages from GET /api/admin/contact
 */
export function useAdminContacts() {
  return useQuery({
    queryKey: contactKeys.all,
    queryFn: async () => {
      try {
        const response = await newRequest.get("/api/admin/contact");
        const body = assertOk(response, "Could not load contact messages");
        const data = body?.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.items)) return data.items;
        if (Array.isArray(data?.contacts)) return data.contacts;
        if (Array.isArray(data?.messages)) return data.messages;
        return [];
      } catch (err) {
        if (err.response?.status === 404) return [];
        throw err;
      }
    },
  });
}

/**
 * Update a contact message status or delete it via PUT /api/admin/contact.
 *
 * Payload: { id, status } to update status ("new" | "read" | "replied" | "archived")
 *          { id, action: "delete" } to delete the record.
 */
export function useContactAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await newRequest.put("/api/admin/contact", payload);
      return assertOk(response, "Could not update this contact message");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.all });
    },
  });
}
