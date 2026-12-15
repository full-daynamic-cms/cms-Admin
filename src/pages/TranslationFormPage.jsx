import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Input, Label, ListBox, Select, TextArea, TextField } from "@heroui/react";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "react-toastify";
import { PageHeader } from "@/components/PageBits";
import { useAdminTranslations, useSaveTranslation } from "@/landing/translationQueries";
import { isLanguageActive, useAdminLanguages } from "@/landing/languageQueries";
import { useAdminPages } from "@/landing/pageQueries";
import { useAdminSections } from "@/landing/sectionQueries";

const KINDS = [
  { id: "dictionary", label: "Dictionary — one key, all languages" },
  { id: "static", label: "Static — one language, one key" },
  { id: "dynamic", label: "Dynamic — page / section field" },
];

const ENTITY_TYPES = [
  { id: "Page", label: "Page" },
  { id: "Section", label: "Section" },
  { id: "WebsiteSettings", label: "Website Settings" },
];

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
  const languages = (Array.isArray(languagesQuery.data) ? languagesQuery.data : []).filter(isLanguageActive);
  const pages = Array.isArray(pagesQuery.data) ? pagesQuery.data : [];
  const sections = Array.isArray(sectionsQuery.data) ? sectionsQuery.data : [];
  const translation = isEdit
    ? translations.find((row) => String(row._id || row.id) === String(translationId)) ?? null
    : null;

  const [kind, setKind] = useState("dictionary");
  const [key, setKey] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  // dictionary: { langCode: text }
  const [dictValues, setDictValues] = useState({});
  // static + dynamic
  const [languageCode, setLanguageCode] = useState("");
  const [value, setValue] = useState("");
  // dynamic only
  const [entityType, setEntityType] = useState("Page");
  const [entityId, setEntityId] = useState("");
  const [field, setField] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const defaultLangCode = languages.find((l) => l.isDefault)?.code || "en";
  // Dynamic translations are not allowed for the default language
  const dynamicLanguages = languages.filter((l) => l.code && l.code !== defaultLangCode);

  useEffect(() => {
    if (hydrated) return;
    if (isEdit && translationsQuery.isLoading) return;
    if (isEdit && !translation) return;
    if (translation) {
      const rowKind =
        translation.kind ||
        (translation.translations && typeof translation.translations === "object"
          ? "dictionary"
          : translation.languageCode
            ? "static"
            : "dictionary");
      setKind(rowKind);
      setKey(translation.key || translation.field || "");
      setCategory(translation.category || "");
      setDescription(translation.description || "");
      if (rowKind === "dictionary") {
        setDictValues(
          translation.translations && typeof translation.translations === "object"
            ? { ...translation.translations }
            : {},
        );
      } else {
        setLanguageCode(translation.languageCode || "");
        setValue(translation.value != null ? String(translation.value) : "");
        setEntityType(translation.entityType || "Page");
        setEntityId(translation.entityId || "");
        setField(translation.field || "");
      }
    }
    setHydrated(true);
  }, [translation, isEdit, translationsQuery.isLoading, hydrated]);

  // Make sure every language has an input for dictionary translations
  useEffect(() => {
    if (!hydrated || kind !== "dictionary" || languages.length === 0) return;
    setDictValues((cur) => {
      const next = { ...cur };
      let changed = false;
      for (const lang of languages) {
        const code = lang.code || lang._id || lang.id;
        if (code && !(code in next)) {
          next[code] = "";
          changed = true;
        }
      }
      return changed ? next : cur;
    });
  }, [kind, languages, hydrated]);

  async function onSubmit(event) {
    event.preventDefault();
    const trimmedKey = key.trim();
    if (!trimmedKey) {
      toast.error("Key is required");
      return;
    }

    setFieldErrors({});
    let payload;

    if (kind === "dictionary") {
      // { key, translations: { lang: text }, category, description, status }
      const translations = {};
      for (const [code, val] of Object.entries(dictValues)) {
        if (val != null && String(val).trim()) translations[code] = String(val).trim();
      }
      if (Object.keys(translations).length === 0) {
        toast.error("Enter a translation for at least one language");
        return;
      }
      payload = {
        key: trimmedKey,
        translations,
        category: category.trim(),
        description: description.trim(),
        status: "active",
      };
    } else if (kind === "static") {
      // { kind: "static", languageCode, key, value, category, status }
      if (!languageCode || !value.trim()) {
        toast.error("Please fill in Language and Value");
        return;
      }
      payload = {
        kind: "static",
        languageCode,
        key: trimmedKey,
        value: value.trim(),
        category: category.trim(),
        status: "active",
      };
    } else {
      // { kind: "dynamic", languageCode, entityType, entityId, field, value }
      if (!languageCode || !entityId.trim() || !field.trim() || !value.trim()) {
        toast.error("Please fill in Language, Entity, Field, and Value");
        return;
      }
      payload = {
        kind: "dynamic",
        languageCode,
        entityType,
        entityId: entityId.trim(),
        field: field.trim(),
        value: value.trim(),
      };
    }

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
        description="Create dictionary, static, or dynamic translation records for pages, sections, and website settings."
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

              <TextField value={key} onChange={setKey} isRequired isInvalid={Boolean(fieldErrors.key)}>
                <Label className="text-xs font-medium text-stone-700">Key</Label>
                <Input placeholder="e.g. nav.home" className="font-mono" />
                {fieldErrors.key && <p className="mt-1 text-xs text-rose-600">{fieldErrors.key}</p>}
              </TextField>

              {kind === "static" && (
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
              )}

              {kind === "dynamic" && (
                <>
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
                          {dynamicLanguages.map((lang) => (
                            <ListBox.Item
                              key={lang.code}
                              id={lang.code}
                              textValue={lang.name || lang.code}
                              className="hover:bg-white/60 rounded-lg"
                            >
                              {lang.name || lang.code} ({lang.code})
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                    {dynamicLanguages.length === 0 && (
                      <p className="mt-1 text-xs text-stone-500">
                        No non-default languages yet — add one under Languages first.
                      </p>
                    )}
                    {fieldErrors.languageCode && <p className="mt-1 text-xs text-rose-600">{fieldErrors.languageCode}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">Entity Type</label>
                    <Select
                      className="w-full"
                      selectedKey={entityType}
                      onSelectionChange={(k) => {
                        if (k == null) return;
                        setEntityType(String(k));
                        setEntityId("");
                      }}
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
                      <Input placeholder="Website settings ID" className="font-mono" />
                      {fieldErrors.entityId && <p className="mt-1 text-xs text-rose-600">{fieldErrors.entityId}</p>}
                    </TextField>
                  )}

                  <TextField value={field} onChange={setField} isRequired isInvalid={Boolean(fieldErrors.field)}>
                    <Label className="text-xs font-medium text-stone-700">Field</Label>
                    <Input placeholder="e.g. title, content.title" className="font-mono" />
                    {fieldErrors.field && <p className="mt-1 text-xs text-rose-600">{fieldErrors.field}</p>}
                  </TextField>
                </>
              )}

              {(kind === "dictionary" || kind === "static") && (
                <TextField value={category} onChange={setCategory} isInvalid={Boolean(fieldErrors.category)}>
                  <Label className="text-xs font-medium text-stone-700">Category (optional)</Label>
                  <Input placeholder="e.g. hero, footer, nav" />
                  {fieldErrors.category && <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>}
                </TextField>
              )}
            </div>

            {kind === "dictionary" && (
              <div className="mt-4">
                <p className="mb-3 text-xs text-stone-500">
                  One key shared by every language. Empty languages fall back to the default.
                </p>
                {languages.length === 0 ? (
                  <p className="text-xs text-stone-500">Loading languages…</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {languages.map((lang) => {
                      const code = lang.code || lang._id || lang.id;
                      if (!code) return null;
                      return (
                        <TextField
                          key={code}
                          value={dictValues[code] || ""}
                          onChange={(v) => setDictValues((cur) => ({ ...cur, [code]: v }))}
                          isInvalid={Boolean(fieldErrors[`translations.${code}`])}
                        >
                          <Label className="text-xs font-medium text-stone-700">
                            {lang.name || lang.nativeName || code}{" "}
                            <span className="font-mono text-stone-400">({code})</span>
                          </Label>
                          <TextArea placeholder={`Translation for ${code}…`} rows={2} dir="auto" />
                          {fieldErrors[`translations.${code}`] && (
                            <p className="mt-1 text-xs text-rose-600">{fieldErrors[`translations.${code}`]}</p>
                          )}
                        </TextField>
                      );
                    })}
                  </div>
                )}
                {fieldErrors.translations && <p className="mt-2 text-xs text-rose-600">{fieldErrors.translations}</p>}
              </div>
            )}

            {kind !== "dictionary" && (
              <div className="mt-4">
                <TextField value={value} onChange={setValue} isRequired isInvalid={Boolean(fieldErrors.value)}>
                  <Label className="text-xs font-medium text-stone-700">Value</Label>
                  <TextArea placeholder="Translated text…" rows={3} dir="auto" />
                  {fieldErrors.value && <p className="mt-1 text-xs text-rose-600">{fieldErrors.value}</p>}
                </TextField>
              </div>
            )}

            {(kind === "dictionary" || kind === "static") && (
              <div className="mt-4">
                <TextField value={description} onChange={setDescription} isInvalid={Boolean(fieldErrors.description)}>
                  <Label className="text-xs font-medium text-stone-700">Description (optional)</Label>
                  <Input placeholder="Context for translators" />
                  {fieldErrors.description && <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>}
                </TextField>
              </div>
            )}
          </section>

          <div className="glass-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_12px_40px_rgb(0,0,0,0.12)]">
            <span className="text-xs text-stone-500">
              {kind}
              {key.trim() ? ` · ${key.trim()}` : ""}
              {kind !== "dictionary" && languageCode ? ` · ${languageCode}` : ""}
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
