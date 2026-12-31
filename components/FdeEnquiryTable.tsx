import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Code2, Trash2 } from "lucide-react";

import { deleteFdeEnquiry, getFdeEnquiries } from "../api/adminEnquiryApi";
import { formatCreatedAt, matchesDateFilter } from "../lib/formatDate";
import { FdeEnquiry } from "../types";

interface FdeEnquiryTableProps {
  enquiries?: FdeEnquiry[];
  pageSize?: number;
}

const valueOrDash = (value?: string | null) => value || "—";

export const FdeEnquiryTable: React.FC<FdeEnquiryTableProps> = ({
  enquiries: enquiriesProp,
  pageSize = 20,
}) => {
  const [enquiries, setEnquiries] = useState<FdeEnquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchFilter, setSearchFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (enquiriesProp) {
      setEnquiries(enquiriesProp);
      setLoading(false);
      return;
    }

    const fetchEnquiries = async () => {
      try {
        setLoading(true);
        setEnquiries(await getFdeEnquiries());
      } catch (error) {
        console.error("Failed to load FDE enquiries:", error);
        setEnquiries([]);
      } finally {
        setLoading(false);
      }
    };

    void fetchEnquiries();
  }, [enquiriesProp]);

  const filteredEnquiries = enquiries.filter((enquiry) => {
    const search = searchFilter.trim().toLowerCase();
    const searchMatch = search
      ? [
          enquiry.enquiry_id,
          `${enquiry.first_name} ${enquiry.last_name}`,
          enquiry.work_email,
          enquiry.phone_number,
          enquiry.current_role,
          enquiry.experience,
          enquiry.python_level,
        ].some((value) => value?.toLowerCase().includes(search))
      : true;

    return searchMatch && matchesDateFilter(enquiry.created_at, dateFilter);
  });

  const totalPages = Math.max(1, Math.ceil(filteredEnquiries.length / pageSize));
  const indexOfFirst = (currentPage - 1) * pageSize;
  const currentEnquiries = filteredEnquiries.slice(indexOfFirst, indexOfFirst + pageSize);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleDelete = async (enquiry: FdeEnquiry) => {
    const fullName = `${enquiry.first_name} ${enquiry.last_name}`.trim();
    if (!window.confirm(`Hard delete FDE application for ${fullName}? This cannot be undone.`)) {
      return;
    }

    try {
      setDeletingId(enquiry.enquiry_id);
      await deleteFdeEnquiry(enquiry.enquiry_id);
      setEnquiries((previous) =>
        previous.filter((item) => item.enquiry_id !== enquiry.enquiry_id)
      );
    } catch (error) {
      console.error("Failed to delete FDE enquiry:", error);
      alert("Failed to delete FDE application. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-slate-400">Loading FDE applications...</div>;
  }

  if (!enquiries.length) {
    return (
      <div className="rounded-xl border border-slate-800 border-dashed bg-surface-card py-20 text-center">
        <Code2 size={48} className="mx-auto mb-4 text-slate-700" />
        <div className="mb-1 font-medium text-slate-400">No FDE applications found</div>
        <div className="text-sm text-slate-600">FDE form submissions will appear here.</div>
      </div>
    );
  }

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).slice(0, 7);

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-800/80 bg-slate-900/80 p-4 shadow-lg shadow-black/10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder="Search by name, email, role..."
            value={searchFilter}
            onChange={(event) => {
              setSearchFilter(event.target.value);
              setCurrentPage(1);
            }}
            className="h-10 w-full min-w-[240px] rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 text-sm text-slate-200 outline-none focus:border-neon-green focus:ring-2 focus:ring-neon-green/10 sm:w-80"
          />
          <input
            type="date"
            value={dateFilter}
            onChange={(event) => {
              setDateFilter(event.target.value);
              setCurrentPage(1);
            }}
            className="h-10 rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 text-sm text-slate-200 outline-none focus:border-neon-green focus:ring-2 focus:ring-neon-green/10"
          />
          <button
            onClick={() => {
              setSearchFilter("");
              setDateFilter("");
              setCurrentPage(1);
            }}
            className="h-10 rounded-lg border border-slate-700 bg-slate-800/80 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Clear
          </button>
        </div>
        <div className="text-sm text-slate-400">
          Showing {filteredEnquiries.length ? indexOfFirst + 1 : 0}-{Math.min(indexOfFirst + pageSize, filteredEnquiries.length)} of {filteredEnquiries.length}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/70 shadow-xl shadow-black/10">
        <div className="overflow-x-auto">
          <table className="min-w-[1500px] w-full divide-y divide-slate-800/80">
            <thead className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur">
              <tr>
                {[
                  "SR",
                  "Name",
                  "Work Email",
                  "Phone",
                  "Current Role",
                  "Experience",
                  "Python Level",
                  "Enquiry ID",
                  "Submitted",
                  "Updated",
                  "Actions",
                ].map((heading) => (
                  <th key={heading} className="px-5 py-4 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {currentEnquiries.map((enquiry, index) => (
                <tr key={enquiry.enquiry_id} className="transition-colors hover:bg-slate-800/40">
                  <td className="px-5 py-4 text-xs font-medium text-slate-500">{String(indexOfFirst + index + 1).padStart(2, "0")}</td>
                  <td className="px-5 py-4 text-sm font-semibold text-white">{valueOrDash(`${enquiry.first_name} ${enquiry.last_name}`.trim())}</td>
                  <td className="px-5 py-4 text-sm text-slate-300">{valueOrDash(enquiry.work_email)}</td>
                  <td className="px-5 py-4 text-sm text-slate-300">{valueOrDash(enquiry.phone_number)}</td>
                  <td className="px-5 py-4 text-sm text-slate-300">{valueOrDash(enquiry.current_role)}</td>
                  <td className="px-5 py-4 text-sm text-slate-300">{valueOrDash(enquiry.experience)}</td>
                  <td className="px-5 py-4 text-sm text-slate-300">{valueOrDash(enquiry.python_level)}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">{enquiry.enquiry_id}</td>
                  <td className="px-5 py-4 text-sm text-slate-400">{formatCreatedAt(enquiry.created_at)}</td>
                  <td className="px-5 py-4 text-sm text-slate-400">{formatCreatedAt(enquiry.updated_at)}</td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDelete(enquiry)}
                      disabled={deletingId === enquiry.enquiry_id}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:border-red-400 hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Hard delete"
                      aria-label={`Delete FDE application for ${enquiry.first_name} ${enquiry.last_name}`}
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

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 disabled:opacity-40"><ChevronLeft size={16} /></button>
          {pageNumbers.map((page) => (
            <button key={page} onClick={() => setCurrentPage(page)} className={`h-9 min-w-9 rounded-lg border px-3 text-sm ${currentPage === page ? "border-neon-cyan bg-neon-cyan text-black" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"}`}>{page}</button>
          ))}
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 disabled:opacity-40"><ChevronRight size={16} /></button>
        </div>
      )}
    </>
  );
};
