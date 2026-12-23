import { useState } from "react";
import { Button, Chip, Modal } from "@heroui/react";
import {
  Archive,
  CheckCheck,
  Eye,
  Loader2,
  Mail,
  MailOpen,
  MessageSquare,
  Phone,
  User,
} from "lucide-react";
import { toast } from "react-toastify";
import { DataTable } from "@/components/DataTable";
import { ConfirmDialog } from "@/components/Fields";
import { PageHeader } from "@/components/PageBits";
import { useAdminContacts, useContactAction } from "@/landing/contactQueries";

const statusTones = {
  new: "bg-sky-100/70 text-sky-950 border-sky-300/60",
  read: "bg-amber-100/70 text-amber-950 border-amber-300/60",
  replied: "bg-emerald-100/70 text-emerald-950 border-emerald-300/60",
  archived: "bg-stone-200/70 text-stone-800 border-stone-300/60",
};

const NEXT_STATUS = {
  new: "read",
  read: "replied",
  replied: "archived",
  archived: "new",
};

function shownDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function contactName(row) {
  return row.name || row.fullName || row.senderName || row.user?.name || "Unknown sender";
}

function contactEmail(row) {
  return row.email || row.senderEmail || row.user?.email || "";
}

function contactPhone(row) {
  return row.phone || row.mobile || row.senderPhone || "";
}

function contactSubject(row) {
  return row.subject || row.title || "No subject";
}

function contactMessage(row) {
  return row.message || row.body || row.content || row.description || "";
}

export function ContactsPage() {
  const contactsQuery = useAdminContacts();
  const contactAction = useContactAction();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [contactToDelete, setContactToDelete] = useState(null);
  const [viewContact, setViewContact] = useState(null);
  const [pendingId, setPendingId] = useState(null);

  const contacts = Array.isArray(contactsQuery.data) ? contactsQuery.data : [];

  function onDeletePrompt(contact) {
    setContactToDelete(contact);
    setDeleteOpen(true);
  }

  async function onConfirmDelete() {
    if (!contactToDelete) return;
    const id = contactToDelete._id || contactToDelete.id;
    try {
      await contactAction.mutateAsync({ id, action: "delete" });
      toast.success("Contact message deleted");
      setDeleteOpen(false);
      setContactToDelete(null);
      if (viewContact && (viewContact._id || viewContact.id) === id) setViewContact(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete message");
    }
  }

  async function onSetStatus(contact, status) {
    const id = contact._id || contact.id;
    setPendingId(id);
    try {
      await contactAction.mutateAsync({ id, status });
      toast.success(`Marked as ${status}`);
      if (viewContact && (viewContact._id || viewContact.id) === id) {
        setViewContact((cur) => (cur ? { ...cur, status } : cur));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update status");
    } finally {
      setPendingId(null);
    }
  }

  async function onView(contact) {
    setViewContact(contact);
    const id = contact._id || contact.id;
    const st = String(contact.status || "new").toLowerCase();
    if (st === "new" && id) {
      setPendingId(id);
      try {
        await contactAction.mutateAsync({ id, status: "read" });
        setViewContact((cur) => (cur ? { ...cur, status: "read" } : cur));
      } catch {
        // non-fatal: viewing still works
      } finally {
        setPendingId(null);
      }
    }
  }

  const columns = [
    {
      header: "Sender",
      rowHeader: true,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lanraro-br from-sky-50 to-sky-100 border border-sky-300/40 text-sky-800 shadow-xs">
            <User size={15} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-ink leading-tight truncate">
              {contactName(row)}
            </p>
            <p className="text-[10px] text-stone-400 font-medium mt-0.5 truncate max-w-45">
              {contactEmail(row) || "—"}
            </p>
          </div>
        </div>
      ),
    },
    {
      header: "Subject",
      cell: (row) => (
        <div className="min-w-0 max-w-60">
          <p className="text-xs font-medium text-ink truncate" title={contactSubject(row)}>
            {contactSubject(row)}
          </p>
          <p className="text-[11px] text-stone-500 italic line-clamp-1 mt-0.5" title={contactMessage(row)}>
            {contactMessage(row) ? `"${contactMessage(row).slice(0, 70)}${contactMessage(row).length > 70 ? "…" : ""}"` : "—"}
          </p>
        </div>
      ),
    },
    {
      header: "Phone",
      cell: (row) => (
        <span className="text-xs text-stone-600 whitespace-nowrap">
          {contactPhone(row) || "—"}
        </span>
      ),
    },
    {
      header: "Received",
      cell: (row) => (
        <span className="text-xs text-stone-500 whitespace-nowrap">
          {shownDate(row.createdAt || row.updatedAt)}
        </span>
      ),
    },
    {
      header: "Status",
      cell: (row) => {
        const st = String(row.status || "new").toLowerCase();
        return (
          <Chip
            size="sm"
            className={`capitalize glass-pill border backdrop-blur-md px-2.5 py-0.5 text-xs font-medium ${statusTones[st] ?? "bg-stone-200/60 text-stone-700"}`}
          >
            {st === "new" && (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-500 mr-1.5 animate-pulse" />
            )}
            {st}
          </Chip>
        );
      },
    },
    {
      header: "Quick Actions",
      cell: (row) => {
        const id = row._id || row.id;
        const st = String(row.status || "new").toLowerCase();
        const isPending = pendingId === id;
        const next = NEXT_STATUS[st] || "read";

        return (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isPending}
              onClick={() => onView(row)}
              title="View message"
              className="grid h-7 w-7 place-items-center rounded-lg glass-pill text-stone-500 hover:text-sky-900 hover:bg-sky-100/60 transition-all cursor-pointer disabled:opacity-50"
            >
              <Eye size={13} />
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => onSetStatus(row, next)}
              title={`Mark as ${next}`}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer shadow-xs disabled:opacity-50 select-none glass-pill border border-white/60 bg-white/60 text-stone-700 hover:bg-sky-50/70 hover:text-sky-900 hover:border-sky-300/60"
            >
              {isPending ? (
                <Loader2 size={12} className="animate-spin" />
              ) : st === "new" ? (
                <>
                  <MailOpen size={12} />
                  <span>Mark read</span>
                </>
              ) : st === "read" ? (
                <>
                  <CheckCheck size={12} />
                  <span>Replied</span>
                </>
              ) : st === "replied" ? (
                <>
                  <Archive size={12} />
                  <span>Archive</span>
                </>
              ) : (
                <>
                  <Mail size={12} />
                  <span>Reopen</span>
                </>
              )}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        kicker="Management"
        title="Contact Messages"
        description="Review messages submitted through the contact form — update status and manage submissions."
        action={
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-stone-600">
            <MessageSquare size={13} className="text-stone-400" />
            {contacts.length} {contacts.length === 1 ? "message" : "messages"}
          </span>
        }
      />

      {contactsQuery.isLoading && (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-stone-500">
          Loading contact messages…
        </div>
      )}

      {contactsQuery.isError && (
        <div className="glass-panel rounded-2xl p-6 text-center text-sm text-rose-600 border border-rose-200/60 mb-6">
          {contactsQuery.error?.message || "Could not load contact messages"}
        </div>
      )}

      {!contactsQuery.isLoading && (
        <DataTable
          label="Contact messages"
          rows={contacts}
          columns={columns}
          maxBodyHeight={400}
          empty="No contact messages yet. New submissions will appear here."
          onDelete={onDeletePrompt}
        />
      )}

      {/* Message detail modal */}
      <Modal isOpen={Boolean(viewContact)} onOpenChange={(open) => !open && setViewContact(null)}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="glass-modal relative max-w-lg overflow-hidden p-0">
              {viewContact && (
                <>
                  <div className="h-1.5 w-full bg-linear-to-r from-sky-400 via-amber-300 to-sky-400" />
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-linear-to-br from-sky-50 to-sky-100 border border-sky-300/40 text-sky-800">
                          <MessageSquare size={18} />
                        </span>
                        <div className="min-w-0">
                          <Modal.Heading className="font-serif text-xl text-ink truncate">
                            {contactSubject(viewContact)}
                          </Modal.Heading>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {shownDate(viewContact.createdAt || viewContact.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <Chip
                        size="sm"
                        className={`capitalize glass-pill border backdrop-blur-md px-2.5 py-0.5 text-xs font-medium shrink-0 ${statusTones[String(viewContact.status || "new").toLowerCase()] ?? "bg-stone-200/60 text-stone-700"}`}
                      >
                        {String(viewContact.status || "new").toLowerCase()}
                      </Chip>
                    </div>

                    <div className="mt-5 flex flex-col gap-2.5 text-sm">
                      <div className="flex items-center gap-2.5 text-stone-700">
                        <User size={14} className="text-stone-400 shrink-0" />
                        <span className="font-medium">{contactName(viewContact)}</span>
                      </div>
                      {contactEmail(viewContact) && (
                        <div className="flex items-center gap-2.5 text-stone-700">
                          <Mail size={14} className="text-stone-400 shrink-0" />
                          <a href={`mailto:${contactEmail(viewContact)}`} className="hover:text-sky-700 hover:underline">
                            {contactEmail(viewContact)}
                          </a>
                        </div>
                      )}
                      {contactPhone(viewContact) && (
                        <div className="flex items-center gap-2.5 text-stone-700">
                          <Phone size={14} className="text-stone-400 shrink-0" />
                          <a href={`tel:${contactPhone(viewContact)}`} className="hover:text-sky-700 hover:underline">
                            {contactPhone(viewContact)}
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 rounded-xl border border-white/60 bg-white/60 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
                        Message
                      </p>
                      <p className="text-sm text-stone-700 whitespace-pre-wrap leading-relaxed">
                        {contactMessage(viewContact) || "—"}
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {["new", "read", "replied", "archived"].map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={pendingId === (viewContact._id || viewContact.id)}
                            onClick={() => onSetStatus(viewContact, s)}
                            className={`rounded-full px-3 py-1.5 text-[11px] font-medium capitalize transition-all cursor-pointer disabled:opacity-50 ${
                              String(viewContact.status || "new").toLowerCase() === s
                                ? "bg-stone-900 text-white"
                                : "glass-pill text-stone-600 hover:text-stone-900 hover:bg-white/80"
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                      <Button
                        slot="close"
                        variant="ghost"
                        className="rounded-full text-xs hover:bg-white/60"
                      >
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

      {/* Delete Confirmation */}
      <ConfirmDialog
        title="Delete this contact message?"
        body={`The message from "${contactToDelete ? contactName(contactToDelete) : "this sender"}" will be permanently removed.`}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={onConfirmDelete}
        pending={contactAction.isPending}
      />
    </div>
  );
}
