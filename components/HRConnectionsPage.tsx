import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Pencil, RefreshCw, Save, Search, X } from "lucide-react";
import {
  getHRConnections,
  updateHRConnection,
  type JobHRConnection,
} from "../api/adminReferralApi";

const PAGE_SIZE = 50;
type ConnectionDraft = Pick<
  JobHRConnection,
  "hrName" | "position" | "hrEmail" | "hrMobileNo" | "careerPageUrl"
>;
const emptyDraft: ConnectionDraft = {
  hrName: "",
  position: "",
  hrEmail: "",
  hrMobileNo: "",
  careerPageUrl: "",
};

const errorMessage = (error: unknown) => {
  const apiError = error as { response?: { data?: { message?: string } }; message?: string };
  return apiError.response?.data?.message || apiError.message || "Unable to update HR connection.";
};

export const HRConnectionsPage = () => {
  const [connections, setConnections] = useState<JobHRConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState<ConnectionDraft>(emptyDraft);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const loadConnections = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getHRConnections();
      setConnections(response as unknown as JobHRConnection[]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConnections();
  }, []);

  const filteredConnections = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return connections;
    return connections.filter((connection) =>
      [
        connection.hrName,
        connection.position,
        connection.hrEmail,
        connection.hrMobileNo,
        connection.companyName,
        connection.careerPageUrl,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [connections, search]);

  useEffect(() => setPage(1), [search]);

  const totalPages = Math.ceil(filteredConnections.length / PAGE_SIZE);
  const pageConnections = filteredConnections.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const startEditing = (connection: JobHRConnection) => {
    setError("");
    setSuccess("");
    setEditingId(connection.id);
    setDraft({
      hrName: connection.hrName || "",
      position: connection.position || "",
      hrEmail: connection.hrEmail || "",
      hrMobileNo: connection.hrMobileNo || "",
      careerPageUrl: connection.careerPageUrl || "",
    });
  };

  const saveConnection = async (connection: JobHRConnection) => {
    setSavingId(connection.id);
    setError("");
    setSuccess("");
    try {
      await updateHRConnection(connection, draft);
      setEditingId("");
      setSuccess(`Updated connection for ${connection.companyName}.`);
      await loadConnections();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSavingId("");
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-white">HR Connections directory</h2>
          <p className="mt-1 max-w-2xl text-xs text-slate-400">
            Sourced from Job Tracker. Only connections with an email or mobile number are listed.
            Edit a connection here to update its Job Tracker record.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {connections.length.toLocaleString()} contacts available to users.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadConnections()}
          disabled={loading || Boolean(savingId)}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-slate-500 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
      {success && <div role="status" className="rounded-lg border border-neon-green/30 bg-neon-green/5 p-3 text-sm text-neon-green">{success}</div>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search company, name, email…"
            aria-label="Search HR connections"
            className="w-full rounded-lg border border-slate-700 bg-surface-card py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-neon-green"
          />
        </label>
        <p className="text-xs text-slate-500">{filteredConnections.length.toLocaleString()} matching contacts</p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading HR connections…
        </div>
      ) : pageConnections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-400">
          {connections.length ? "No contacts match your search." : "No Job Tracker connections with an email or mobile number yet."}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-surface-card">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-slate-900/70 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>{["Connection name", "Role", "Email", "Mobile", "Company", "Career page", "Actions"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {pageConnections.map((connection) => {
                  const editing = editingId === connection.id;
                  return (
                    <tr key={connection.id} className="border-t border-slate-800 text-slate-300">
                      <td className="px-4 py-3">
                        {editing ? <input aria-label="Connection name" value={draft.hrName} onChange={(event) => setDraft((current) => ({ ...current, hrName: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white" /> : connection.hrName || "—"}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? <input aria-label="Role" value={draft.position} onChange={(event) => setDraft((current) => ({ ...current, position: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white" /> : connection.position || "—"}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? <input aria-label="Email" type="email" value={draft.hrEmail} onChange={(event) => setDraft((current) => ({ ...current, hrEmail: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white" /> : connection.hrEmail ? <a href={`mailto:${connection.hrEmail}`} className="text-neon-green hover:underline">{connection.hrEmail}</a> : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? <input aria-label="Mobile number" value={draft.hrMobileNo} onChange={(event) => setDraft((current) => ({ ...current, hrMobileNo: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white" /> : connection.hrMobileNo || "—"}
                      </td>
                      <td className="px-4 py-3 font-medium">{connection.companyName || "—"}</td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <input aria-label="Career page URL" type="url" value={draft.careerPageUrl} onChange={(event) => setDraft((current) => ({ ...current, careerPageUrl: event.target.value }))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white" placeholder="https://" />
                        ) : connection.careerPageUrl ? (
                          <a href={connection.careerPageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-neon-cyan hover:underline">Career page<ExternalLink className="h-3 w-3" /></a>
                        ) : <span className="text-slate-500">Not available</span>}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => void saveConnection(connection)} disabled={Boolean(savingId)} aria-label="Save connection" className="rounded p-1.5 text-neon-green hover:bg-neon-green/10 disabled:opacity-50">
                              <Save className={`h-4 w-4 ${savingId === connection.id ? "animate-pulse" : ""}`} />
                            </button>
                            <button type="button" onClick={() => { setEditingId(""); setDraft(emptyDraft); }} disabled={Boolean(savingId)} aria-label="Cancel editing" className="rounded p-1.5 text-slate-400 hover:bg-white/10 disabled:opacity-50">
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => startEditing(connection)} disabled={Boolean(editingId) || Boolean(savingId)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-300 hover:bg-white/10 disabled:opacity-50">
                            <Pencil className="h-3.5 w-3.5" />Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing {((page - 1) * PAGE_SIZE + 1).toLocaleString()}–{Math.min(page * PAGE_SIZE, filteredConnections.length).toLocaleString()} of {filteredConnections.length.toLocaleString()}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 disabled:opacity-40">Previous</button>
              <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 disabled:opacity-40">Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
