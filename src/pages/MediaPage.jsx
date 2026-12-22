import { useRef, useState } from "react";
import { Button, Chip, Input, Label, Modal, TextField } from "@heroui/react";
import {
  Copy,
  FileImage,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "react-toastify";
import { ConfirmDialog, TextControl } from "@/components/Fields";
import { PageHeader } from "@/components/PageBits";
import { useAdminMedia, useAdminMediaFolders, useSaveAdminMedia } from "@/landing/mediaQueries";

function mediaId(row) {
  return row?._id || row?.id;
}

function mediaUrl(row) {
  return row?.url || row?.src || row?.fileUrl || row?.path || row?.image || "";
}

function mediaName(row) {
  return row?.name || row?.filename || row?.originalName || row?.altText || "Untitled";
}

function mediaAlt(row) {
  return row?.altText || row?.alt || "";
}

function mediaFolder(row) {
  return row?.folder || row?.folderName || "";
}

function mediaType(row) {
  return String(row?.mimeType || row?.type || row?.contentType || "").toLowerCase();
}

function isImage(row) {
  const type = mediaType(row);
  if (type.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)(\?|$)/i.test(mediaUrl(row));
}

function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaPage() {
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadForm, setUploadForm] = useState({ altText: "", folder: "" });
  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({ altText: "", folder: "" });
  const [editFile, setEditFile] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const fileInputRef = useRef(null);
  const editFileInputRef = useRef(null);

  const mediaQuery = useAdminMedia({
    search: search || undefined,
    folder: folder || undefined,
    page,
    limit: 48,
  });
  const foldersQuery = useAdminMediaFolders();
  const saveMedia = useSaveAdminMedia();

  const items = Array.isArray(mediaQuery.data) ? mediaQuery.data : [];
  const folders = Array.isArray(foldersQuery.data) ? foldersQuery.data : [];
  const folderOptions = ["general", "sections", ...folders
    .map((f) => (typeof f === "string" ? f : f?.name || f?.folder || f?.value))
    .filter(Boolean)]
    .filter((name, i, arr) => arr.indexOf(name) === i);

  function openUpload() {
    setUploadFiles([]);
    setUploadForm({ altText: "", folder: folder || "" });
    setUploadOpen(true);
  }

  function onPickUploadFiles(files) {
    setUploadFiles(Array.from(files || []));
  }

  async function onUpload() {
    if (!uploadFiles.length) {
      toast.error("Choose at least one file");
      return;
    }
    setUploading(true);
    try {
      for (const file of uploadFiles) {
        const body = new FormData();
        body.append("file", file);
        if (uploadForm.altText) body.append("altText", uploadForm.altText);
        if (uploadForm.folder) body.append("folder", uploadForm.folder);
        await saveMedia.mutateAsync(body);
      }
      toast.success(uploadFiles.length === 1 ? "File uploaded" : `${uploadFiles.length} files uploaded`);
      setUploadOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function openEdit(item) {
    setEditItem(item);
    setEditForm({ altText: mediaAlt(item), folder: mediaFolder(item) });
    setEditFile(null);
    if (editFileInputRef.current) editFileInputRef.current.value = "";
  }

  async function onSaveEdit() {
    const id = mediaId(editItem);
    if (!id) return;
    try {
      if (editFile) {
        const body = new FormData();
        body.append("file", editFile);
        body.append("altText", editForm.altText);
        body.append("folder", editForm.folder);
        await saveMedia.mutateAsync(body);
      } else {
        await saveMedia.mutateAsync({ id, altText: editForm.altText, folder: editForm.folder });
      }
      toast.success("Media updated");
      setEditItem(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Could not update media");
    }
  }

  async function onDelete() {
    const id = mediaId(deleteItem);
    if (!id) return;
    try {
      await saveMedia.mutateAsync({ id, action: "delete" });
      toast.success("Media deleted");
      setDeleteItem(null);
      if (previewItem && mediaId(previewItem) === id) setPreviewItem(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Could not delete media");
    }
  }

  async function onCopyUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copied");
    } catch {
      toast.error("Could not copy URL");
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Media Library"
        description="Upload, organize and manage images and files used across your site."
        action={
          <Button
            variant="primary"
            className="glass-btn-primary rounded-full px-5 py-2 text-xs font-medium cursor-pointer"
            onPress={openUpload}
          >
            <Upload size={14} /> Upload files
          </Button>
        }
      />

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <TextField value={search} onChange={(v) => { setSearch(v); setPage(1); }} aria-label="Search media" className="w-full max-w-sm">
          <Input
            placeholder="Search by name or alt text…"
            className="w-full rounded-xl border border-stone-300/80 bg-white/70 px-3 py-2 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-400/60 focus:border-amber-400/60 transition"
          />
        </TextField>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setFolder(""); setPage(1); }}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              !folder ? "bg-stone-900 text-white" : "glass-pill text-stone-600 hover:text-stone-900 hover:bg-white/80"
            }`}
          >
            All files
          </button>
          {folderOptions.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => { setFolder(name); setPage(1); }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                folder === name ? "bg-stone-900 text-white" : "glass-pill text-stone-600 hover:text-stone-900 hover:bg-white/80"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {mediaQuery.isLoading && (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
          Loading media…
        </div>
      )}

      {mediaQuery.isError && (
        <div className="glass-panel rounded-2xl p-6 text-center text-sm text-rose-600 border border-rose-200/60">
          {mediaQuery.error?.message || "Could not load media"}
        </div>
      )}

      {!mediaQuery.isLoading && !mediaQuery.isError && items.length === 0 && (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <ImageIcon size={28} className="mx-auto text-stone-300" />
          <p className="mt-3 text-sm text-stone-500">No media found. Upload your first file to get started.</p>
        </div>
      )}

      {!mediaQuery.isLoading && items.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {items.map((item) => {
            const url = mediaUrl(item);
            const image = isImage(item);
            return (
              <div
                key={mediaId(item)}
                className="glass-panel group relative overflow-hidden rounded-2xl border border-white/60"
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="block aspect-square w-full cursor-pointer bg-stone-100/60"
                >
                  {image && url ? (
                    <img src={url} alt={mediaAlt(item)} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-stone-400">
                      <FileImage size={28} />
                    </span>
                  )}
                </button>
                <div className="p-2.5">
                  <p className="truncate text-xs font-medium text-ink" title={mediaName(item)}>
                    {mediaName(item)}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-stone-400">
                    {[mediaFolder(item), formatSize(item.size)].filter(Boolean).join(" · ") || mediaType(item) || "file"}
                  </p>
                </div>
                <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    title="Edit details"
                    onClick={() => openEdit(item)}
                    className="grid h-7 w-7 place-items-center rounded-lg glass-pill text-stone-600 hover:text-sky-800 hover:bg-sky-100/70 cursor-pointer"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    title="Copy URL"
                    onClick={() => onCopyUrl(url)}
                    className="grid h-7 w-7 place-items-center rounded-lg glass-pill text-stone-600 hover:text-emerald-800 hover:bg-emerald-100/70 cursor-pointer"
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => setDeleteItem(item)}
                    className="grid h-7 w-7 place-items-center rounded-lg glass-pill text-stone-600 hover:text-rose-700 hover:bg-rose-100/70 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {items.length > 0 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button
            variant="ghost"
            className="rounded-full px-4 py-1.5 text-xs glass-pill cursor-pointer disabled:opacity-40"
            isDisabled={page <= 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="text-xs text-stone-500">Page {page}</span>
          <Button
            variant="ghost"
            className="rounded-full px-4 py-1.5 text-xs glass-pill cursor-pointer disabled:opacity-40"
            isDisabled={items.length < 48}
            onPress={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {/* Preview modal */}
      <Modal isOpen={Boolean(previewItem)} onOpenChange={(open) => !open && setPreviewItem(null)}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="glass-modal relative max-w-3xl overflow-hidden p-0">
              {previewItem && (
                <>
                  <div className="flex max-h-[80vh] items-center justify-center bg-stone-950/90 p-4">
                    {isImage(previewItem) && mediaUrl(previewItem) ? (
                      <img src={mediaUrl(previewItem)} alt={mediaAlt(previewItem)} className="max-h-[70vh] max-w-full rounded-lg object-contain" />
                    ) : (
                      <div className="grid place-items-center text-stone-300">
                        <FileImage size={48} />
                        <p className="mt-2 text-sm">{mediaName(previewItem)}</p>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="truncate text-sm font-medium text-ink">{mediaName(previewItem)}</p>
                    <p className="mt-0.5 truncate text-xs text-stone-500">{mediaUrl(previewItem)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-full text-xs glass-pill cursor-pointer"
                        onPress={() => openEdit(previewItem)}
                      >
                        <Pencil size={12} /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-full text-xs glass-pill cursor-pointer"
                        onPress={() => onCopyUrl(mediaUrl(previewItem))}
                      >
                        <Copy size={12} /> Copy URL
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-full text-xs glass-pill text-rose-700 hover:bg-rose-100/70 cursor-pointer"
                        onPress={() => setDeleteItem(previewItem)}
                      >
                        <Trash2 size={12} /> Delete
                      </Button>
                      <Button slot="close" variant="ghost" className="rounded-full text-xs hover:bg-white/60 ml-auto">
                        Close
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Upload modal */}
      <Modal isOpen={uploadOpen} onOpenChange={setUploadOpen}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="glass-modal w-[min(520px,calc(100vw-2rem))] p-4 sm:p-6">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading className="font-serif text-2xl text-ink">Upload media</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div className="grid gap-4">
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => onPickUploadFiles(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300/80 bg-white/50 px-4 py-6 text-sm text-stone-500 transition hover:border-amber-400/60 hover:bg-amber-50/40"
                    >
                      <Upload size={20} className="text-stone-400" />
                      {uploadFiles.length
                        ? `${uploadFiles.length} file${uploadFiles.length > 1 ? "s" : ""} selected — click to change`
                        : "Click to choose files"}
                    </button>
                    {uploadFiles.length > 0 && (
                      <div className="mt-2 rounded-xl border border-white/60 bg-white/50 p-2">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          Selected files
                        </p>
                        <ul className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                          {uploadFiles.map((f, i) => {
                            const preview = f.type?.startsWith("image/") ? URL.createObjectURL(f) : null;
                            return (
                              <li key={`${f.name}-${i}`} className="group relative overflow-hidden rounded-lg border border-white/60 bg-stone-100/60">
                                {preview ? (
                                  <img src={preview} alt={f.name} className="aspect-square w-full object-cover" />
                                ) : (
                                  <span className="grid aspect-square w-full place-items-center text-stone-400">
                                    <FileImage size={20} />
                                  </span>
                                )}
                                <span className="block truncate px-1.5 py-1 text-[10px] text-stone-500" title={f.name}>
                                  {f.name}
                                </span>
                                <button
                                  type="button"
                                  title="Remove"
                                  onClick={() => setUploadFiles((cur) => cur.filter((_, idx) => idx !== i))}
                                  className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-stone-900/70 text-white opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                                >
                                  ×
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                  <TextControl
                    label="Alt text"
                    value={uploadForm.altText}
                    onChange={(v) => setUploadForm((f) => ({ ...f, altText: v }))}
                    placeholder="Describe these files for accessibility & SEO"
                  />
                  <TextField value={uploadForm.folder} onChange={(v) => setUploadForm((f) => ({ ...f, folder: v }))} className="w-full">
                    <Label className="text-xs font-medium text-stone-700">Folder</Label>
                    <Input
                      placeholder="e.g. projects, blog, team"
                      className="w-full rounded-xl border border-stone-300/80 bg-white/70 px-3 py-2 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-400/60 focus:border-amber-400/60 transition"
                    />
                  </TextField>
                  {folderOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {folderOptions.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setUploadForm((f) => ({ ...f, folder: name }))}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                            uploadForm.folder === name ? "bg-stone-900 text-white" : "glass-pill text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          <FolderOpen size={11} /> {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="ghost" className="rounded-full hover:bg-white/60">
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  className="glass-btn-primary rounded-full px-5 py-2 text-xs font-medium cursor-pointer"
                  onPress={onUpload}
                  isPending={uploading}
                  isDisabled={!uploadFiles.length}
                >
                  <Upload size={14} /> Upload
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Edit modal */}
      <Modal isOpen={Boolean(editItem)} onOpenChange={(open) => !open && setEditItem(null)}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="glass-modal w-[min(480px,calc(100vw-2rem))] p-4 sm:p-6">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading className="font-serif text-2xl text-ink">Edit media</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div className="grid gap-4">
                  {editItem && isImage(editItem) && mediaUrl(editItem) && (
                    <img src={mediaUrl(editItem)} alt={mediaAlt(editItem)} className="max-h-48 w-full rounded-xl object-cover border border-white/60" />
                  )}
                  <div>
                    <input
                      ref={editFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300/80 bg-white/50 px-4 py-3 text-xs font-medium text-stone-600 transition hover:border-amber-400/60 hover:bg-amber-50/40"
                    >
                      <Upload size={14} className="text-stone-400" />
                      {editFile ? `Replace with: ${editFile.name}` : "Replace image file (optional)"}
                    </button>
                    {editFile && (
                      <button
                        type="button"
                        onClick={() => { setEditFile(null); if (editFileInputRef.current) editFileInputRef.current.value = ""; }}
                        className="mt-1 text-[11px] text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear selected file
                      </button>
                    )}
                  </div>
                  <TextControl
                    label="Alt text"
                    value={editForm.altText}
                    onChange={(v) => setEditForm((f) => ({ ...f, altText: v }))}
                    placeholder="Describe this image for accessibility & SEO"
                  />
                  <TextField value={editForm.folder} onChange={(v) => setEditForm((f) => ({ ...f, folder: v }))} className="w-full">
                    <Label className="text-xs font-medium text-stone-700">Folder</Label>
                    <Input
                      placeholder="e.g. projects, blog, team"
                      className="w-full rounded-xl border border-stone-300/80 bg-white/70 px-3 py-2 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-400/60 focus:border-amber-400/60 transition"
                    />
                  </TextField>
                  {folderOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {folderOptions.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setEditForm((f) => ({ ...f, folder: name }))}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                            editForm.folder === name ? "bg-stone-900 text-white" : "glass-pill text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          <FolderOpen size={11} /> {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="ghost" className="rounded-full hover:bg-white/60">
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  className="glass-btn-primary rounded-full px-5 py-2 text-xs font-medium cursor-pointer"
                  onPress={onSaveEdit}
                  isPending={saveMedia.isPending}
                >
                  Save
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        title="Delete this file?"
        body={`"${deleteItem ? mediaName(deleteItem) : "This file"}" will be permanently removed from the media library.`}
        open={Boolean(deleteItem)}
        onOpenChange={(open) => !open && setDeleteItem(null)}
        onConfirm={onDelete}
        pending={saveMedia.isPending}
      />
    </div>
  );
}
