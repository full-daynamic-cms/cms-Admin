import { useEffect, useState } from "react";
import { Button, Chip, ListBox, Select } from "@heroui/react";
import { Check, ChevronLeft, ChevronRight, Languages, Plus, Save } from "lucide-react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageBits";
import { isLanguageActive, useAdminLanguages } from "@/landing/languageQueries";
import { useBulkSaveTranslations, useSaveDynamicTranslation, useSaveTranslation, useTranslationMissing } from "@/landing/translationQueries";

const ENTITY_TYPES = [
  { id: "Page", label: "Page" },
  { id: "Section", label: "Section" },
  { id: "WebsiteSettings", label: "Website Settings" },
];

const KINDS = [
  { id: "dictionary", label: "Dictionary" },
  { id: "static", label: "Static" },
  { id: "dynamic", label: "Dynamic" },
];

const PAGE_SIZE = 10;

function stripHtml(html) {
  return String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function FieldRow({ field, value, onChange, onSave, saving, saved }) {
  const dirty = value.trim().length > 0 && value.trim() !== String(field.value || "").trim();

  return (
    <div className="rounded-xl border border-white/50 bg-white/40 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] font-medium text-stone-500">{field.field}</p>
          <p className="mt-1 line-clamp-2 text-xs text-stone-600" dir="auto">
            {stripHtml(field.source) || "—"}
          </p>
        </div>
        <Button
          size="sm"
          variant={saved ? "outline" : "primary"}
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer ${
            saved ? "glass-btn-outline" : "glass-btn-primary"
          }`}
          isDisabled={!dirty}
          isPending={saving}
          onPress={onSave}
        >
          {saved ? <Check size={12} /> : <Save size={12} />} {saved ? "Saved" : "Save"}
        </Button>
      </div>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        dir="auto"
        placeholder="Translation…"
        className="mt-2 w-full resize-y rounded-lg border border-white/60 bg-white/70 px-3 py-2 text-sm text-ink outline-none transition focus:border-amber-500/60"
      />
    </div>
  );
}

function KeyRow({ item, languageCode, onSave, saving }) {
  const [text, setText] = useState(item.value || "");
  const dirty = text.trim() !== String(item.value || "").trim();

  return (
    <section className="glass-card rounded-2xl p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs font-medium text-stone-700">{item.key}</p>
          {item.source ? (
            <p className="mt-1 line-clamp-2 text-xs text-stone-500" dir="auto">
              {item.source}
            </p>
          ) : null}
        </div>
        <Button
          size="sm"
          variant="primary"
          className="glass-btn-primary shrink-0 rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
          isDisabled={!dirty || !text.trim()}
          isPending={saving}
          onPress={() => onSave(item, text.trim())}
        >
          <Save size={12} /> Save
        </Button>
      </div>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={2}
        dir="auto"
        placeholder={`Value for ${languageCode}…`}
        className="mt-3 w-full resize-y rounded-lg border border-white/60 bg-white/70 px-3 py-2 text-sm text-ink outline-none transition focus:border-amber-500/60"
      />
    </section>
  );
}

function EntityCard({ item, languageCode, entityType, saveMutation, bulkMutation }) {
  const fields = Array.isArray(item.fields) ? item.fields : [];
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.field, f.value || ""])),
  );
  const [savedFields, setSavedFields] = useState({});
  const [savingAll, setSavingAll] = useState(false);

  const dirtyFields = fields.filter((f) => {
    const v = (values[f.field] || "").trim();
    return v.length > 0 && v !== String(f.value || "").trim();
  });

  function setFieldValue(field, text) {
    setValues((cur) => ({ ...cur, [field]: text }));
  }

  async function saveField(field) {
    try {
      await saveMutation.mutateAsync({
        kind: "dynamic",
        languageCode,
        entityType,
        entityId: item.entityId,
        field: field.field,
        value: (values[field.field] || "").trim(),
      });
      setSavedFields((cur) => ({ ...cur, [field.field]: true }));
      toast.success("Translation saved");
      setTimeout(() => setSavedFields((cur) => ({ ...cur, [field.field]: false })), 2000);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save translation");
    }
  }

  async function saveAll() {
    if (dirtyFields.length === 0) return;
    setSavingAll(true);
    try {
      await bulkMutation.mutateAsync({
        action: "bulk",
        kind: "dynamic",
        languageCode,
        items: dirtyFields.map((f) => ({
          entityType,
          entityId: item.entityId,
          field: f.field,
          value: (values[f.field] || "").trim(),
        })),
      });
      toast.success(`${dirtyFields.length} translation(s) saved`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save translations");
    } finally {
      setSavingAll(false);
    }
  }

  return (
    <section className="glass-card rounded-2xl p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] md:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-400/15 text-amber-800 border border-amber-400/30">
            <Languages size={14} />
          </div>
          <div>
            <p className="font-medium text-ink">{item.label || item.entityId}</p>
            <p className="font-mono text-[11px] text-stone-400">{item.entityId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Chip
            size="sm"
            className="glass-pill border border-amber-300/60 bg-amber-100/70 px-2.5 py-0.5 text-xs font-medium text-amber-950"
          >
            {item.missingCount ?? fields.length} missing
          </Chip>
          <Button
            size="sm"
            variant="primary"
            className="glass-btn-primary rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
            isDisabled={dirtyFields.length === 0}
            isPending={savingAll}
            onPress={saveAll}
          >
            <Save size={12} /> Save all{dirtyFields.length > 0 ? ` (${dirtyFields.length})` : ""}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        {fields.map((field) => (
          <FieldRow
            key={field.field}
            field={field}
            value={values[field.field] || ""}
            onChange={(text) => setFieldValue(field.field, text)}
            onSave={() => saveField(field)}
            saving={saveMutation.isPending}
            saved={Boolean(savedFields[field.field])}
          />
        ))}
      </div>
    </section>
  );
}

export function TranslationsPage() {
  const navigate = useNavigate();
  const languagesQuery = useAdminLanguages();
  const languages = (Array.isArray(languagesQuery.data) ? languagesQuery.data : []).filter(isLanguageActive);
  const defaultCode = languages.find((l) => l.isDefault)?.code || "en";

  const [languageCode, setLanguageCode] = useState("");
  const [entityType, setEntityType] = useState("Section");
  const [kind, setKind] = useState("dynamic");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Default to the first non-default language (dynamic rows are not allowed for it)
  useEffect(() => {
    if (languageCode || languages.length === 0) return;
    const first =
      languages.find((l) => l.code && l.code !== defaultCode) ||
      languages.find((l) => l.code);
    if (first?.code) setLanguageCode(first.code);
  }, [languages, languageCode, defaultCode]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const isDynamic = kind === "dynamic";
  const missingQuery = useTranslationMissing({
    languageCode,
    entityType: isDynamic ? entityType : undefined,
    page,
    limit: PAGE_SIZE,
    kind,
    search,
  });
  const saveMutation = useSaveDynamicTranslation();
  const bulkMutation = useBulkSaveTranslations();
  const saveKeyMutation = useSaveTranslation();

  const data = missingQuery.data;
  const items = Array.isArray(data?.items) ? data.items : [];
  const pagination = data?.pagination || {};
  const totalPages = pagination.totalPages || 1;
  const resolvedEntityType = data?.entityType || entityType;

  function onLanguageChange(code) {
    setLanguageCode(String(code));
    setPage(1);
  }

  function onEntityTypeChange(code) {
    setEntityType(String(code));
    setPage(1);
  }

  function onKindChange(code) {
    setKind(String(code));
    setPage(1);
  }

  async function saveKey(item, value) {
    try {
      await saveKeyMutation.mutateAsync({
        action: "bulk",
        kind: "static",
        mode: "upsert",
        languageCode,
        items: [{ key: item.key, value }],
      });
      toast.success("Translation updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update translation");
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Translations"
        description="Edit static keys such as home.great-person, or fill in missing page and section fields."
        action={
          <Button
            variant="primary"
            className="glass-btn-primary rounded-full px-4.5 py-2 text-xs font-medium cursor-pointer"
            onPress={() => navigate("/translations/new")}
          >
            <Plus size={15} /> Add Translation
          </Button>
        }
      />

      {/* Filters */}
      <div className={`glass-card mb-6 grid gap-4 rounded-2xl p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ${isDynamic ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Language</label>
          <Select
            className="w-full"
            placeholder="Select language"
            selectedKey={languageCode || null}
            onSelectionChange={(k) => k != null && onLanguageChange(String(k))}
          >
            <Select.Trigger className="glass-panel border-white/60">
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="glass-modal">
              <ListBox>
                {languages.map((lang) => (
                  <ListBox.Item
                    key={lang.code || lang._id || lang.id}
                    id={lang.code || lang._id || lang.id}
                    textValue={lang.name || lang.code}
                    className="hover:bg-white/60 rounded-lg"
                  >
                    {lang.name || lang.code} ({lang.code})
                    {lang.isDefault ? " — default" : ""}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Kind</label>
          <Select
            className="w-full"
            selectedKey={kind}
            onSelectionChange={(k) => k != null && onKindChange(String(k))}
          >
            <Select.Trigger className="glass-panel border-white/60">
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="glass-modal">
              <ListBox>
                {KINDS.map((k2) => (
                  <ListBox.Item key={k2.id} id={k2.id} textValue={k2.label} className="hover:bg-white/60 rounded-lg">
                    {k2.label}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
        {isDynamic && <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Entity Type</label>
          <Select
            className="w-full"
            selectedKey={entityType}
            onSelectionChange={(k) => k != null && onEntityTypeChange(String(k))}
          >
            <Select.Trigger className="glass-panel border-white/60">
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="glass-modal">
              <ListBox>
                {ENTITY_TYPES.map((t) => (
                  <ListBox.Item key={t.id} id={t.id} textValue={t.label} className="hover:bg-white/60 rounded-lg">
                    {t.label}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>}
        <div className="sm:col-span-full">
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Search</label>
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Filter by key or sentence"
            className="w-full rounded-xl border border-white/60 bg-white/70 px-3 py-2.5 text-sm text-ink outline-none transition focus:border-amber-500/60"
          />
        </div>
      </div>

      {languagesQuery.isError && (
        <div className="glass-panel mb-6 rounded-2xl border border-rose-200/60 p-6 text-center text-sm text-rose-600">
          {languagesQuery.error?.message || "Could not load languages — translations need a language list."}
        </div>
      )}

      {!languagesQuery.isLoading && !languagesQuery.isError && languages.length === 0 && (
        <div className="glass-panel mb-6 rounded-2xl p-6 text-center text-sm text-stone-500">
          No languages found. Add a language first, then come back to translate.
        </div>
      )}

      {missingQuery.isLoading && (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
          Loading missing translations…
        </div>
      )}

      {missingQuery.isError && (
        <div className="glass-panel mb-6 rounded-2xl border border-rose-200/60 p-6 text-center text-sm text-rose-600">
          {missingQuery.error?.message || "Could not load missing translations"}
        </div>
      )}

      {!missingQuery.isLoading && !missingQuery.isError && (
        <>
          {items.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
              {languageCode
                ? search
                  ? `No translations match “${search}”.`
                  : isDynamic
                    ? `No missing translations for ${languageCode}.`
                    : `No ${kind} translations for ${languageCode}. Add one with the key home.great-person.`
                : "Select a language to see translations."}
            </div>
          ) : isDynamic ? (
            <div className="flex flex-col gap-4">
              {items.map((item) => (
                <EntityCard
                  key={item.entityId}
                  item={item}
                  languageCode={languageCode}
                  entityType={resolvedEntityType}
                  saveMutation={saveMutation}
                  bulkMutation={bulkMutation}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {items.map((item) => {
                const translations =
                  item.translations && typeof item.translations === "object" ? item.translations : null;
                const row = translations
                  ? {
                      ...item,
                      value: translations[languageCode] || "",
                      source:
                        languageCode !== defaultCode ? translations[defaultCode] || "" : "",
                    }
                  : item;
                return (
                  <KeyRow
                    key={`${row.key}-${row.value}`}
                    item={row}
                    languageCode={languageCode}
                    onSave={saveKey}
                    saving={saveKeyMutation.isPending}
                  />
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <p className="text-xs text-stone-500">
                Page {pagination.page || page} of {totalPages}
                {typeof pagination.total === "number" ? ` · ${pagination.total} entities` : ""}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="glass-btn-outline rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                  isDisabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} /> Prev
                </Button>
                <Button
                  variant="outline"
                  className="glass-btn-outline rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                  isDisabled={page >= totalPages}
                  onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
