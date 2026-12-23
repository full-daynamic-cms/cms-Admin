import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@heroui/react";
import { ArrowLeft, Check, Image as ImageIcon, Layers, LayoutList, Link2, ListPlus, Save, Tag, Trash2, Type, User, Hash, AlignLeft, BarChart3 } from "lucide-react";
import { toast } from "react-toastify";
import { AreaControl, RichTextControl, TextControl } from "@/components/Fields";
import { PageHeader } from "@/components/PageBits";
import { blankItem, itemIsEmpty } from "@/landing/payload";
import { useAdminSectionDetail, useSaveAdminSection } from "@/landing/sectionQueries";
import { PreviewImage } from "@/pages/LandingSectionPage";
import { ITEM_FIELD_TYPES, fieldKindLabel, findSection, forgetItemFields, genericSection, itemFieldsByKeys, landingSections, rememberItemFields, serializeItemFields } from "@/landing/sections";

const FIELD_ICONS = {
  title: Type,
  description: AlignLeft,
  image: ImageIcon,
  link: Link2,
  number: Hash,
  category: Tag,
  name: User,
  label: Tag,
  value: BarChart3,
  icon: LayoutList,
  message: AlignLeft,
  buttonText: Link2,
  buttonLink: Link2,
};

function FieldIcon({ fieldKey, size = 15 }) {
  const Icon = FIELD_ICONS[fieldKey] ?? LayoutList;
  return <Icon size={size} strokeWidth={1.8} />;
}

function StepCard({ step, title, hint, children }) {
  return (
    <section className="glass-card overflow-hidden rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      <header className="flex items-center gap-3 border-b border-white/50 bg-white/40 px-5 py-4 md:px-6">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-stone-900 text-[11px] font-semibold text-amber-200">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="font-serif text-xl leading-tight text-ink">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-stone-500">{hint}</p> : null}
        </div>
      </header>
      <div className="p-5 md:p-6">{children}</div>
    </section>
  );
}

const BLOCKED_ITEM_KEYS = new Set(["category", "message"]);

function allowedItemFields(fields) {
  return (fields ?? []).filter((field) => !BLOCKED_ITEM_KEYS.has(field.key));
}

function messageFromApi(error, fallback) {
  const data = error?.response?.data;
  const details = Array.isArray(data?.errors) ? data.errors.map((item) => item.message).filter(Boolean) : [];
  if (details.length) return details.join(". ");
  return data?.message || error?.message || fallback;
}

function parseJson(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function humanize(key) {
  return String(key)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function fieldsFromKeys(keys) {
  const seen = new Set();
  const next = [];
  for (const key of keys ?? []) {
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const match = ITEM_FIELD_TYPES.find((item) => item.key === key);
    next.push(match ? { ...match } : { key, label: humanize(key) });
  }
  return next;
}

function parseStoredItemFields(value) {
  const parsed = parseJson(value);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((field) => {
      const key = typeof field === "string" ? field : field?.key;
      if (!key) return null;
      const match = ITEM_FIELD_TYPES.find((item) => item.key === key);
      if (match) return { ...match };
      const label = typeof field === "object" && field?.label ? field.label : humanize(key);
      const type = typeof field === "object" ? field?.type : "";
      return type ? { key, label, type } : { key, label };
    })
    .filter(Boolean);
}

function recordItems(record) {
  const content = parseJson(record?.content) ?? {};
  const fromRecord = Array.isArray(record?.items) ? record.items : null;
  const fromContent = Array.isArray(content.items) ? content.items : null;
  return fromRecord?.length ? fromRecord : fromContent ?? fromRecord ?? [];
}

function itemFieldsFor(record, typeKey) {
  const keys = new Set();
  for (const item of recordItems(record)) {
    for (const key of Object.keys(item ?? {})) keys.add(key);
  }
  const derived = allowedItemFields(fieldsFromKeys([...keys]));
  if (derived.length) return derived;
  const stored = parseStoredItemFields(record?.settings?.itemFields);
  if (stored.length) return allowedItemFields(stored);
  const known = typeKey && typeKey !== "custom" ? findSection(typeKey) : null;
  if (known?.itemFields?.length) return allowedItemFields(known.itemFields);
  return [];
}

function contentFromRecord(record, itemFields) {
  const content = parseJson(record?.content) ?? {};
  const items = recordItems(record).map((raw) => {
    const item = blankItem({ itemFields });
    item.id = raw?._id || raw?.id || item.id;
    for (const field of itemFields ?? []) {
      if (field.type === "file") item.imageUrl = raw?.[field.key] ?? "";
      else item[field.key] = raw?.[field.key] ?? "";
    }
    return item;
  });
  return {
    title: content.title ?? "",
    subtitle: content.subtitle ?? "",
    description: content.description ?? "",
    buttonText: content.button?.text ?? "",
    buttonLink: content.button?.link ?? "",
    file: null,
    fileUrl: content.image ?? "",
    items: items.length ? items : itemFields?.length ? [blankItem({ itemFields })] : [],
  };
}

export function AdminEditSectionPage() {
  const { sectionId } = useParams();
  const navigate = useNavigate();
  const detail = useAdminSectionDetail(sectionId);
  const saveSection = useSaveAdminSection();
  const [name, setName] = useState("");
  const [order, setOrder] = useState("0");
  const [typeChoice, setTypeChoice] = useState("");
  const [content, setContent] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const record = detail.data;
  const recordType = record?.type || record?.sectionKey || "";
  const typeKey = typeChoice || recordType;
  const known = typeKey && typeKey !== "custom" ? findSection(typeKey) : null;
  const custom = Boolean(record) && !known;
  const section = useMemo(() => {
    if (!record) return null;
    if (known) return known;
    return genericSection(typeKey || "section", record.name || typeKey, Number(record.order) || 0, itemFieldsFor(record, typeKey));
  }, [record, known, typeKey]);
  const itemFields = useMemo(() => (record ? itemFieldsFor(record, typeKey) : []), [record, typeKey]);
  const itemSection = section ? { ...section, itemFields } : null;
  const sectionName = section?.name ?? record?.name ?? typeKey;

  useEffect(() => {
    if (!record || loaded) return;
    setName(record.name || record.sectionName || "");
    setOrder(String(record.order ?? 0));
    setContent(contentFromRecord(record, itemFields));
    setLoaded(true);
  }, [record, loaded, itemFields]);

  function updateItem(id, patch) {
    setContent((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function buildPayload() {
    const rawItems = (content.items ?? []).filter((item) => !itemIsEmpty(itemSection, item));
    const items = rawItems.map((item) => {
      const next = {};
      if (item.id) next.id = item.id;
      for (const field of itemFields) {
        if (field.type === "file") next[field.key] = item.imageUrl || "";
        else next[field.key] = item[field.key] ?? "";
      }
      return next;
    });

    const payloadContent = {
      title: content.title ?? "",
      subtitle: content.subtitle ?? "",
      description: content.description ?? "",
      image: "",
      button: { text: content.buttonText ?? "", link: content.buttonLink ?? "" },
    };

    const body = new FormData();
    body.append("id", record?._id || record?.id || "");
    body.append("name", name.trim());
    body.append("type", custom || typeKey === "custom" ? "custom" : typeKey || section?.key || "");
    body.append("order", String(Number(order) || 0));
    body.append("status", record?.status || "active");
    body.append("content", JSON.stringify(payloadContent));
    if (items.length) body.append("items", JSON.stringify(items));
    if (custom || record?.settings?.itemFields) {
      body.append("settings[itemFields]", serializeItemFields(itemFields));
    }
    const settings = record?.settings && typeof record.settings === "object" ? record.settings : {};
    for (const [key, value] of Object.entries(settings)) {
      if (key === "itemFields") continue;
      if (value == null || typeof value === "object") continue;
      body.append(`settings[${key}]`, String(value));
    }
    if (content.file instanceof File && content.file.size > 0) {
      body.append("image", content.file, content.file.name);
    }
    rawItems.forEach((item, index) => {
      for (const field of itemFields) {
        if (field.type === "file" && item.imageFile instanceof File && item.imageFile.size > 0) {
          body.append(`items[${index}][${field.key}]`, item.imageFile, item.imageFile.name);
        }
      }
    });
    return body;
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!section || !content || !record) return;
    try {
      const body = await saveSection.mutateAsync(buildPayload());
      if (custom) rememberItemFields(typeKey, itemFields);
      else forgetItemFields(typeKey);
      toast.success(body?.message || `${name.trim()} saved`);
      navigate("/sections");
    } catch (err) {
      toast.error(messageFromApi(err, "Could not save this section"));
    }
  }

  if (detail.isLoading) {
    return (
      <div>
        <PageHeader kicker="Management" title="Edit section" description="Loading section…" />
      </div>
    );
  }

  if (detail.isError || !record) {
    return (
      <div>
        <PageHeader
          kicker="Management"
          title="Edit section"
          description="This section could not be loaded."
          action={
            <Button variant="outline" className="glass-btn-outline rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer" onPress={() => navigate("/sections")}>
              <ArrowLeft size={14} /> Back to sections
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        kicker="Management"
        title={`Edit ${sectionName}`}
        description="Update the section content, item fields and items."
        action={
          <Button
            variant="outline"
            className="glass-btn-outline rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer"
            onPress={() => navigate("/sections")}
          >
            <ArrowLeft size={14} /> Back to sections
          </Button>
        }
      />
      <form className="flex flex-col gap-6 pb-24" onSubmit={onSubmit}>
        <StepCard step="1" title="Section" hint="Name and placement on the page">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextControl label="Section name" value={name} onChange={setName} placeholder="FAQ" />
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-700">Section type</label>
              <select
                value={typeKey}
                onChange={(event) => setTypeChoice(event.target.value)}
                className="glass-panel w-full rounded-xl border border-white/65 px-3 py-2 text-sm text-ink outline-none focus:border-amber-600 focus:bg-white/80 transition-colors"
              >
                {!typeKey ? <option value="">Pick a type…</option> : null}
                {landingSections.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.name}
                  </option>
                ))}
                <option value="custom">Custom section</option>
              </select>
            </div>
            <TextControl label="Order" type="number" value={order} onChange={setOrder} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/20 bg-amber-50/70 px-3 py-1 text-xs font-medium text-amber-900">
              <Layers size={12} /> Type: {typeKey || "—"}
            </span>
            {custom ? (
              <span className="text-xs text-stone-500">custom section</span>
            ) : known ? (
              <span className="text-xs text-stone-500">uses the {known.name} fields</span>
            ) : null}
          </div>
        </StepCard>

        {content && section ? (
          <StepCard step="2" title="Content" hint="Headline, copy, button and image">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextControl label="Title" value={content.title} onChange={(title) => setContent((current) => ({ ...current, title }))} />
              <TextControl label="Subtitle" value={content.subtitle} onChange={(subtitle) => setContent((current) => ({ ...current, subtitle }))} />
              <div className="sm:col-span-2">
                <RichTextControl label="Description" value={content.description} onChange={(description) => setContent((current) => ({ ...current, description }))} />
              </div>
              <TextControl label="Button text" value={content.buttonText} onChange={(buttonText) => setContent((current) => ({ ...current, buttonText }))} />
              <TextControl label="Button link" value={content.buttonLink} onChange={(buttonLink) => setContent((current) => ({ ...current, buttonLink }))} />
              <label className="flex flex-col gap-2 text-sm sm:col-span-2">
                <span>Image</span>
                <input
                  key={typeKey}
                  type="file"
                  accept="image/*"
                  className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-xl file:border-0 file:bg-sand file:px-3 file:py-2 file:text-sm file:text-ink"
                  onChange={(event) =>
                    setContent((current) => ({
                      ...current,
                      file: event.target.files?.[0] ?? null,
                    }))
                  }
                />
                <PreviewImage file={content.file} url={content.fileUrl} className="h-28" />
                <span className="text-xs text-stone-500">
                  {content.file ? content.file.name : content.fileUrl ? "Current image" : "No image yet"}
                </span>
              </label>
            </div>
          </StepCard>
        ) : null}

        {content?.items.map((item, index) => (
          <StepCard
            key={item.id}
            step={`3.${index + 1}`}
            title={`Item ${index + 1}`}
            hint={itemFields.map((field) => field.label).join(" · ") || "No fields"}
          >
            <div className="flex justify-end">
              <Button
                isIconOnly
                size="sm"
                aria-label={`Remove item ${index + 1}`}
                variant="ghost"
                className="rounded-full hover:bg-rose-100/60 hover:text-rose-700 text-stone-500"
                onPress={() =>
                  setContent((current) => ({
                    ...current,
                    items: current.items.filter((entry) => entry.id !== item.id),
                  }))
                }
              >
                <Trash2 size={15} />
              </Button>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {itemFields.map((field) => {
                if (field.type === "file") {
                  return (
                    <label key={field.key} className="flex flex-col gap-2 text-sm sm:col-span-2">
                      <span className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-stone-600 uppercase">
                        <FieldIcon fieldKey={field.key} size={13} /> {field.label}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-xl file:border-0 file:bg-sand file:px-3 file:py-2 file:text-sm file:text-ink"
                        onChange={(event) =>
                          updateItem(item.id, { imageFile: event.target.files?.[0] ?? null })
                        }
                      />
                      <PreviewImage file={item.imageFile} url={item.imageUrl} className="h-28" />
                      <span className="text-xs text-stone-500">
                        {item.imageFile ? item.imageFile.name : item.imageUrl ? "Current image" : "No image yet"}
                      </span>
                    </label>
                  );
                }
                if (field.key === "description") {
                  return (
                    <RichTextControl
                      key={field.key}
                      label={field.label}
                      value={item[field.key] ?? ""}
                      onChange={(value) => updateItem(item.id, { [field.key]: value })}
                    />
                  );
                }
                if (field.type === "area") {
                  return (
                    <div key={field.key} className="sm:col-span-2">
                      <AreaControl
                        label={field.label}
                        value={item[field.key] ?? ""}
                        onChange={(value) => updateItem(item.id, { [field.key]: value })}
                      />
                    </div>
                  );
                }
                return (
                  <TextControl
                    key={field.key}
                    label={field.label}
                    value={item[field.key] ?? ""}
                    onChange={(value) => updateItem(item.id, { [field.key]: value })}
                  />
                );
              })}
            </div>
          </StepCard>
        ))}

        <div className="glass-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_12px_40px_rgb(0,0,0,0.12)]">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              className="rounded-full px-3 py-1.5 text-xs font-medium text-stone-500 hover:bg-white/70 hover:text-stone-800 cursor-pointer"
              onPress={() => navigate("/sections")}
            >
              <ArrowLeft size={14} /> Back
            </Button>
            <span className="hidden h-5 w-px bg-stone-300/50 sm:block" aria-hidden="true" />
            {content && itemFields.length ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-dashed border-amber-900/30 bg-amber-50/40 px-4 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100/60 cursor-pointer"
                onPress={() =>
                  setContent((current) => ({
                    ...current,
                    items: [...current.items, blankItem(itemSection)],
                  }))
                }
              >
                <ListPlus size={14} /> Add item
              </Button>
            ) : null}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100/80 px-3 py-1 text-[11px] font-medium text-stone-600">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              {content?.items?.length
                ? `${content.items.length} item${content.items.length === 1 ? "" : "s"}`
                : "No items"}
            </span>
          </div>
          <Button
            type="submit"
            variant="primary"
            className="glass-btn-primary rounded-full px-6 py-2 text-sm font-medium cursor-pointer"
            isDisabled={!section || !content || !name.trim()}
            isPending={saveSection.isPending}
          >
            <Save size={15} /> Save section
          </Button>
        </div>
      </form>
    </div>
  );
}
