import React, { useEffect, useMemo, useState } from "react";
import { Cpu, Download, Eye, Trash2 } from "lucide-react";

import {
  deletePythonGenAiEnquiry,
  downloadPythonGenAiResume,
  getPythonGenAiEnquiries,
} from "../api/adminEnquiryApi";
import { formatCreatedAt } from "../lib/formatDate";
import { openResumePreview } from "../lib/openResumePreview";
import { PythonGenAiEnquiry } from "../types";

export const PythonGenAiEnquiryTable: React.FC = () => {
  const [enquiries, setEnquiries] = useState<PythonGenAiEnquiry[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  useEffect(() => {
    const fetchEnquiries = async () => {
      try {
        setLoading(true);
        setLoadError("");
        setEnquiries(await getPythonGenAiEnquiries());
      } catch (error) {
        console.error("Failed to load Python + GenAI applications:", error);
        setLoadError("Unable to load applications. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void fetchEnquiries();
  }, []);

  const filteredEnquiries = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return enquiries;

    return enquiries.filter((enquiry) =>
      [
        enquiry.first_name,
        enquiry.last_name,
        enquiry.work_email,
        enquiry.phone_number,
        enquiry.degree,
        enquiry.grad_year,
        enquiry.python_level,
        enquiry.preferred_batch,
      ].some((value) => value?.toLowerCase().includes(normalizedSearch))
    );
  }, [enquiries, search]);

  const handleDelete = async (enquiry: PythonGenAiEnquiry) => {
    const fullName = `${enquiry.first_name} ${enquiry.last_name}`.trim();
    if (!window.confirm(`Hard delete the Python + GenAI application for ${fullName}? This cannot be undone.`)) {
      return;
    }

    try {
      setDeletingId(enquiry.enquiry_id);
      await deletePythonGenAiEnquiry(enquiry.enquiry_id);
      setEnquiries((previous) =>
        previous.filter((item) => item.enquiry_id !== enquiry.enquiry_id)
      );
    } catch (error) {
      console.error("Failed to delete Python + GenAI application:", error);
      window.alert("Failed to delete application. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleResumeDownload = async (enquiry: PythonGenAiEnquiry) => {
    try {
      setDownloadingId(enquiry.enquiry_id);
      const resume = await downloadPythonGenAiResume(enquiry.enquiry_id);
      const objectUrl = URL.createObjectURL(resume);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = enquiry.resume_path.split(/[\\/]/).pop() || "resume";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("Failed to download Python + GenAI resume:", error);
      window.alert("Failed to download resume. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleResumeView = async (enquiry: PythonGenAiEnquiry) => {
    try {
      setViewingId(enquiry.enquiry_id);
      await openResumePreview(() => downloadPythonGenAiResume(enquiry.enquiry_id));
    } catch (error) {
      console.error("Failed to view Python + GenAI resume:", error);
      window.alert("Failed to open resume. Please try again.");
    } finally {
      setViewingId(null);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-slate-400">Loading Python + GenAI applications...</div>;
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-300">
        {loadError}
      </div>
    );
  }

  if (!enquiries.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-surface-card py-20 text-center">
        <Cpu size={42} className="mx-auto mb-4 text-slate-700" />
        <div className="mb-1 font-medium text-slate-400">No applications found</div>
        <div className="text-sm text-slate-600">Python + GenAI submissions will appear here.</div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-800/80 bg-slate-900/80 p-4 md:flex-row md:items-center md:justify-between">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, email, degree, batch..."
          className="h-10 w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 text-sm text-slate-200 outline-none focus:border-neon-green md:max-w-md"
        />
        <div className="text-sm text-slate-400">
          Showing {filteredEnquiries.length} of {enquiries.length}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/70">
        <div className="overflow-x-auto">
          <table className="min-w-[1400px] w-full divide-y divide-slate-800/80">
            <thead className="bg-slate-950/95">
              <tr>
                {["Submitted", "First Name", "Last Name", "Email", "WhatsApp", "Degree", "Graduation Year", "Python Knowledge", "Preferred Batch", "Resume", "Actions"].map((heading) => (
                  <th key={heading} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredEnquiries.map((enquiry) => (
                <tr key={enquiry.enquiry_id} className="hover:bg-slate-800/40">
                  <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-400">{formatCreatedAt(enquiry.created_at)}</td>
                  <td className="px-4 py-4 text-sm font-medium text-white">{enquiry.first_name}</td>
                  <td className="px-4 py-4 text-sm font-medium text-white">{enquiry.last_name}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.work_email}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.phone_number}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.degree}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.grad_year}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.python_level}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{enquiry.preferred_batch}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleResumeView(enquiry)}
                        disabled={viewingId === enquiry.enquiry_id}
                        className="inline-flex items-center gap-1 text-sm text-neon-green hover:text-white disabled:opacity-50"
                        title="View resume"
                        aria-label={`View resume for ${enquiry.first_name} ${enquiry.last_name}`}
                      >
                        <Eye size={14} />
                        {viewingId === enquiry.enquiry_id ? "Loading" : "View"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResumeDownload(enquiry)}
                        disabled={downloadingId === enquiry.enquiry_id}
                        className="inline-flex items-center gap-1 text-sm text-neon-green hover:text-white disabled:opacity-50"
                      >
                        <Download size={14} />
                        {downloadingId === enquiry.enquiry_id ? "Loading" : "Download"}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => void handleDelete(enquiry)}
                      disabled={deletingId === enquiry.enquiry_id}
                      title="Hard delete"
                      aria-label={`Delete application for ${enquiry.first_name} ${enquiry.last_name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:border-red-400 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
