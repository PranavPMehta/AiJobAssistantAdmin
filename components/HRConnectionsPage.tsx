import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FileSpreadsheet, RefreshCw, Search, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import type { ChangeEvent } from "react";
import {
  getHRConnections,
  replaceHRConnections,
  type HRConnectionImportRow,
} from "../api/adminReferralApi";

type DirectoryContact = {
  id: string;
  hrName: string;
  position?: string;
  hrEmail: string;
  hrMobileNo: string;
  companyName: string;
  companyCareerPageUrl: string;
  importedAt: string;
};

type ImportContact = HRConnectionImportRow;
const PAGE_SIZE = 50;

const readText = (value: unknown) => String(value ?? "").trim();
const normalizeHeader = (value: unknown) =>
  readText(value).toLowerCase().replace(/[^a-z0-9]/g, "");

const headerAliases: Record<keyof ImportContact, string[]> = {
  hrName: ["hrname", "name", "fullname", "contactname"],
  position: ["position", "role", "jobtitle", "designation", "title"],
  hrEmail: ["hremail", "email", "officialemail"],
  hrMobileNo: ["hrmobileno", "hrmobilenumber", "mobileno", "mobilenumber", "mobile", "phone"],
  companyName: ["companyname", "company"],
  companyCareerPageUrl: ["companycareerpageurl", "careerpageurl", "companywebsite"],
};

const parseConnectionsFile = async (file: File): Promise<ImportContact[]> => {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error("The selected file does not contain a worksheet.");

  const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  const headers = (rows[0] || []).map(normalizeHeader);
  const columns = Object.fromEntries(
    Object.entries(headerAliases).map(([field, aliases]) => [
      field,
      headers.findIndex((header) => aliases.includes(header)),
    ]),
  ) as Record<keyof ImportContact, number>;

  const contacts = rows.slice(1).map((row, index) => {
    const readColumn = (field: keyof ImportContact) =>
      columns[field] < 0 ? "" : readText(row[columns[field]]);
    return {
      hrName: readColumn("hrName"),
      position: readColumn("position"),
      hrEmail: readColumn("hrEmail"),
      hrMobileNo: readColumn("hrMobileNo"),
      companyName: readColumn("companyName"),
      companyCareerPageUrl: readColumn("companyCareerPageUrl"),
      rowNumber: index + 2,
    };
  }).filter((row) =>
    row.hrName || row.position || row.hrEmail || row.hrMobileNo || row.companyName || row.companyCareerPageUrl,
  );

  if (!contacts.length) {
    throw new Error("No contact data was found in the selected file.");
  }

  return contacts.map(({ rowNumber: _rowNumber, ...contact }) => contact);
};

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const HRConnectionsPage = () => {
  const [contacts, setContacts] = useState<DirectoryContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadConnections = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getHRConnections();
      setContacts(response as unknown as DirectoryContact[]);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Unable to load imported HR connections.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConnections();
  }, []);

  const filteredContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return contacts;
    return contacts.filter((contact) =>
      [
        contact.hrName,
        contact.hrEmail,
        contact.hrMobileNo,
        contact.companyName,
        contact.companyCareerPageUrl,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [contacts, search]);

  useEffect(() => setPage(1), [search]);

  const totalPages = Math.ceil(filteredContacts.length / PAGE_SIZE);
  const pageContacts = filteredContacts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const uploadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError("");
    setSuccess("");
    setUploading(true);
    try {
      const importedContacts = await parseConnectionsFile(file);
      const confirmed = window.confirm(
        `Replace all ${contacts.length.toLocaleString()} current contacts with ${importedContacts.length.toLocaleString()} contacts from "${file.name}"?`,
      );
      if (!confirmed) return;

      const importPayload = importedContacts.map(({ position, ...contact }) =>
        position ? { ...contact, position } : contact,
      );
      const result = await replaceHRConnections(importPayload);
      const importedCount = (result as unknown as { importedCount: number }).importedCount;
      setSuccess(`Imported ${importedCount.toLocaleString()} HR connections. The previous list was replaced.`);
      await loadConnections();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Unable to import the selected file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-1 h-5 w-5 shrink-0 text-neon-green" />
          <div>
            <h2 className="font-semibold text-white">HR Connections directory</h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Upload a CSV or Excel file with any available HR contact, company, or role details. No individual field is required.
              Each upload replaces the current directory.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {contacts.length.toLocaleString()} contacts currently available to users.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => void loadConnections()} disabled={loading || uploading} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-slate-500 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="inline-flex items-center gap-2 rounded-lg bg-neon-green px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">
            <Upload className="h-4 w-4" />{uploading ? "Importing…" : "Upload file"}
          </button>
          <input ref={fileInput} type="file" accept=".csv,.xls,.xlsx" className="hidden" onChange={uploadFile} />
        </div>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
      {success && <div role="status" className="rounded-lg border border-neon-green/30 bg-neon-green/5 p-3 text-sm text-neon-green">{success}</div>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search company, HR name, email…" aria-label="Search HR connections" className="w-full rounded-lg border border-slate-700 bg-surface-card py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-neon-green" />
        </label>
        <p className="text-xs text-slate-500">{filteredContacts.length.toLocaleString()} matching contacts</p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading HR connections…</div>
      ) : pageContacts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-400">
          {contacts.length ? "No contacts match your search." : "No HR connections imported yet. Upload the current CSV or Excel file to get started."}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-surface-card">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-900/70 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>{["HR Name", "Role / Position", "HR Email", "HR Mobile No.", "Company Name", "Company Career Page", "Imported"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {pageContacts.map((contact) => (
                  <tr key={contact.id} className="border-t border-slate-800 text-slate-300">
                    <td className="px-4 py-3 font-medium text-white">{contact.hrName || "—"}</td>
                    <td className="px-4 py-3">{contact.position || "—"}</td>
                    <td className="px-4 py-3">{contact.hrEmail ? <a href={`mailto:${contact.hrEmail}`} className="text-neon-green hover:underline">{contact.hrEmail}</a> : "—"}</td>
                    <td className="px-4 py-3">{contact.hrMobileNo || "—"}</td>
                    <td className="px-4 py-3 font-medium">{contact.companyName || "—"}</td>
                    <td className="px-4 py-3">{contact.companyCareerPageUrl ? <a href={contact.companyCareerPageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-neon-cyan hover:underline">Career page<ExternalLink className="h-3 w-3" /></a> : "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(contact.importedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing {((page - 1) * PAGE_SIZE + 1).toLocaleString()}–{Math.min(page * PAGE_SIZE, filteredContacts.length).toLocaleString()} of {filteredContacts.length.toLocaleString()}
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
