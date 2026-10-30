import {
  getAdminSessionToken,
  ADMIN_SESSION_HEADER_NAMES,
} from "../api/authSession";
import React, { useCallback, useEffect, useRef, useState } from "react";
import axiosClient from "../api/axiosClient";
import {
  Building2,
  Calendar,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button, Input, Select, Toggle } from "./UI";
import { HRConnectionsPage } from "./HRConnectionsPage";
import {
  createReferralContact,
  createReferralOpening,
  deleteReferralContact,
  deleteReferralOpening,
  getReferralOverview,
  sendReferralFollowUp,
  sendReferralEmail,
  updateReferralCompanyVisibility,
  updateReferralRequest,
  updateReferralContactStatus,
  updateReferralOpening,
  updateReferralOpeningStatus,
} from "../api/adminReferralApi";
import type { ReferralOverview } from "../api/adminReferralApi";

type Tab = "openings" | "requests" | "contacts" | "visibility" | "connections";
type Overview = ReferralOverview;
const emptyContact = {
  fullName: "",
  position: "",
  companyName: "",
  mobileNumber: "",
  officialEmail: "",
  personalEmail: "",
  careerPageUrl: "",
  linkedin: "",
  relationshipToDrc: "Alumni network",
  internalNotes: "",
};
const emptyOpening = {
  title: "",
  companyId: "",
  companyName: "",
  careerPageUrl: "",
  location: "",
  experience: "",
  jobType: "Full-time",
  salaryBand: "",
  openingCount: "1",
  applicationDeadline: "",
  keySkills: "",
  description: "",
  referralContactId: "",
  referralContactEmail: "",
  internalNote: "",
};
const date = (value?: string | number | null) => {
  if (!value) return "—";
  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate);
};
const label = (value?: string) =>
  (value || "SUBMITTED")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const Modal = ({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
    <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-surface-card shadow-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-surface-card p-5">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <button onClick={onClose} className="text-slate-400 hover:text-white">
          <X />
        </button>
      </div>
      {children}
    </div>
  </div>
);
const ContactModal = ({ form, setForm, onSubmit, onClose, saving }: any) => (
  <Modal title="Add referral contact" onClose={onClose}>
    <form onSubmit={onSubmit} className="space-y-4 p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          ["Full name *", "fullName"],
          ["Position *", "position"],
          ["Company *", "companyName"],
          ["Mobile number *", "mobileNumber"],
          ["Official email *", "officialEmail"],
          ["Personal email", "personalEmail"],
          ["Company career opening page", "careerPageUrl"],
          ["LinkedIn", "linkedin"],
        ].map(([labelText, key]) => (
          <Input
            key={key}
            label={labelText}
            type={String(key).toLowerCase().includes("email") ? "email" : "text"}
            required={String(labelText).includes("*")}
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        ))}
        <Select
          label="Relationship to DRC"
          value={form.relationshipToDrc}
          onChange={(e) =>
            setForm({ ...form, relationshipToDrc: e.target.value })
          }
          options={[
            { label: "Alumni network", value: "Alumni network" },
            { label: "Professional network", value: "Professional network" },
            { label: "Client / partner", value: "Client / partner" },
          ]}
        />
      </div>
      <textarea
        className="h-24 w-full rounded-lg border border-slate-700 bg-surface-main p-3 text-slate-200 outline-none focus:border-neon-green"
        placeholder="Internal notes"
        value={form.internalNotes}
        onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
      />
      <p className="rounded-lg border border-neon-cyan/20 bg-neon-cyan/5 p-3 text-xs text-slate-400">
        Private contact details are only available in this admin panel and are
        never returned by the seeker referral API.
      </p>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" isLoading={saving}>
          Add to community
        </Button>
      </div>
    </form>
  </Modal>
);
const PREDEFINED_SKILLS = [
  "API Development",
  "AWS",
  "Agile",
  "Angular",
  "Azure",
  "C",
  "C++",
  "CSS",
  "Cybersecurity",
  "Data Analysis",
  "Docker",
  "Excel",
  "Figma",
  "Git",
  "GraphQL",
  "HTML",
  "Java",
  "JavaScript",
  "Jenkins",
  "Kotlin",
  "Kubernetes",
  "MongoDB",
  "MySQL",
  "Next.js",
  "Node.js",
  "PHP",
  "PostgreSQL",
  "Python",
  "React",
  "REST API",
  "Salesforce",
  "SQL",
  "Spring Boot",
  "Tableau",
  "TypeScript",
  "UI/UX Design",
];
const splitSkills = (value: string) =>
  value
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
const uniqueSkills = (skills: string[]) =>
  skills.reduce<string[]>(
    (result, skill) =>
      result.some(
        (existing) =>
          existing.toLocaleLowerCase() === skill.toLocaleLowerCase(),
      )
        ? result
        : [...result, skill],
    [],
  );

const KeySkillsInput = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const [searchInput, setSearchInput] = useState("");
  const [customSkillInput, setCustomSkillInput] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const skills = uniqueSkills(splitSkills(value));
  const updateSkills = (nextSkills: string[]) =>
    onChange(uniqueSkills(nextSkills).join(", "));
  const addSkills = (candidates: string[]) =>
    updateSkills([
      ...skills,
      ...candidates.map((skill) => skill.trim()).filter(Boolean),
    ]);
  const commitInput = (input: string, clearInput: (value: string) => void) => {
    if (input.trim()) addSkills([input]);
    clearInput("");
  };
  const filteredSkills = PREDEFINED_SKILLS.filter(
    (skill) =>
      skill
        .toLocaleLowerCase()
        .includes(searchInput.trim().toLocaleLowerCase()) &&
      !skills.some(
        (selected) =>
          selected.toLocaleLowerCase() === skill.toLocaleLowerCase(),
      ),
  );

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node))
        setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  return (
    <div ref={containerRef}>
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-xs font-medium text-slate-400">
          Key skills
        </label>
        <span className="text-xs text-slate-500">{skills.length} selected</span>
      </div>
      {skills.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span
              key={skill.toLocaleLowerCase()}
              className="inline-flex items-center gap-1 rounded border border-neon-green/30 bg-neon-green/10 px-2 py-1 text-xs text-neon-green"
            >
              {skill}
              <button
                type="button"
                aria-label={`Remove ${skill}`}
                onClick={() =>
                  updateSkills(
                    skills.filter(
                      (selected) =>
                        selected.toLocaleLowerCase() !==
                        skill.toLocaleLowerCase(),
                    ),
                  )
                }
                className="rounded text-neon-green hover:text-white"
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <input
          value={searchInput}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              commitInput(searchInput, setSearchInput);
            }
          }}
          placeholder="Search and select skills..."
          className="w-full rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-sm text-slate-200 outline-none transition-colors placeholder:text-slate-500 focus:border-neon-green focus:ring-1 focus:ring-neon-green"
        />
        {isOpen && (
          <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-slate-700 bg-surface-card p-1 shadow-xl">
            {filteredSkills.length ? (
              filteredSkills.map((skill) => (
                <button
                  type="button"
                  key={skill}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    addSkills([skill]);
                    setSearchInput("");
                  }}
                  className="block w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
                >
                  {skill}
                </button>
              ))
            ) : (
              <p className="px-3 py-2 text-sm text-slate-500">
                No matching predefined skills.
              </p>
            )}
          </div>
        )}
      </div>
      <input
        value={customSkillInput}
        onChange={(event) => setCustomSkillInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            commitInput(customSkillInput, setCustomSkillInput);
          }
        }}
        placeholder="Or type a custom skill and press Enter"
        className="mt-2 w-full rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-sm text-slate-200 outline-none transition-colors placeholder:text-slate-500 focus:border-neon-green focus:ring-1 focus:ring-neon-green"
      />
    </div>
  );
};

const DeadlineInput = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    const input = inputRef.current as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    input?.showPicker?.();
  };
  return (
    <div className="w-full">
      <label className="mb-1 block text-xs font-medium text-slate-400">
        Apply deadline
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onClick={openPicker}
          className="w-full rounded-lg border border-slate-700 bg-surface-main px-3 py-2 pr-10 text-slate-200 outline-none transition-colors focus:border-neon-green focus:ring-1 focus:ring-neon-green"
        />
        <button
          type="button"
          aria-label="Open apply deadline calendar"
          onClick={openPicker}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-neon-green"
        >
          <Calendar size={16} />
        </button>
      </div>
    </div>
  );
};

const OpeningModal = ({
  form,
  setForm,
  companies,
  contacts,
  onSubmit,
  onClose,
  saving,
  editingOpening,
}: any) => {
  const isNewCompany = form.companyId === "NEW";
  const assignLater = !form.referralContactId;
  return (
    <Modal
      title={editingOpening ? "Edit Referral Opening" : "Add Referral Opening"}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label="Job title *"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Select
            label="Company *"
            required
            value={form.companyId}
            onChange={(e) => {
              const company = companies.find(
                (c: any) => c.id === e.target.value,
              );
              const newCompany = e.target.value === "NEW";
              setForm({
                ...form,
                companyId: e.target.value,
                companyName: newCompany ? "" : company?.name || "",
                careerPageUrl: newCompany ? "" : company?.careerPageUrl || "",
                referralContactId: "",
                referralContactEmail: "",
              });
            }}
            options={[
              { label: "Select company", value: "" },
              ...companies.map((c: any) => ({ label: c.name, value: c.id })),
              { label: "New company", value: "NEW" },
            ]}
          />
          {isNewCompany && (
            <>
              <Input
                label="Company name *"
                required
                value={form.companyName}
                onChange={(e) =>
                  setForm({ ...form, companyName: e.target.value })
                }
              />
              <Input
                label="Company career page URL *"
                required
                type="url"
                placeholder="https://..."
                value={form.careerPageUrl}
                onChange={(e) =>
                  setForm({ ...form, careerPageUrl: e.target.value })
                }
              />
            </>
          )}
          <Input
            label="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <Input
            label="Experience"
            value={form.experience}
            onChange={(e) => setForm({ ...form, experience: e.target.value })}
          />
          <Select
            label="Job type"
            value={form.jobType}
            onChange={(e) => setForm({ ...form, jobType: e.target.value })}
            options={["Full-time", "Part-time", "Contract", "Internship"].map(
              (x) => ({ label: x, value: x }),
            )}
          />
          <Input
            label="Salary band"
            value={form.salaryBand}
            onChange={(e) => setForm({ ...form, salaryBand: e.target.value })}
          />
          <Input
            label="Number of openings"
            required
            min="1"
            type="number"
            value={form.openingCount}
            onChange={(e) => setForm({ ...form, openingCount: e.target.value })}
          />
          <DeadlineInput
            value={form.applicationDeadline}
            onChange={(applicationDeadline) =>
              setForm({ ...form, applicationDeadline })
            }
          />
        </div>
        <KeySkillsInput
          value={form.keySkills}
          onChange={(keySkills) => setForm({ ...form, keySkills })}
        />
        <label className="block text-xs font-medium text-slate-400">
          Job description *
          <textarea
            required
            className="mt-1 h-28 w-full rounded-lg border border-slate-700 bg-surface-main p-3 text-slate-200 outline-none focus:border-neon-green"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <Select
          label="Referral contact assigned (internal only)"
          value={form.referralContactId}
          onChange={(e) =>
            setForm({
              ...form,
              referralContactId: e.target.value,
              referralContactEmail: e.target.value
                ? ""
                : form.referralContactEmail,
            })
          }
          options={[
            { label: "Assign later", value: "" },
            ...contacts
              .filter(
                (c: any) =>
                  !isNewCompany &&
                  (!form.companyId || c.companyId === form.companyId),
              )
              .map((c: any) => ({
                label: `${c.fullName} — ${c.position}`,
                value: c.id,
              })),
          ]}
        />
        {assignLater && (
          <Input
            label="Referral email (optional)"
            type="email"
            value={form.referralContactEmail}
            onChange={(e) =>
              setForm({ ...form, referralContactEmail: e.target.value })
            }
          />
        )}
        <textarea
          className="h-20 w-full rounded-lg border border-slate-700 bg-surface-main p-3 text-slate-200 outline-none focus:border-neon-green"
          placeholder="Internal note"
          value={form.internalNote}
          onChange={(e) => setForm({ ...form, internalNote: e.target.value })}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            {editingOpening ? "Update Opening" : "Publish to seeker portal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export const ReferralCommunityPage = () => {
  useEffect(() => {
    const collapseReferralEmails = () => {
      document
        .querySelectorAll("td .text-xs.text-slate-500")
        .forEach((node) => {
          const span = node as HTMLElement;
          const emails = (span.textContent || "")
            .split(",")
            .map((email) => email.trim())
            .filter((email) => email.includes("@"));
          const row = span.closest("tr");
          if (
            emails.length < 2 ||
            !row?.textContent?.includes("Company Referral") ||
            span.dataset.collapsed === "true"
          )
            return;
          const select = document.createElement("select");
          select.className =
            "w-full max-w-[190px] rounded-lg border border-neon-cyan/30 bg-surface-main px-2.5 py-1.5 text-xs font-medium text-neon-cyan outline-none transition hover:border-neon-cyan focus:border-neon-cyan focus:ring-1 focus:ring-neon-cyan/40";
          select.title = "Choose a referral email";
          const placeholder = document.createElement("option");
          placeholder.textContent = `${emails.length} referral emails`;
          placeholder.value = "";
          select.appendChild(placeholder);
          emails.forEach((email) => {
            const option = document.createElement("option");
            option.textContent = email;
            option.value = email;
            select.appendChild(option);
          });
          span.dataset.collapsed = "true";
          span.replaceWith(select);
        });
    };
    const observer = new MutationObserver(collapseReferralEmails);
    observer.observe(document.body, { childList: true, subtree: true });
    collapseReferralEmails();
    return () => observer.disconnect();
  }, []);
  const [tab, setTab] = useState<Tab>("openings");
  const [data, setData] = useState<Overview>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [contactOpen, setContactOpen] = useState(false);
  const [openingOpen, setOpeningOpen] = useState(false);
  const [contact, setContact] = useState(emptyContact);
  const [opening, setOpening] = useState(emptyOpening);
  const [saving, setSaving] = useState(false);
  const [editingOpening, setEditingOpening] = useState<any>(null);
  const [emailRequest, setEmailRequest] = useState<any>(null);
  const [emailMode, setEmailMode] = useState<"send" | "followUp">("send");
  const [emailRecipient, setEmailRecipient] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [openingSearch, setOpeningSearch] = useState("");
  const [openingStatusFilter, setOpeningStatusFilter] = useState("ALL");
  const [openingCompanyFilter, setOpeningCompanyFilter] = useState("ALL");
  const [requestRouteFilter, setRequestRouteFilter] = useState("ALL");
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "opening" | "contact";
    id: string;
    label: string;
  } | null>(null);
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getReferralOverview();
      console.log("REFERRAL RESPONSE:", response);
      setData(response);
    } catch (e: any) {
      setError(e?.message || "Could not load referral community data.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const saveContact = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      await createReferralContact(contact);
      setContactOpen(false);
      setContact(emptyContact);
      await load();
    } catch (e: any) {
      setError(e?.message || "Unable to save contact.");
    } finally {
      setSaving(false);
    }
  };
  const saveOpening = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...opening,
        companyId:
          opening.companyId === "NEW" || !opening.companyId
            ? null
            : opening.companyId,
        referralContactId: opening.referralContactId || null,
        openingCount: Number(opening.openingCount),
        keySkills: opening.keySkills
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      };
      if (editingOpening) {
        await updateReferralOpening(editingOpening.id, payload);
      } else {
        await createReferralOpening(payload);
      }
      setOpeningOpen(false);
      setOpening(emptyOpening);
      setEditingOpening(null);
      await load();
    } catch (e: any) {
      setError(e?.message || "Unable to save referral opening.");
    } finally {
      setSaving(false);
    }
  };
  const changeRequest = async (id: string, status: string) => {
    try {
      await updateReferralRequest(id, { status });
      await load();
    } catch (e: any) {
      setError(e?.message || "Unable to update request.");
    }
  };
  const viewCv = async (fileName: string) => {
    try {
      const response = await axiosClient.get<Blob>(
        `/api/admin/referrals/cv/${encodeURIComponent(fileName)}`,
        { responseType: "blob" },
      );
      const fileUrl = URL.createObjectURL(
        new Blob([response.data], { type: "application/pdf" }),
      );
      window.open(fileUrl, "_blank");
      setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
    } catch (e) {
      console.error("Unable to open CV", e);
      setError("Unable to open CV.");
    }
  };
  const openEmailModal = (request: any, mode: "send" | "followUp") => {
    const emails = String(request.referralContact?.officialEmail || "")
      .split(",")
      .map((x: string) => x.trim())
      .filter(Boolean);
    setEmailRequest(request);
    setEmailMode(mode);
    setEmailRecipient(emails[0] || "");
    setEmailMessage(
      mode === "followUp"
        ? `Hi, I am following up on the referral request for ${request.candidate} for the ${request.role} role.`
        : `Hi, we have a candidate interested in the ${request.role} role at ${request.company}. Please find the candidate details and resume attached for your consideration.`,
    );
  };
  const sendEmail = async () => {
    if (!emailRequest || !emailRecipient || !emailMessage.trim()) return;
    try {
      setSaving(true);
      const result =
        emailMode === "followUp"
          ? await sendReferralFollowUp(emailRequest.id, {
              recipientEmail: emailRecipient,
              message: emailMessage,
            })
          : await sendReferralEmail(emailRequest.id, {
              recipientEmail: emailRecipient,
              message: emailMessage,
            });
      setEmailRequest(null);
      setEmailRecipient("");
      setEmailMessage("");
      setError("");
      await load();
    } catch (e: any) {
      setError(
        e?.response?.data?.message ||
          e?.message ||
          "Unable to send referral email.",
      );
    } finally {
      setSaving(false);
    }
  };
  const followUp = async (request: any) => openEmailModal(request, "followUp");
  const visibility = async (id: string, portalVisible: boolean) => {
    try {
      await updateReferralCompanyVisibility(id, { portalVisible });
      await load();
    } catch (e: any) {
      setError(e?.message || "Unable to update company visibility.");
    }
  };
  const editOpening = (o: any) => {
    setEditingOpening(o);
    setOpening({
      title: o.title || "",
      companyId: o.companyId || "",
      companyName: o.company || "",
      careerPageUrl: "",
      location: o.location || "",
      experience: o.experience || "",
      jobType: o.jobType || "Full-time",
      salaryBand: o.salaryBand || "",
      openingCount: String(o.openingCount || 1),
      applicationDeadline: o.applicationDeadline
        ? String(o.applicationDeadline)
            .split(",")
            .map((x, i) => (i === 0 ? x : x.padStart(2, "0")))
            .join("-")
        : "",
      keySkills: Array.isArray(o.keySkills)
        ? o.keySkills.join(", ")
        : o.keySkills || "",
      description: o.description || "",
      referralContactId: o.referralContact?.id || "",
      referralContactEmail: o.referralContactEmail || "",
      internalNote: o.internalNote || "",
    });
    setOpeningOpen(true);
  };
  const changeContactStatus = async (contactId: string, active: boolean) => {
    const confirmed = window.confirm(
      active
        ? "Reactivate this community member? They will be marked as an active referral contact again."
        : "Pause this community member? They will no longer be treated as an active referral contact until you reactivate them.",
    );
    if (!confirmed) return;
    try {
      await updateReferralContactStatus(contactId, active);
      await load();
    } catch (e: any) {
      setError(e?.message || "Unable to update referral contact status.");
    }
  };
  const changeOpeningStatus = async (id: string, status: string) => {
    try {
      setSaving(true);
      setError("");
      await updateReferralOpeningStatus(id, status);
      await load();
    } catch (e: any) {
      setError(
        e?.response?.data?.message ||
          e?.message ||
          "Unable to update opening status.",
      );
    } finally {
      setSaving(false);
    }
  };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      setError("");
      if (deleteTarget.type === "opening") {
        await deleteReferralOpening(deleteTarget.id);
      } else {
        await deleteReferralContact(deleteTarget.id);
      }
      setDeleteTarget(null);
      await load();
    } catch (e: any) {
      setError(
        e?.response?.data?.message ||
          e?.message ||
          `Unable to delete this ${deleteTarget.type}.`,
      );
    } finally {
      setSaving(false);
    }
  };
  const stats = data.stats || {};
  const tabs: { id: Tab; text: string; count?: number }[] = [
    {
      id: "openings",
      text: "Exclusive openings",
      count: data.openings?.length || 0,
    },
    {
      id: "requests",
      text: "Submissions & follow-up",
      count: data.requests?.length || 0,
    },
    {
      id: "contacts",
      text: "Community members",
      count: data.contacts?.length || 0,
    },
    {
      id: "visibility",
      text: "Portal visibility",
      count: data.companies?.length || 0,
    },
    {
      id: "connections",
      text: "HR Connections",
    },
  ];
  return (
    <div className="animate-fadeIn">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-neon-green">
            Admin
          </p>
          <h1 className="text-2xl font-bold text-white">Referral Community</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage community contacts, exclusive openings, candidate referrals,
            and portal access.
          </p>
        </div>
        {tab !== "connections" && <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => setContactOpen(true)}
            icon={<Plus size={16} />}
          >
            Referral Contact
          </Button>
          <Button
            onClick={() => {
              setOpening(emptyOpening);
              setEditingOpening(null);
              setOpeningOpen(true);
            }}
            icon={<Plus size={16} />}
          >
            Add Referral Opening
          </Button>
        </div>}
      </div>
      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      {tab !== "connections" && <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          ["Community members", stats.communityMembers, "text-white"],
          ["Live openings", stats.liveOpenings, "text-violet-400"],
          ["Submissions", stats.submissions, "text-cyan-400"],
          ["Follow-up due", stats.followUpDue, "text-amber-400"],
          ["Referrals submitted", stats.referralsSubmitted, "text-neon-green"],
          ["Companies covered", stats.companiesCovered, "text-white"],
        ].map(([name, value, color]) => (
          <div
            key={String(name)}
            className="rounded-xl border border-slate-800 bg-surface-card p-4"
          >
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              {name}
            </p>
            <p className={`mt-2 text-2xl font-bold ${color}`}>
              {loading ? "—" : (value ?? 0)}
            </p>
          </div>
        ))}
      </div>}
      <div className="mb-6 flex overflow-x-auto border-b border-slate-800">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap px-4 py-3 text-sm font-medium ${tab === item.id ? "border-b-2 border-neon-green text-neon-green" : "text-slate-400 hover:text-white"}`}
          >
            {item.text}{" "}
            {item.count !== undefined && (
              <span className="ml-1 rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px]">
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <RefreshCw className="mx-auto mb-2 animate-spin" />
          Loading referral data…
        </div>
      ) : (
        tab === "connections" ? <HRConnectionsPage /> : <Content
          tab={tab}
          data={data}
          onStatus={changeRequest}
          onViewCv={viewCv}
          onFollowUp={followUp}
          onSend={(r: any) => openEmailModal(r, "send")}
          onVisibility={visibility}
          onContactStatus={changeContactStatus}
          onEditOpening={editOpening}
          onOpeningStatus={changeOpeningStatus}
          onDeleteOpening={(opening: any) =>
            setDeleteTarget({ type: "opening", id: opening.id, label: opening.title })
          }
          onDeleteContact={(contact: any) =>
            setDeleteTarget({ type: "contact", id: contact.id, label: contact.fullName })
          }
          openingSearch={openingSearch}
          setOpeningSearch={setOpeningSearch}
          openingStatusFilter={openingStatusFilter}
          setOpeningStatusFilter={setOpeningStatusFilter}
          openingCompanyFilter={openingCompanyFilter}
          setOpeningCompanyFilter={setOpeningCompanyFilter}
          requestRouteFilter={requestRouteFilter}
          setRequestRouteFilter={setRequestRouteFilter}
          requestStatusFilter={requestStatusFilter}
          setRequestStatusFilter={setRequestStatusFilter}
        />
      )}{" "}
      {contactOpen && (
        <ContactModal
          form={contact}
          setForm={setContact}
          onSubmit={saveContact}
          onClose={() => setContactOpen(false)}
          saving={saving}
        />
      )}
      {openingOpen && (
        <OpeningModal
          form={opening}
          setForm={setOpening}
          companies={data.companies || []}
          contacts={data.contacts || []}
          onSubmit={saveOpening}
          onClose={() => {
            setOpeningOpen(false);
            setOpening(emptyOpening);
            setEditingOpening(null);
          }}
          saving={saving}
          editingOpening={editingOpening}
        />
      )}
      {emailRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-surface-card p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {emailMode === "send"
                    ? "Send referral email"
                    : "Send follow-up email"}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Email will be sent from the configured DRC account with the
                  candidate details and CV attached when available.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailRequest(null)}
                className="text-slate-400 hover:text-white"
              >
                <X />
              </button>
            </div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Referral email
            </label>
            <select
              value={emailRecipient}
              onChange={(e) => setEmailRecipient(e.target.value)}
              className="mb-4 w-full rounded-lg border border-slate-700 bg-surface-main p-3 text-sm text-white"
            >
              {String(emailRequest.referralContact?.officialEmail || "")
                .split(",")
                .map((x: string) => x.trim())
                .filter(Boolean)
                .map((email: string) => (
                  <option key={email} value={email}>
                    {email}
                  </option>
                ))}
            </select>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Message
            </label>
            <textarea
              value={emailMessage}
              onChange={(e) => setEmailMessage(e.target.value)}
              className="h-40 w-full rounded-lg border border-slate-700 bg-surface-main p-3 text-sm text-slate-200 outline-none focus:border-neon-green"
            />
            <div className="mt-5 flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEmailRequest(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={sendEmail}
                isLoading={saving}
                disabled={!emailRecipient || !emailMessage.trim()}
              >
                {emailMode === "send"
                  ? "Send referral email"
                  : "Send follow-up"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {deleteTarget && (
        <Modal
          title={`Delete ${deleteTarget.type === "opening" ? "referral opening" : "community member"}`}
          onClose={() => !saving && setDeleteTarget(null)}
        >
          <div className="p-5">
            <p className="text-sm leading-6 text-slate-300">
              Permanently delete <span className="font-semibold text-white">{deleteTarget.label}</span>? This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button type="button" variant="ghost" disabled={saving} onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button type="button" isLoading={saving} onClick={confirmDelete} className="bg-red-500 hover:bg-red-400">
                OK
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
const Content = ({
  tab,
  data,
  onStatus,
  onViewCv,
  onFollowUp,
  onSend,
  onVisibility,
  onContactStatus,
  onEditOpening,
  onOpeningStatus,
  onDeleteOpening,
  onDeleteContact,
  openingSearch,
  setOpeningSearch,
  openingStatusFilter,
  setOpeningStatusFilter,
  openingCompanyFilter,
  setOpeningCompanyFilter,
  requestRouteFilter,
  setRequestRouteFilter,
  requestStatusFilter,
  setRequestStatusFilter,
}: any) => {
  const filteredOpenings = (data.openings || []).filter((o: any) => {
    const search = openingSearch.trim().toLowerCase();
    const matchesSearch =
      !search ||
      o.title?.toLowerCase().includes(search) ||
      o.company?.toLowerCase().includes(search) ||
      o.location?.toLowerCase().includes(search);
    const currentStatus = o.status || (o.active ? "ACTIVE" : "PAUSED");
    const matchesStatus =
      openingStatusFilter === "ALL" || currentStatus === openingStatusFilter;
    const matchesCompany =
      openingCompanyFilter === "ALL" || o.companyId === openingCompanyFilter;
    return matchesSearch && matchesStatus && matchesCompany;
  });
  const table = "min-w-full text-left text-sm";
  const th =
    "border-b border-slate-800 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500";
  const td = "border-b border-slate-800 px-4 py-4 align-top text-slate-300";
  const Section = ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <section>
      <h2 className="mb-4 text-base font-semibold text-white">{title}</h2>
      <div className="rounded-xl border border-slate-800 bg-surface-card">
        {children}
      </div>
    </section>
  );
  const Badge = ({ text, green }: { text: string; green: boolean }) => (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${green ? "border-neon-green/30 bg-neon-green/10 text-neon-green" : "border-slate-600 bg-slate-800 text-slate-400"}`}
    >
      {text}
    </span>
  );
  if (tab === "contacts")
    return (
      <Section title="People who can refer">
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                {[
                  "Name",
                  "Company / position",
                  "Official email",
                  "Personal email",
                  "Mobile",
                  "Career page",
                  "Openings",
                  "Requests",
                  "Status",
                  "Delete",
                ].map((x) => (
                  <th key={x} className={th}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.contacts?.map((c: any) => (
                <tr key={c.id}>
                  <td className={td}>
                    <b className="text-white">{c.fullName}</b>
                    <br />
                    <span className="text-xs text-slate-500">
                      {c.relationshipToDrc || "Community"}
                    </span>
                  </td>
                  <td className={td}>
                    <b>{c.company}</b>
                    <br />
                    <span className="text-xs text-slate-500">{c.position}</span>
                  </td>
                  <td className={td}>
                    <a
                      className="text-neon-green"
                      href={`mailto:${c.officialEmail}`}
                    >
                      {c.officialEmail}
                    </a>
                  </td>
                  <td className={td}>{c.personalEmail || "—"}</td>
                  <td className={td}>{c.mobileNumber}</td>
                  <td className={td}>
                    {c.careerPageUrl ? (
                      <a
                        className="text-neon-cyan"
                        href={c.careerPageUrl}
                        target="_blank"
                      >
                        Career page
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={td}>{c.openingCount}</td>
                  <td className={td}>{c.requestCount}</td>
                  <td className={td}>
                    <button
                      type="button"
                      onClick={() => onContactStatus(c.id, !c.active)}
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      title="Click to change status"
                    >
                      <Badge
                        text={c.active ? "Active" : "Paused"}
                        green={c.active}
                      />
                    </button>
                  </td>
                  <td className={td}>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(c)}
                      className="rounded-lg border border-red-500/30 p-2 text-red-300 transition hover:bg-red-500/10 hover:text-red-200"
                      title="Delete community member"
                      aria-label={`Delete ${c.fullName}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    );
  if (tab === "openings") {
    return (
      <Section title="Openings DRC received from the community">
        <div className="flex flex-col gap-3 border-b border-slate-800 p-4 md:flex-row md:items-center md:justify-between">
          <input
            type="text"
            placeholder="Search role, company or location..."
            value={openingSearch}
            onChange={(e) => setOpeningSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-neon-green md:max-w-sm"
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={openingCompanyFilter}
              onChange={(e) => setOpeningCompanyFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-sm text-white outline-none focus:border-neon-green"
            >
              <option value="ALL">All companies</option>
              {(data.companies || []).map((company: any) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
            <select
              value={openingStatusFilter}
              onChange={(e) => setOpeningStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-sm text-white outline-none focus:border-neon-green"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                {[
                  "Role",
                  "Company",
                  "Location / experience",
                  "Shared by (internal)",
                  "Posted",
                  "Deadline",
                  "Submissions",
                  "On portal",
                  "Status",
                  "Actions",
                  "Delete",
                ].map((x) => (
                  <th key={x} className={th}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredOpenings.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No referral openings found.
                  </td>
                </tr>
              ) : (
                filteredOpenings.map((o: any) => (
                  <tr key={o.id}>
                    <td className={td}>
                      <b className="text-white">{o.title}</b>
                      <br />
                      <span className="text-xs text-slate-500">
                        {o.openingCount || 1} opening(s) ·{" "}
                        {o.salaryBand || "Salary not disclosed"}
                      </span>
                    </td>
                    <td className={td}>
                      <Building2
                        size={15}
                        className="mr-1 inline text-neon-cyan"
                      />
                      {o.company}
                    </td>
                    <td className={td}>
                      {o.location || "—"}
                      <br />
                      <span className="text-xs text-slate-500">
                        {o.experience || "—"} · {o.jobType}
                      </span>
                    </td>
                    <td className={td}>
                      {o.referralContact ? (
                        <>
                          <b className="text-neon-green">
                            {o.referralContact.fullName}
                          </b>
                          <br />
                          <span className="text-xs text-slate-500">
                            {o.referralContact.officialEmail}
                          </span>
                        </>
                      ) : (
                        "Unassigned"
                      )}
                    </td>
                    <td className={td}>{date(o.postedAt)}</td>
                    <td className={td}>{date(o.applicationDeadline)}</td>
                    <td className={td}>{o.submissionCount}</td>
                    <td className={td}>
                      <Badge
                        text={o.active ? "Live" : "Hidden"}
                        green={o.active}
                      />
                    </td>
                    <td className={td}>
                      <select
                        value={o.status || (o.active ? "ACTIVE" : "PAUSED")}
                        onChange={(e) => onOpeningStatus(o.id, e.target.value)}
                        className="rounded-lg border border-slate-700 bg-surface-main px-2 py-1 text-sm text-slate-200 outline-none focus:border-neon-green"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="PAUSED">Paused</option>
                        <option value="CLOSED">Closed</option>
                      </select>
                    </td>
                    <td className={td}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onEditOpening(o)}
                      >
                        Edit
                      </Button>
                    </td>
                    <td className={td}>
                      <button
                        type="button"
                        onClick={() => onDeleteOpening(o)}
                        className="rounded-lg border border-red-500/30 p-2 text-red-300 transition hover:bg-red-500/10 hover:text-red-200"
                        title="Delete referral opening"
                        aria-label={`Delete ${o.title}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>
    );
  }
  if (tab === "requests") {
    const filteredRequests = (data.requests || []).filter((r: any) => {
      const routeMatches =
        requestRouteFilter === "ALL" || r.requestType === requestRouteFilter;
      const statusMatches =
        requestStatusFilter === "ALL" || r.status === requestStatusFilter;
      return routeMatches && statusMatches;
    });
    return (
      <Section title="Every referral request sent on a candidate’s behalf">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
          <div className="pt-4">
            <h3 className="text-sm font-semibold text-white">
              Manage candidate referral submissions
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:mt-3">
            <select
              value={requestRouteFilter}
              onChange={(e) => setRequestRouteFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-xs text-white outline-none"
            >
              <option value="ALL">All routes</option>
              <option value="EXCLUSIVE_OPENING">Exclusive opening</option>
              <option value="COMPANY_REFERRAL">Company referral</option>
            </select>
            <select
              value={requestStatusFilter}
              onChange={(e) => setRequestStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-surface-main px-3 py-2 text-xs text-white outline-none"
            >
              <option value="ALL">All statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="SENT_TO_REFERRER">Sent to referrer</option>
              <option value="AWAITING_RESPONSE">Awaiting response</option>
              <option value="REFERRED_INSIDE">Referral submitted</option>
              <option value="INTERVIEW">Interview</option>
              <option value="PLACED">Placed</option>
              <option value="NO_RESPONSE">No response</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                {[
                  "Candidate",
                  "Role / Company",
                  "Route",
                  "Job Details",
                  "Referral Contact",
                  "CV",
                  "Candidate Message",
                  "Sent",
                  "Status",
                  "Follow-up",
                  "Actions",
                ].map((x) => (
                  <th key={x} className={th}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No referral requests match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((r: any) => (
                  <tr key={r.id}>
                    <td className={td}>
                      <b className="text-white">{r.candidate}</b>
                      <br />
                      <span className="text-xs text-slate-500">
                        {r.candidateEmail}
                      </span>
                    </td>
                    <td className={td}>
                      {r.role}
                      <br />
                      <span className="text-xs text-slate-500">
                        {r.company}
                      </span>
                    </td>
                    <td className={td}>
                      <Badge
                        text={
                          r.requestType === "EXCLUSIVE_OPENING"
                            ? "Exclusive Opening"
                            : "Company Referral"
                        }
                        green={r.requestType === "EXCLUSIVE_OPENING"}
                      />
                    </td>
                    <td className={td}>
                      {r.jobUrl ? (
                        <>
                          <a
                            className="text-neon-cyan underline break-all"
                            href={r.jobUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View Job
                          </a>
                          <br />
                        </>
                      ) : null}
                      {r.jobId ? (
                        <span className="text-xs text-slate-400">
                          ID: {r.jobId}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className={td}>
                      {r.referralContact ? (
                        <>
                          <b>{r.referralContact.fullName}</b>
                          <br />
                          <span className="text-xs text-slate-500">
                            {r.referralContact.officialEmail}
                          </span>
                        </>
                      ) : (
                        "Pending assignment"
                      )}
                    </td>
                    <td className={td}>
                      {r.cvUsed ? (
                        <button
                          type="button"
                          onClick={() => onViewCv(r.cvUsed)}
                          className="text-neon-cyan underline hover:text-white"
                        >
                          View CV
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={td}>
                      <div className="max-w-xs whitespace-pre-wrap text-sm">
                        {r.referralMessage || "—"}
                      </div>
                    </td>
                    <td className={td}>{date(r.submittedAt)}</td>
                    <td className={td}>
                      <select
                        value={r.status}
                        onChange={(e) => onStatus(r.id, e.target.value)}
                        className="rounded-lg border border-slate-700 bg-surface-main px-2 py-1 text-xs text-white"
                      >
                        <option value="SUBMITTED">Submitted</option>
                        <option value="SENT_TO_REFERRER">
                          Sent to referrer
                        </option>
                        <option value="AWAITING_RESPONSE">
                          Awaiting response
                        </option>
                        <option value="REFERRED_INSIDE">
                          Referral submitted
                        </option>
                        <option value="INTERVIEW">Interview</option>
                        <option value="PLACED">Placed</option>
                        <option value="NO_RESPONSE">No response</option>
                        <option value="CLOSED">Closed</option>
                      </select>
                    </td>
                    <td className={td}>
                      {r.followUpAt ? (
                        <>
                          <span>Sent {date(r.followUpAt)}</span>
                          <br />
                          <span className="text-xs text-slate-500">
                            Count: {r.followUpCount || 0}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>Not sent</span>
                          <br />
                          <span className="text-xs text-slate-500">
                            Count: {r.followUpCount || 0}
                          </span>
                        </>
                      )}
                    </td>
                    <td className={td}>
                      {r.status === "SUBMITTED" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onSend(r)}
                          disabled={!r.referralContact}
                        >
                          Send referral
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onFollowUp(r)}
                          disabled={!r.referralContact}
                        >
                          Send follow-up
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>
    );
  }
  if (tab === "visibility")
    return (
      <Section title="What the seeker referral page shows">
        <div className="overflow-x-auto">
          <table className={table}>
            <thead>
              <tr>
                {[
                  "Company",
                  "Contacts",
                  "Openings",
                  "Career page",
                  "Show on portal",
                  "Referral state",
                  "Requests",
                ].map((x) => (
                  <th key={x} className={th}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.companies?.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No companies found.
                  </td>
                </tr>
              ) : (
                data.companies?.map((c: any) => (
                  <tr key={c.id}>
                    <td className={td}>
                      <b className="text-white">{c.name}</b>
                    </td>
                    <td className={td}>{c.contactCount || 0}</td>
                    <td className={td}>{c.openingCount || 0}</td>
                    <td className={td}>
                      {c.careerPageUrl ? (
                        <a
                          className="text-neon-cyan underline"
                          href={c.careerPageUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Career page
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={td}>
                      <Toggle
                        checked={Boolean(c.portalVisible)}
                        onChange={(checked) => onVisibility(c.id, checked)}
                        label={c.portalVisible ? "Shown" : "Hidden"}
                      />
                    </td>
                    <td className={td}>
                      <Badge
                        text={c.referralOpen ? "Referral open" : "Closed"}
                        green={Boolean(c.referralOpen)}
                      />
                    </td>
                    <td className={td}>{c.requestCount || 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Section>
    );
};
