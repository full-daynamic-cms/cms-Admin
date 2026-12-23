import { useState } from "react";
import { Button, Chip } from "@heroui/react";
import { Languages, Loader2, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { DataTable } from "@/components/DataTable";
import { ConfirmDialog } from "@/components/Fields";
import { PageHeader } from "@/components/PageBits";
import { useAdminLanguages, useLanguageAction, useSaveLanguage } from "@/landing/languageQueries";

const statusTones = {
  active: "bg-emerald-100/70 text-emerald-950 border-emerald-300/60",
  inactive: "bg-stone-200/70 text-stone-800 border-stone-300/60",
};

export function LanguagesPage() {
  const navigate = useNavigate();
  const languagesQuery = useAdminLanguages();
  const languageAction = useLanguageAction();
  const saveLanguage = useSaveLanguage();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [languageToDelete, setLanguageToDelete] = useState(null);
  const [pendingActionId, setPendingActionId] = useState(null);

  const languages = Array.isArray(languagesQuery.data) ? languagesQuery.data : [];

  function onAdd() {
    navigate("/languages/new");
  }

  function onEdit(lang) {
    const id = lang._id || lang.id;
    if (id) navigate(`/languages/${id}/edit`);
  }

  function onDeletePrompt(lang) {
    setLanguageToDelete(lang);
    setDeleteOpen(true);
  }

  async function onConfirmDelete() {
    if (!languageToDelete) return;
    const id = languageToDelete._id || languageToDelete.id;
    try {
      await languageAction.mutateAsync({ id, action: "delete" });
      toast.success(`"${languageToDelete.name}" deleted`);
      setDeleteOpen(false);
      setLanguageToDelete(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete language");
    }
  }

  async function onToggleActive(lang) {
    const id = lang._id || lang.id;
    const isActive = lang.isActive !== false && lang.status !== "inactive";
    setPendingActionId(id);
    try {
      await saveLanguage.mutateAsync({
        id,
        name: lang.name,
        code: lang.code,
        nativeName: lang.nativeName,
        direction: lang.direction || "ltr",
        isActive: !isActive,
      });
      toast.success(`${lang.name} ${!isActive ? "activated" : "deactivated"}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update language");
    } finally {
      setPendingActionId(null);
    }
  }

  const columns = [
    {
      header: "Language",
      rowHeader: true,
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-400/15 text-amber-800 border border-amber-400/30">
            <Languages size={14} />
          </div>
          <div>
            <p className="font-medium text-ink">{row.name || "Untitled"}</p>
            <p className="text-xs text-stone-400">{row.nativeName || ""}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Code",
      cell: (row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-amber-100/60 text-amber-900 border border-amber-200/70 uppercase">
          {row.code || "—"}
        </span>
      ),
    },
    {
      header: "Direction",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5 capitalize text-xs font-medium text-stone-700 glass-pill px-2.5 py-0.5 rounded-full border border-white/60">
          {row.direction || "ltr"}
        </span>
      ),
    },
    {
      header: "Status",
      cell: (row) => {
        const isActive = row.isActive !== false && row.status !== "inactive";
        const st = isActive ? "active" : "inactive";
        return (
          <Chip
            size="sm"
            className={`capitalize glass-pill border backdrop-blur-md px-2.5 py-0.5 text-xs font-medium ${statusTones[st]}`}
          >
            {isActive && (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
            )}
            {st}
          </Chip>
        );
      },
    },
    {
      header: "Quick Action",
      cell: (row) => {
        const id = row._id || row.id;
        const isActive = row.isActive !== false && row.status !== "inactive";
        const isPending = pendingActionId === id;

        return (
          <button
            type="button"
            disabled={isPending}
            onClick={() => onToggleActive(row)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer shadow-xs disabled:opacity-50 select-none group ${
              isActive
                ? "glass-pill border-emerald-300/50 bg-emerald-50/60 text-emerald-950 hover:bg-rose-50/70 hover:text-rose-800 hover:border-rose-300/60"
                : "glass-pill border-amber-300/50 bg-amber-50/60 text-amber-950 hover:bg-emerald-50/70 hover:text-emerald-900 hover:border-emerald-300/60"
            }`}
          >
            {isPending ? (
              <Loader2 size={13} className="animate-spin text-stone-500" />
            ) : isActive ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600 group-hover:bg-rose-500 transition-colors" />
                </span>
                <span className="group-hover:hidden font-medium">Active</span>
                <span className="hidden group-hover:inline font-medium">Deactivate</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-stone-400 group-hover:bg-emerald-500 transition-colors" />
                <span className="group-hover:hidden font-medium">Inactive</span>
                <span className="hidden group-hover:inline font-medium">Activate</span>
              </>
            )}
          </button>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Languages"
        description="Add and manage site languages — set codes, native names, text direction, and active status."
        action={
          <div className="flex items-center gap-3">
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-stone-600">
              <Languages size={13} className="text-stone-400" />
              {languages.length} {languages.length === 1 ? "language" : "languages"}
            </span>
            <Button
              variant="primary"
              className="glass-btn-primary rounded-full px-4.5 py-2 text-xs font-medium cursor-pointer"
              onPress={onAdd}
            >
              <Plus size={15} /> Add Language
            </Button>
          </div>
        }
      />

      {languagesQuery.isLoading && (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
          Loading languages…
        </div>
      )}

      {languagesQuery.isError && (
        <div className="glass-panel rounded-2xl p-6 text-center text-sm text-rose-600 border border-rose-200/60 mb-6">
          {languagesQuery.error?.message || "Could not load languages"}
        </div>
      )}

      {!languagesQuery.isLoading && (
        <DataTable
          label="Languages"
          rows={languages}
          columns={columns}
          maxBodyHeight={400}
          empty="No languages yet. Click 'Add Language' to create your first one."
          onEdit={onEdit}
          onDelete={onDeletePrompt}
        />
      )}

      <ConfirmDialog
        title={`Delete "${languageToDelete?.name || "language"}"?`}
        body="This will permanently remove this language record from the database."
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={onConfirmDelete}
        pending={languageAction.isPending}
      />
    </div>
  );
}
