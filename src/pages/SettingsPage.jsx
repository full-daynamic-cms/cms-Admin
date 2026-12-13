import { useEffect, useState } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Globe,
  Image,
  Languages,
  Mail,
  Phone,
  Save,
  Settings2,
  Share2,
  Wrench,
} from "lucide-react";
import { toast } from "react-toastify";
import { PageHeader } from "@/components/PageBits";
import { useAdminSettings, useSaveSettings } from "@/landing/settingsQueries";
import { useAdminLanguages } from "@/landing/languageQueries";

function languageCode(lang) {
  return lang?.code || lang?.languageCode || lang?.iso || lang?.name || "";
}

function languageLabel(lang) {
  return lang?.name || lang?.label || languageCode(lang);
}

// API may return social link fields as per-language objects like { en: "facebook" }
// or use different key names — coerce everything to plain strings.
function toText(value, preferredLang = "en") {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object") {
    if (preferredLang && typeof value[preferredLang] === "string") return value[preferredLang];
    if (typeof value.en === "string") return value.en;
    const first = Object.values(value).find((v) => typeof v === "string");
    return first ?? "";
  }
  return "";
}

function normalizeSocialLinks(links) {
  if (!Array.isArray(links)) {
    // Some APIs return an object map like { facebook: "https://…" }
    if (links && typeof links === "object") {
      return Object.entries(links).map(([platform, url]) => ({
        platform,
        url: toText(url),
      }));
    }
    return [];
  }
  return links.map((link) => {
    if (typeof link === "string") return { platform: "", url: link };
    if (!link || typeof link !== "object") return { platform: "", url: "" };
    return {
      platform: toText(link.platform ?? link.name ?? link.label ?? link.network),
      url: toText(link.url ?? link.href ?? link.link),
    };
  });
}

export function SettingsPage() {
  const settingsQuery = useAdminSettings();
  const languagesQuery = useAdminLanguages();
  const saveSettings = useSaveSettings();

  const settings = settingsQuery.data;
  const languages = Array.isArray(languagesQuery.data) ? languagesQuery.data : [];

  const [websiteName, setWebsiteName] = useState("");
  const [logo, setLogo] = useState("");
  const [favicon, setFavicon] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState("en");
  const [supportedLanguages, setSupportedLanguages] = useState([]);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [contact, setContact] = useState({ email: "", phone: "", address: "" });
  const [socialLinks, setSocialLinks] = useState([]);
  const [headerRaw, setHeaderRaw] = useState("{}");
  const [footerRaw, setFooterRaw] = useState("{}");
  const [headerError, setHeaderError] = useState("");
  const [footerError, setFooterError] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (hydrated || settingsQuery.isLoading) return;
    if (settings) {
      setWebsiteName(settings.websiteName || "");
      setLogo(settings.logo || "");
      setFavicon(settings.favicon || "");
      setDefaultLanguage(settings.defaultLanguage || "en");
      setSupportedLanguages(Array.isArray(settings.supportedLanguages) ? settings.supportedLanguages : []);
      setMaintenanceMode(Boolean(settings.maintenanceMode));
      setMaintenanceMessage(settings.maintenanceMessage || "");
      setContact({
        email: settings.contact?.email || "",
        phone: settings.contact?.phone || "",
        address: settings.contact?.address || "",
      });
      setSocialLinks(normalizeSocialLinks(settings.socialLinks));
      setHeaderRaw(settings.header ? JSON.stringify(settings.header, null, 2) : "{}");
      setFooterRaw(settings.footer ? JSON.stringify(settings.footer, null, 2) : "{}");
    }
    setHydrated(true);
  }, [settings, settingsQuery.isLoading, hydrated]);

  function toggleSupportedLanguage(code) {
    setSupportedLanguages((cur) =>
      cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code],
    );
  }

  function updateSocialLink(index, field, value) {
    setSocialLinks((cur) =>
      cur.map((link, i) => (i === index ? { ...link, [field]: value } : link)),
    );
  }

  function addSocialLink() {
    setSocialLinks((cur) => [...cur, { platform: "", url: "" }]);
  }

  function removeSocialLink(index) {
    setSocialLinks((cur) => cur.filter((_, i) => i !== index));
  }

  function validateJson(str, setter) {
    try {
      JSON.parse(str);
      setter("");
      return true;
    } catch {
      setter("Invalid JSON");
      return false;
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!websiteName.trim()) {
      toast.error("Website name is required");
      return;
    }
    const headerOk = validateJson(headerRaw, setHeaderError);
    const footerOk = validateJson(footerRaw, setFooterError);
    if (!headerOk || !footerOk) {
      toast.error("Please fix the invalid JSON in Advanced settings");
      return;
    }

    const payload = {
      websiteName: websiteName.trim(),
      defaultLanguage,
      supportedLanguages,
      maintenanceMode,
      maintenanceMessage: maintenanceMessage.trim(),
      logo: logo.trim(),
      favicon: favicon.trim(),
      contact: {
        email: contact.email.trim(),
        phone: contact.phone.trim(),
        address: contact.address.trim(),
      },
      socialLinks: socialLinks
        .map((l) => ({ platform: toText(l.platform).trim(), url: toText(l.url).trim() }))
        .filter((l) => l.platform || l.url),
      header: JSON.parse(headerRaw),
      footer: JSON.parse(footerRaw),
    };

    if (settings?._id || settings?.id) {
      payload.id = settings._id || settings.id;
    }

    try {
      const result = await saveSettings.mutateAsync(payload);
      toast.success(result?.message || "Settings saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save settings");
    }
  }

  const languageOptions = languages.length
    ? languages.map(languageCode).filter(Boolean)
    : supportedLanguages.length
      ? supportedLanguages
      : ["en"];

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Settings"
        description="Configure global website settings — branding, languages, maintenance mode, contact info, and social links."
      />

      {settingsQuery.isLoading ? (
        <p className="text-sm text-stone-500">Loading settings…</p>
      ) : settingsQuery.isError ? (
        <div className="glass-panel rounded-2xl p-6 text-center text-sm text-rose-600 border border-rose-200/60">
          {settingsQuery.error?.message || "Could not load settings"}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-6 pb-24">
          {/* General */}
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-4">
              <Globe size={16} className="text-amber-800" />
              <h2 className="font-serif text-2xl text-ink">General</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField value={websiteName} onChange={setWebsiteName} isRequired>
                <Label className="text-xs font-medium text-stone-700">Website Name</Label>
                <Input placeholder="e.g. Northline Builders" />
              </TextField>
              <div />
              <TextField value={logo} onChange={setLogo}>
                <Label className="text-xs font-medium text-stone-700">Logo URL</Label>
                <div className="relative flex items-center">
                  <Image size={14} className="absolute left-3 text-stone-400" />
                  <Input className="pl-9 w-full" placeholder="https://…/logo.png" />
                </div>
              </TextField>
              <TextField value={favicon} onChange={setFavicon}>
                <Label className="text-xs font-medium text-stone-700">Favicon URL</Label>
                <div className="relative flex items-center">
                  <Image size={14} className="absolute left-3 text-stone-400" />
                  <Input className="pl-9 w-full" placeholder="https://…/favicon.ico" />
                </div>
              </TextField>
            </div>
          </section>

          {/* Languages */}
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-4">
              <Languages size={16} className="text-amber-800" />
              <h2 className="font-serif text-2xl text-ink">Languages</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Default Language</label>
                <select
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                  className="glass-panel w-full rounded-xl border border-white/65 px-3 py-2 text-sm text-ink outline-none focus:border-amber-600 focus:bg-white/80 transition-colors"
                >
                  {languageOptions.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Supported Languages
                </label>
                {languages.length === 0 ? (
                  <Input
                    value={supportedLanguages.join(", ")}
                    onChange={(v) => setSupportedLanguages(v.split(",").map((s) => s.trim()).filter(Boolean))}
                    placeholder="en, ar, fr"
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {languages.map((lang) => {
                      const code = languageCode(lang);
                      if (!code) return null;
                      const active = supportedLanguages.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => toggleSupportedLanguage(code)}
                          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer border ${
                            active
                              ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                              : "glass-pill text-stone-600 border-white/60 hover:bg-white/80"
                          }`}
                        >
                          {languageLabel(lang)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Maintenance */}
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-4">
              <Wrench size={16} className="text-amber-800" />
              <h2 className="font-serif text-2xl text-ink">Maintenance Mode</h2>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <button
                type="button"
                role="switch"
                aria-checked={maintenanceMode}
                onClick={() => setMaintenanceMode((v) => !v)}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  maintenanceMode ? "bg-amber-600" : "bg-stone-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    maintenanceMode ? "translate-x-5.5" : "translate-x-0.5"
                  }`}
                />
              </button>
              <span className="text-sm text-stone-700">
                {maintenanceMode ? "Site is in maintenance mode" : "Site is live"}
              </span>
            </div>
            {maintenanceMode && (
              <TextField value={maintenanceMessage} onChange={setMaintenanceMessage}>
                <Label className="text-xs font-medium text-stone-700">Maintenance Message</Label>
                <Input placeholder="We'll be back soon…" />
              </TextField>
            )}
          </section>

          {/* Contact Info */}
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-4">
              <Mail size={16} className="text-amber-800" />
              <h2 className="font-serif text-2xl text-ink">Contact Information</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField value={contact.email} onChange={(email) => setContact((c) => ({ ...c, email }))}>
                <Label className="text-xs font-medium text-stone-700">Email</Label>
                <Input placeholder="hello@example.com" type="email" />
              </TextField>
              <TextField value={contact.phone} onChange={(phone) => setContact((c) => ({ ...c, phone }))}>
                <Label className="text-xs font-medium text-stone-700">Phone</Label>
                <div className="relative flex items-center">
                  <Phone size={14} className="absolute left-3 text-stone-400" />
                  <Input className="pl-9 w-full" placeholder="+1 555 000 0000" />
                </div>
              </TextField>
              <TextField value={contact.address} onChange={(address) => setContact((c) => ({ ...c, address }))}>
                <Label className="text-xs font-medium text-stone-700">Address</Label>
                <Input placeholder="123 Main St, City" />
              </TextField>
            </div>
          </section>

          {/* Social Links */}
          <section className="glass-card rounded-2xl p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Share2 size={16} className="text-amber-800" />
                <h2 className="font-serif text-2xl text-ink">Social Links</h2>
              </div>
              <Button
                type="button"
                variant="outline"
                className="glass-btn-outline rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                onPress={addSocialLink}
              >
                + Add link
              </Button>
            </div>
            {socialLinks.length === 0 ? (
              <p className="text-xs text-stone-500 py-3 text-center">
                No social links yet. Click &ldquo;Add link&rdquo; to add one.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {socialLinks.map((link, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <TextField
                      value={toText(link.platform)}
                      onChange={(v) => updateSocialLink(index, "platform", v)}
                      className="flex-1"
                    >
                      <Input placeholder="Platform (e.g. facebook)" />
                    </TextField>
                    <TextField
                      value={toText(link.url)}
                      onChange={(v) => updateSocialLink(index, "url", v)}
                      className="flex-2"
                    >
                      <Input placeholder="https://…" />
                    </TextField>
                    <Button
                      type="button"
                      isIconOnly
                      variant="ghost"
                      aria-label="Remove social link"
                      className="rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50/70"
                      onPress={() => removeSocialLink(index)}
                    >
                      ×
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Advanced: header/footer JSON */}
          <section className="glass-card overflow-hidden rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-white/40 md:px-6"
            >
              <div className="flex items-center gap-2">
                <Code2 size={16} className="text-amber-800" />
                <h2 className="font-serif text-xl text-ink">Advanced (header & footer JSON)</h2>
              </div>
              {advancedOpen ? <ChevronUp size={16} className="text-stone-500" /> : <ChevronDown size={16} className="text-stone-500" />}
            </button>

            {advancedOpen && (
              <div className="grid gap-4 px-5 pb-5 pt-1 border-t border-white/40 md:px-6 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Header</label>
                  <textarea
                    value={headerRaw}
                    onChange={(e) => setHeaderRaw(e.target.value)}
                    rows={8}
                    spellCheck={false}
                    className={`w-full rounded-xl border bg-white/70 px-3 py-2 font-mono text-xs text-ink focus:outline-none focus:ring-1 transition resize-y ${
                      headerError ? "border-rose-300 focus:ring-rose-400/60" : "border-stone-200/80 focus:ring-amber-400/60 focus:border-amber-400/60"
                    }`}
                  />
                  {headerError && <p className="mt-1 text-[11px] text-rose-600">{headerError}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Footer</label>
                  <textarea
                    value={footerRaw}
                    onChange={(e) => setFooterRaw(e.target.value)}
                    rows={8}
                    spellCheck={false}
                    className={`w-full rounded-xl border bg-white/70 px-3 py-2 font-mono text-xs text-ink focus:outline-none focus:ring-1 transition resize-y ${
                      footerError ? "border-rose-300 focus:ring-rose-400/60" : "border-stone-200/80 focus:ring-amber-400/60 focus:border-amber-400/60"
                    }`}
                  />
                  {footerError && <p className="mt-1 text-[11px] text-rose-600">{footerError}</p>}
                </div>
              </div>
            )}
          </section>

          {/* Sticky save bar */}
          <div className="glass-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 shadow-[0_12px_40px_rgb(0,0,0,0.12)]">
            <span className="flex items-center gap-1.5 text-xs text-stone-500">
              <Settings2 size={13} /> Changes apply to the whole site
            </span>
            <Button
              type="submit"
              variant="primary"
              className="glass-btn-primary rounded-full px-6 py-2 text-sm font-medium cursor-pointer"
              isPending={saveSettings.isPending}
            >
              <Save size={15} /> Save settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
