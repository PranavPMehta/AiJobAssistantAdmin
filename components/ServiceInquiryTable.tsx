import React, { useEffect, useMemo, useState } from "react";
import { Download, Eye, MessageSquareText, Trash2 } from "lucide-react";

import {
  deleteServiceInquiry,
  downloadServiceInquiryResume,
  getServiceInquiries,
} from "../api/adminEnquiryApi";
import { formatCreatedAt } from "../lib/formatDate";
import { openResumePreview } from "../lib/openResumePreview";
import { ServiceInquiry } from "../types";

const serviceNames: Record<string, string> = {
  "remote-jobs": "Global Remote Jobs 1:1 Mentorship",
  "linkedin-cv": "Resume & LinkedIn Makeover",
  "product-referrals": "Product Referral 1:1 Review",
  "interview-kit": "Interview Prep 1:1 Mentorship",
};

interface ServiceInquiryTableProps {
  serviceIds: string[];
}

export const ServiceInquiryTable: React.FC<ServiceInquiryTableProps> = ({ serviceIds }) => {
  const [inquiries, setInquiries] = useState<ServiceInquiry[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  useEffect(() => {
    const fetchInquiries = async () => {
      try {
        setLoading(true);
        setLoadError("");
        setInquiries(await getServiceInquiries());
      } catch (error) {
        console.error("Failed to load service inquiries:", error);
        setLoadError("Unable to load service inquiries. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void fetchInquiries();
  }, []);

  const filteredInquiries = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const scopedInquiries = inquiries.filter((inquiry) =>
      serviceIds.includes(inquiry.service_id)
    );
    if (!normalizedSearch) return scopedInquiries;

    return scopedInquiries.filter((inquiry) =>
      [
        serviceNames[inquiry.service_id],
        inquiry.service_id,
        inquiry.full_name,
        inquiry.email,
        inquiry.whatsapp_number,
        inquiry.target_role,
        inquiry.target_company,
        inquiry.job_url,
        inquiry.experience,
        inquiry.query_category,
        inquiry.query,
      ].some((value) => value?.toLowerCase().includes(normalizedSearch))
    );
  }, [inquiries, search, serviceIds]);

  const handleDelete = async (inquiry: ServiceInquiry) => {
    if (!window.confirm(`Hard delete service inquiry for ${inquiry.full_name}? This cannot be undone.`)) {
      return;
    }

    try {
      setDeletingId(inquiry.inquiry_id);
      await deleteServiceInquiry(inquiry.inquiry_id);
      setInquiries((previous) =>
        previous.filter((item) => item.inquiry_id !== inquiry.inquiry_id)
      );
    } catch (error) {
      console.error("Failed to delete service inquiry:", error);
      window.alert("Failed to delete service inquiry. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleResumeDownload = async (inquiry: ServiceInquiry) => {
    try {
      setDownloadingId(inquiry.inquiry_id);
      const resume = await downloadServiceInquiryResume(inquiry.inquiry_id);
      const objectUrl = URL.createObjectURL(resume);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = inquiry.resume_path?.split(/[\\/]/).pop() || "resume";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      console.error("Failed to download service inquiry resume:", error);
      window.alert("Failed to download resume. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleResumeView = async (inquiry: ServiceInquiry) => {
    try {
      setViewingId(inquiry.inquiry_id);
      await openResumePreview(() => downloadServiceInquiryResume(inquiry.inquiry_id));
    } catch (error) {
      console.error("Failed to view service inquiry resume:", error);
      window.alert("Failed to open resume. Please try again.");
    } finally {
      setViewingId(null);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-slate-400">Loading service inquiries...</div>;
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-300">
        {loadError}
      </div>
    );
  }

  const scopedInquiries = inquiries.filter((inquiry) =>
    serviceIds.includes(inquiry.service_id)
  );

  if (!scopedInquiries.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-surface-card py-20 text-center">
        <MessageSquareText size={42} className="mx-auto mb-4 text-slate-700" />
        <div className="mb-1 font-medium text-slate-400">No inquiries found</div>
        <div className="text-sm text-slate-600">Submissions for this service will appear here.</div>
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
          placeholder="Search service, name, email, query..."
          className="h-10 w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 text-sm text-slate-200 outline-none focus:border-neon-green md:max-w-md"
        />
        <div className="text-sm text-slate-400">
          Showing {filteredInquiries.length} of {scopedInquiries.length}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/70">
        <div className="overflow-x-auto">
          <table className="min-w-[1700px] w-full divide-y divide-slate-800/80">
            <thead className="bg-slate-950/95">
              <tr>
                {["Submitted", "Service", "Name", "Email", "WhatsApp", "Target Role", "Company", "Job URL", "Experience", "Category", "Query", "Resume", "Actions"].map((heading) => (
                  <th key={heading} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredInquiries.map((inquiry) => (
                <tr key={inquiry.inquiry_id} className="align-top hover:bg-slate-800/40">
                  <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-400">{formatCreatedAt(inquiry.created_at)}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{serviceNames[inquiry.service_id] || inquiry.service_id}</td>
                  <td className="px-4 py-4 text-sm font-medium text-white">{inquiry.full_name}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.email}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.whatsapp_number}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.target_role || "—"}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.target_company || "—"}</td>
                  <td className="max-w-56 break-all px-4 py-4 text-sm text-slate-300">{inquiry.job_url || "—"}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.experience || "—"}</td>
                  <td className="px-4 py-4 text-sm text-slate-300">{inquiry.query_category || "—"}</td>
                  <td className="max-w-80 whitespace-pre-wrap px-4 py-4 text-sm text-slate-300">{inquiry.query || "—"}</td>
                  <td className="px-4 py-4">
                    {inquiry.resume_path ? (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleResumeView(inquiry)}
                          disabled={viewingId === inquiry.inquiry_id}
                          className="inline-flex items-center gap-1 text-sm text-neon-green hover:text-white disabled:opacity-50"
                          title="View resume"
                          aria-label={`View resume for ${inquiry.full_name}`}
                        >
                          <Eye size={14} />
                          {viewingId === inquiry.inquiry_id ? "Loading" : "View"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResumeDownload(inquiry)}
                          disabled={downloadingId === inquiry.inquiry_id}
                          className="inline-flex items-center gap-1 text-sm text-neon-green hover:text-white disabled:opacity-50"
                        >
                          <Download size={14} />
                          {downloadingId === inquiry.inquiry_id ? "Loading" : "Download"}
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm text-slate-500">None</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => void handleDelete(inquiry)}
                      disabled={deletingId === inquiry.inquiry_id}
                      title="Hard delete"
                      aria-label={`Delete service inquiry for ${inquiry.full_name}`}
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
