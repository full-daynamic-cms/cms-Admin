import { useState } from "react";
import { Button, Chip } from "@heroui/react";
import { Languages, Loader2, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { DataTable } from "@/components/DataTable";
import { ConfirmDialog } from "@/components/Fields";
import { PageHeader } from "@/components/PageBits";
import { useAdminTranslations, useTranslationAction } from "@/landing/translationQueries";
import { useAdminLanguages } from "@/landing/languageQueries";

const kindTones = {
  dictionary: "bg-sky-100/70 text-sky-950 border-sky-300/60",
  static: "bg-violet-100/70 text-violet-950 border-violet-300/60",
  dynamic: "bg-amber-100/70 text-amber-950 border-amber-300/60",
};

export function TranslationsPage() {
  const navigate = useNavigate();
  const translationsQuery = useAdminTranslations();
  const languagesQuery = useAdminLanguages();
  const translationAction = useTranslationAction();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [translationToDelete, setTranslationToDelete] = useState(null);

  const translations = Array.isArray(translationsQuery.data) ? translationsQuery.data : [];
  const languages = Array.isArray(languagesQuery.data) ? languagesQuery.data : [];

  function translationEntries(row) {
    const t = row.translations;
    if (t && typeof t === "object") return Object.entries(t);
    if (row.languageCode && row.value != null) return [[row.languageCode, row.value]];
    return [];
  }

  function languageLabel(code) {
    if (!code) return "—";
    const lang = languages.find((l) => l.code === code || l._id === code || l.id === code);
    return lang?.name || lang?.nativeName || code;
  }

  function onAdd() {
    navigate("/translations/new");
  }

  function onEdit(translation) {
    const id = translation._id || translation.id;
    if (id) navigate(`/translations/${id}/edit`);
  }

  function onDeletePrompt(translation) {
    setTranslationToDelete(translation);
    setDeleteOpen(true);
  }

  async function onConfirmDelete() {
    if (!translationToDelete) return;
    const id = translationToDelete._id || translationToDelete.id;
    try {
      await translationAction.mutateAsync({ id, action: "delete" });
      toast.success("Translation deleted");
      setDeleteOpen(false);
      setTranslationToDelete(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete translation");
    }
  }

  const columns = [
    {
      header: "Language",
      rowHeader: true,
      cell: (row) => {
        const entries = translationEntries(row);
        const firstCode = entries[0]?.[0] || row.languageCode || "";
        return (
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-400/15 text-amber-800 border border-amber-400/30">
              <Languages size={14} />
            </div>
            <div>
              <p className="font-medium text-ink">{languageLabel(firstCode) || "—"}</p>
              <p className="text-xs text-stone-400 font-mono uppercase">
                {entries.length > 1 ? `${entries.length} languages` : firstCode || "—"}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      header: "Key",
      cell: (row) => (
        <div>
          <p className="font-mono text-xs font-medium text-ink">{row.key || "—"}</p>
          {row.field && row.field !== row.key && (
            <p className="text-[11px] text-stone-400 font-mono">{row.field}</p>
          )}
        </div>
      ),
    },
    {
      header: "Entity",
      cell: (row) => (
        <div>
          <p className="text-xs font-medium text-stone-700 capitalize">{row.entityType || "—"}</p>
          {row.entityId && (
            <p className="text-[11px] text-stone-400 font-mono truncate max-w-32">{row.entityId}</p>
          )}
        </div>
      ),
    },
    {
      header: "Value",
      cell: (row) => {
        const entries = translationEntries(row);
        const first = entries[0]?.[1];
        return (
          <div>
            <p className="max-w-56 truncate text-xs text-stone-600" dir="auto">
              {first ?? row.value ?? "—"}
            </p>
            {entries.length > 1 && (
              <p className="text-[11px] text-stone-400">+{entries.length - 1} more</p>
            )}
          </div>
        );
      },
    },
    {
      header: "Kind",
      cell: (row) => {
        const kind = row.kind || "dictionary";
        return (
          <Chip
            size="sm"
            className={`capitalize glass-pill border backdrop-blur-md px-2.5 py-0.5 text-xs font-medium ${kindTones[kind] || kindTones.dictionary}`}
          >
            {kind}
          </Chip>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Translations"
        description="Add and manage translation records — map fields to languages for pages, sections, and website settings."
        action={
          <Button
            variant="primary"
            className="glass-btn-primary rounded-full px-4.5 py-2 text-xs font-medium cursor-pointer"
            onPress={onAdd}
          >
            <Plus size={15} /> Add Translation
          </Button>
        }
      />

      {translationsQuery.isLoading && (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
          Loading translations…
        </div>
      )}

      {translationsQuery.isError && (
        <div className="glass-panel rounded-2xl p-6 text-center text-sm text-rose-600 border border-rose-200/60 mb-6">
          {translationsQuery.error?.message || "Could not load translations"}
        </div>
      )}

      {!translationsQuery.isLoading && (
        <DataTable
          label="Translations"
          rows={translations}
          columns={columns}
          empty="No translations yet. Click 'Add Translation' to create your first one."
          onEdit={onEdit}
          onDelete={onDeletePrompt}
        />
      )}

      <ConfirmDialog
        title="Delete this translation?"
        body="This will permanently remove this translation record from the database."
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={onConfirmDelete}
        pending={translationAction.isPending}
      />
    </div>
  );
}
