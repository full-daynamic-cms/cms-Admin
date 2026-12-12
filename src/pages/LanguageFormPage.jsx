import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Input, Label, TextField } from "@heroui/react";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "react-toastify";
import { PageHeader } from "@/components/PageBits";
import { useAdminLanguages, useSaveLanguage } from "@/landing/languageQueries";

const DIRECTIONS = [
  { id: "ltr", label: "Left to right (LTR)" },
  { id: "rtl", label: "Right to left (RTL)" },
];

export function LanguageFormPage() {
  const { languageId } = useParams();
  const isEdit = Boolean(languageId);
  const navigate = useNavigate();
  const saveLanguage = useSaveLanguage();
  const languagesQuery = useAdminLanguages();
  const languages = Array.isArray(languagesQuery.data) ? languagesQuery.data : [];
  const language = isEdit
    ? languages.find((row) => String(row._id || row.id) === String(languageId)) ?? null
    : null;

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [nativeName, setNativeName] = useState("");
  const [direction, setDirection] = useState("ltr");
  const [isActive, setIsActive] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (hydrated) return;
    if (isEdit && languagesQuery.isLoading) return;
    if (isEdit && !language) return;
    if (language) {
      setName(language.name || "");
      setCode(language.code || "");
      setNativeName(language.nativeName || "");
      setDirection(language.direction || "ltr");
      setIsActive(language.isActive !== false && language.status !== "inactive");
    }
    setHydrated(true);
  }, [language, isEdit, languagesQuery.isLoading, hydrated]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!name.trim() || !code.trim()) {
      toast.error("Please fill in Name and Code");
      return;
    }

    setFieldErrors({});
    const payload = {
      name: name.trim(),
      nativeName: nativeName.trim(),
      direction,
      isActive,
    };
    // Language code cannot be changed after creation
    if (!isEdit) {
      payload.code = code.trim().toLowerCase();
    } else if (language?.code) {
      payload.code = language.code;
    }

    if (isEdit && language) {
      payload.id = language._id || language.id;
    }

    try {
      const result = await saveLanguage.mutateAsync(payload);
      toast.success(result?.message || (isEdit ? "Language updated" : "Language created"));
      navigate("/languages");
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
        const msg = data?.message || err?.message || "Failed to save language";
        toast.error(msg === "Validation failed" ? "Please check the form and try again" : msg);
      }
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Management"
        title={isEdit ? "Edit language" : "Add language"}
        description="Configure the language name, code, native name, and text direction."
        action={
          <Button
            variant="outline"
            className="glass-btn-outline rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer"
            onPress={() => navigate("/languages")}
          >
            <ArrowLeft size={14} /> Back to languages
          </Button>
        }
      />

      {isEdit && languagesQuery.isLoading ? (
        <p className="text-sm text-stone-500">Loading language…</p>
      ) : isEdit && !language ? (
        <p className="text-sm text-stone-500">Language not found.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-6 pb-24">
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <h2 className="font-serif text-2xl text-ink">Language details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField value={name} onChange={setName} isRequired isInvalid={Boolean(fieldErrors.name)}>
                <Label className="text-xs font-medium text-stone-700">Name</Label>
                <Input placeholder="e.g. Urdu, English, Arabic" />
                {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
              </TextField>

              <TextField
                value={code}
                onChange={setCode}
                isRequired
                isDisabled={isEdit}
                isInvalid={Boolean(fieldErrors.code)}
              >
                <Label className="text-xs font-medium text-stone-700">Code</Label>
                <Input placeholder="e.g. ur, en, ar" className="lowercase" />
                {fieldErrors.code && <p className="mt-1 text-xs text-rose-600">{fieldErrors.code}</p>}
                {isEdit && <p className="mt-1 text-[11px] text-stone-400">Language code cannot be changed</p>}
              </TextField>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField value={nativeName} onChange={setNativeName} isInvalid={Boolean(fieldErrors.nativeName)}>
                <Label className="text-xs font-medium text-stone-700">Native Name</Label>
                <Input placeholder="e.g. اردو, العربية" dir="auto" />
                {fieldErrors.nativeName && <p className="mt-1 text-xs text-rose-600">{fieldErrors.nativeName}</p>}
              </TextField>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Direction</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  className="glass-panel w-full rounded-xl border border-white/65 px-3 py-2 text-sm text-ink outline-none focus:border-amber-600 focus:bg-white/80 transition-colors"
                >
                  {DIRECTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-amber-600"
                />
                <span className="text-sm font-medium text-stone-700">Active</span>
              </label>
            </div>
          </section>

          <div className="glass-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_12px_40px_rgb(0,0,0,0.12)]">
            <span className="text-xs text-stone-500">
              {code ? `/${code.trim().toLowerCase()}` : "Language code not set"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                className="rounded-full px-4 py-2 text-xs font-medium text-stone-500 hover:bg-white/70 hover:text-stone-800 cursor-pointer"
                onPress={() => navigate("/languages")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="glass-btn-primary rounded-full px-6 py-2 text-sm font-medium cursor-pointer"
                isPending={saveLanguage.isPending}
              >
                <Save size={15} /> {isEdit ? "Update language" : "Create language"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
