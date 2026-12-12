import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Input, Label, ListBox, Select, TextArea, TextField } from "@heroui/react";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "react-toastify";
import { PageHeader } from "@/components/PageBits";
import { useAdminTranslations, useSaveTranslation } from "@/landing/translationQueries";
import { useAdminLanguages } from "@/landing/languageQueries";
import { useAdminPages } from "@/landing/pageQueries";
import { useAdminSections } from "@/landing/sectionQueries";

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

const MODES = [
  { id: "upsert", label: "Upsert (create or update)" },
  { id: "create", label: "Create only" },
];

// API key pattern: /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/
function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function TranslationFormPage() {
  const { translationId } = useParams();
  const isEdit = Boolean(translationId);
  const navigate = useNavigate();
  const saveTranslation = useSaveTranslation();
  const translationsQuery = useAdminTranslations();
  const languagesQuery = useAdminLanguages();
  const pagesQuery = useAdminPages();
  const sectionsQuery = useAdminSections();
  const translations = Array.isArray(translationsQuery.data) ? translationsQuery.data : [];
  const languages = Array.isArray(languagesQuery.data) ? languagesQuery.data : [];
  const pages = Array.isArray(pagesQuery.data) ? pagesQuery.data : [];
  const sections = Array.isArray(sectionsQuery.data) ? sectionsQuery.data : [];
  const translation = isEdit
    ? translations.find((row) => String(row._id || row.id) === String(translationId)) ?? null
    : null;

  const [languageCode, setLanguageCode] = useState("");
  const [entityType, setEntityType] = useState("Section");
  const [entityId, setEntityId] = useState("");
  const [field, setField] = useState("");
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [kind, setKind] = useState("dictionary");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState("upsert");
  const [hydrated, setHydrated] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (hydrated) return;
    if (isEdit && translationsQuery.isLoading) return;
    if (isEdit && !translation) return;
    if (translation) {
      const langs =
        translation.translations && typeof translation.translations === "object"
          ? Object.keys(translation.translations)
          : [];
      const firstLang = langs[0] || "";
      setLanguageCode(firstLang);
      setEntityType(translation.entityType || "Section");
      setEntityId(translation.entityId || "");
      setField(translation.field || "");
      setKey(translation.key || translation.field || "");
      setValue(firstLang ? String(translation.translations[firstLang] ?? "") : "");
      setKind(translation.kind || "dictionary");
      setCategory(translation.category || "");
      setDescription(translation.description || "");
      setMode(translation.mode || "upsert");
    }
    setHydrated(true);
  }, [translation, isEdit, translationsQuery.isLoading, hydrated]);

  // On edit, load the value for whichever language is selected
  useEffect(() => {
    if (!isEdit || !translation?.translations || typeof translation.translations !== "object") return;
    if (!languageCode) return;
    const existing = translation.translations[languageCode];
    if (existing != null) setValue(String(existing));
  }, [languageCode, isEdit, translation]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!languageCode || !field.trim() || !value.trim()) {
      toast.error("Please fill in Language, Field, and Value");
      return;
    }

    setFieldErrors({});
    // API schema: key must match /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/,
    // translations is required ({ langCode: text }), and
    // languageCode/value/entityType/entityId/field/mode are not allowed
    // at the top level.
    const composedKey = key.trim()
      ? slugify(key)
      : [entityType, entityId.trim(), field.trim()].filter(Boolean).map(slugify).join(".");
    const payload = {
      key: composedKey,
      kind,
      category: category.trim(),
      description: description.trim(),
      translations: {
        ...(isEdit && translation?.translations && typeof translation.translations === "object"
          ? translation.translations
          : {}),
        [languageCode]: value.trim(),
      },
    };

    if (isEdit && translation) {
      payload.id = translation._id || translation.id;
    }

    try {
      const result = await saveTranslation.mutateAsync(payload);
      toast.success(result?.message || (isEdit ? "Translation updated" : "Translation created"));
      navigate("/translations");
    } catch (err) {
      const data = err?.response?.data;
      const errors = Array.isArray(data?.errors) ? data.errors : [];
      if (errors.length) {
        const map = {};
        for (const e of errors) {
          if (e?.field) map[e.field] = e.message;
        }
        setFieldErrors(map);
        toast.error(errors[0]?.message || data?.message || "Validation failed");
      } else {
        const msg = data?.message || err?.message || "Failed to save translation";
        toast.error(msg === "Validation failed" ? "Please check the form and try again" : msg);
      }
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Management"
        title={isEdit ? "Edit translation" : "Add translation"}
        description="Map a field to a language for a page, section, or website setting."
        action={
          <Button
            variant="outline"
            className="glass-btn-outline rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer"
            onPress={() => navigate("/translations")}
          >
            <ArrowLeft size={14} /> Back to translations
          </Button>
        }
      />

      {isEdit && translationsQuery.isLoading ? (
        <p className="text-sm text-stone-500">Loading translation…</p>
      ) : isEdit && !translation ? (
        <p className="text-sm text-stone-500">Translation not found.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-6 pb-24">
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <h2 className="font-serif text-2xl text-ink">Translation details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Language</label>
                <Select
                  className="w-full"
                  placeholder="Select language"
                  selectedKey={languageCode || null}
                  onSelectionChange={(k) => k != null && setLanguageCode(String(k))}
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
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
                {fieldErrors.languageCode && <p className="mt-1 text-xs text-rose-600">{fieldErrors.languageCode}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Entity Type</label>
                <Select
                  className="w-full"
                  selectedKey={entityType}
                  onSelectionChange={(k) => k != null && setEntityType(String(k))}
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
              </div>

              {entityType === "Page" ? (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Page</label>
                  <Select
                    className="w-full"
                    placeholder="Select a page"
                    selectedKey={entityId || null}
                    onSelectionChange={(k) => k != null && setEntityId(String(k))}
                  >
                    <Select.Trigger className="glass-panel border-white/60">
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover className="glass-modal">
                      <ListBox>
                        {pages.map((page) => {
                          const id = page._id || page.id;
                          return (
                            <ListBox.Item key={id} id={id} textValue={page.title || page.slug || id} className="hover:bg-white/60 rounded-lg">
                              {page.title || page.slug || id}
                              {page.slug ? ` (/${page.slug})` : ""}
                            </ListBox.Item>
                          );
                        })}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                  {fieldErrors.entityId && <p className="mt-1 text-xs text-rose-600">{fieldErrors.entityId}</p>}
                </div>
              ) : entityType === "Section" ? (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Section</label>
                  <Select
                    className="w-full"
                    placeholder="Select a section"
                    selectedKey={entityId || null}
                    onSelectionChange={(k) => k != null && setEntityId(String(k))}
                  >
                    <Select.Trigger className="glass-panel border-white/60">
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover className="glass-modal">
                      <ListBox>
                        {sections.map((section) => {
                          const id = section._id || section.id;
                          return (
                            <ListBox.Item key={id} id={id} textValue={section.name || section.type || id} className="hover:bg-white/60 rounded-lg">
                              {section.name || section.type || id}
                              {section.type ? ` (${section.type})` : ""}
                            </ListBox.Item>
                          );
                        })}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                  {fieldErrors.entityId && <p className="mt-1 text-xs text-rose-600">{fieldErrors.entityId}</p>}
                </div>
              ) : (
                <TextField value={entityId} onChange={setEntityId} isInvalid={Boolean(fieldErrors.entityId)}>
                  <Label className="text-xs font-medium text-stone-700">Entity ID</Label>
                  <Input placeholder="e.g. 665f0a2b9c0e4a0012ab34cd" className="font-mono" />
                  {fieldErrors.entityId && <p className="mt-1 text-xs text-rose-600">{fieldErrors.entityId}</p>}
                </TextField>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Kind</label>
                <Select
                  className="w-full"
                  selectedKey={kind}
                  onSelectionChange={(k) => k != null && setKind(String(k))}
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

              <TextField value={field} onChange={setField} isRequired isInvalid={Boolean(fieldErrors.field)}>
                <Label className="text-xs font-medium text-stone-700">Field</Label>
                <Input placeholder="e.g. content.title" className="font-mono" />
                {fieldErrors.field && <p className="mt-1 text-xs text-rose-600">{fieldErrors.field}</p>}
              </TextField>

              <TextField value={key} onChange={setKey} isInvalid={Boolean(fieldErrors.key)}>
                <Label className="text-xs font-medium text-stone-700">Key (optional)</Label>
                <Input placeholder="e.g. hero_title" className="font-mono" />
                {fieldErrors.key && <p className="mt-1 text-xs text-rose-600">{fieldErrors.key}</p>}
              </TextField>

              <TextField value={category} onChange={setCategory} isInvalid={Boolean(fieldErrors.category)}>
                <Label className="text-xs font-medium text-stone-700">Category (optional)</Label>
                <Input placeholder="e.g. hero, footer, nav" />
                {fieldErrors.category && <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>}
              </TextField>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Mode</label>
                <Select
                  className="w-full"
                  selectedKey={mode}
                  onSelectionChange={(k) => k != null && setMode(String(k))}
                >
                  <Select.Trigger className="glass-panel border-white/60">
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover className="glass-modal">
                    <ListBox>
                      {MODES.map((m) => (
                        <ListBox.Item key={m.id} id={m.id} textValue={m.label} className="hover:bg-white/60 rounded-lg">
                          {m.label}
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </div>
            </div>

            <div className="mt-4">
              <TextField value={value} onChange={setValue} isRequired isInvalid={Boolean(fieldErrors.value)}>
                <Label className="text-xs font-medium text-stone-700">Value</Label>
                <TextArea placeholder="Translated text…" rows={3} dir="auto" />
                {fieldErrors.value && <p className="mt-1 text-xs text-rose-600">{fieldErrors.value}</p>}
              </TextField>
            </div>

            <div className="mt-4">
              <TextField value={description} onChange={setDescription} isInvalid={Boolean(fieldErrors.description)}>
                <Label className="text-xs font-medium text-stone-700">Description (optional)</Label>
                <Input placeholder="Context for translators" />
                {fieldErrors.description && <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>}
              </TextField>
            </div>
          </section>

          <div className="glass-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_12px_40px_rgb(0,0,0,0.12)]">
            <span className="text-xs text-stone-500">
              {languageCode ? `${languageCode} · ${entityType}` : "Language and entity not set"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                className="rounded-full px-4 py-2 text-xs font-medium text-stone-500 hover:bg-white/70 hover:text-stone-800 cursor-pointer"
                onPress={() => navigate("/translations")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="glass-btn-primary rounded-full px-6 py-2 text-sm font-medium cursor-pointer"
                isPending={saveTranslation.isPending}
              >
                <Save size={15} /> {isEdit ? "Update translation" : "Create translation"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
