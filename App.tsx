import React, { useState, useEffect } from "react";
import { Layout } from "./components/Layout";
import { UserTable } from "./components/UserTable";
import { JobTable } from "./components/JobTable";
import { DiscoveryCallEnquiryTable } from "./components/DiscoveryCallEnquiryTable";
import { AiEngineerAcceleratorEnquiryTable } from "./components/AiEngineerAcceleratorEnquiryTable";
import { FdeEnquiryTable } from "./components/FdeEnquiryTable";
import { CareerAuditBookingTable } from "./components/CareerAuditBookingTable";
import { PythonGenAiEnquiryTable } from "./components/PythonGenAiEnquiryTable";
import { ReferralCommunityPage } from "./components/ReferralCommunityPage";
import { Card, Button, Input } from "./components/UI";
import { UserFormModal } from "./components/UserFormModal";
import { JobFormModal } from "./components/Modals";
import{ApproveUserModal, RejectModal} from "./components/SignupRequests/ApproveUserModal";
import { SignupRequestsPage } from "./components/SignupRequests/SignupRequestsPage";
import { updateUserLoginDisabled, updateUserStatus } from "./api/adminUserApi";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  Users,
  CheckCircle2,
  FileCheck,
  Briefcase,
  Download,
  Plus,
} from "lucide-react";

import { User, UserStatus, ViewState, Job } from "./types";
import { adminLogin as loginAdmin } from "./api/adminApi";
import {
  getDiscoveryCallEnquiries,
  getAiEngineerAcceleratorEnquiries,
  getFdeEnquiries,
  getCareerAuditBookings,
} from "./api/adminEnquiryApi";
import { getAllJobs, getJobStats } from "./api/adminJobApi";
import axiosClient from "./api/axiosClient";
import {
  clearAdminSession,
  extractAdminSessionToken,
  hasAdminSession,
  setAdminSessionToken,
} from "./api/authSession";
import { formatCreatedAt } from "./lib/formatDate";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/* =====================================================
   LOGIN SCREEN
===================================================== */

const LoginScreen = ({ onLogin }: { onLogin: () => void }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const res: any = await loginAdmin({ username, password });

      console.log("LOGIN RESPONSE:", res);

      const token = extractAdminSessionToken(res);

      if (token) {
        setAdminSessionToken(token);
      } else {
        console.error("Login response did not include a session token:", res);
        setError("Login failed: no session token received from backend");
        return;
      }

      onLogin();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid username or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-main p-4">
      <div className="w-full max-w-md bg-surface-card border border-slate-800 rounded-2xl p-8">
        <h1 className="text-3xl font-bold text-white text-center mb-6">
          Admin Panel
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <Button className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Access Dashboard"}
          </Button>
        </form>
      </div>
    </div>
  );
};

/* =====================================================
   DASHBOARD STATS
===================================================== */

const DashboardStats = ({
  users,
  activeJobs,
  offersGiven,
}: {
  users: User[];
  activeJobs: number;
  offersGiven: number;
}) => {
  const stats = [
    {
      label: "Total Seekers",
      value: users.length,
      icon: Users,
    },
    {
      label: "Active Jobs",
      value: activeJobs,
      icon: Briefcase,
    },
    {
      label: "Active Users",
      value: users.filter(
        (u: any) => u.status === "ACTIVE" || u.status === UserStatus.APPROVED,
      ).length,
      icon: CheckCircle2,
    },
    {
      label: "Offers Given",
      value: offersGiven,
      icon: FileCheck,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat, i) => (
        <div
          key={i}
          className="bg-surface-card border border-slate-800 rounded-xl p-6 flex justify-between"
        >
          <div>
            <p className="text-slate-400 text-sm">{stat.label}</p>
            <p className="text-2xl font-bold text-white">{stat.value}</p>
          </div>

          <stat.icon className="text-neon-cyan" size={24} />
        </div>
      ))}
    </div>
  );
};

/* =====================================================
   MAIN APP
===================================================== */

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(hasAdminSession());

  const [view, setView] = useState<ViewState>("dashboard");

  const [users, setUsers] = useState<User[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobStats, setJobStats] = useState({ activeJobs: 0, offersGiven: 0 });
  
  const [loadingStats, setLoadingStats] = useState(true);

  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);

  /* ================= EXPORT JOBS ================= */

  const loadAllJobsForExport = async () => {
    const pageSize = 500;
    const firstPage: any = await getAllJobs({ page: 0, size: pageSize });
    const allJobs = [...unwrap(firstPage)];
    const totalPages = Number(firstPage?.totalPages ?? 1);

    for (let page = 1; page < totalPages; page += 1) {
      const res = await getAllJobs({ page, size: pageSize });
      allJobs.push(...unwrap(res));
    }

    return allJobs;
  };

  const exportJobs = async () => {
    const exportRows = await loadAllJobsForExport();
    const headers = ["ID", "Title", "Company", "Location", "Type", "Salary"];

    const rows = exportRows.map((j: any) => [
      j.job_id || j.id,
      j.job_title || j.title,
      j.company,
      j.location,
      j.job_type || j.jobType,
      j.salary,
    ]);

    const csv =
      "data:text/csv;charset=utf-8," +
      headers.join(",") +
      "\n" +
      rows.map((e) => e.join(",")).join("\n");

    const encodedUri = encodeURI(csv);

    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `jobs_export_${Date.now()}.csv`);

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /* ================= EXCEL EXPORT ================= */

  const exportJobsExcel = async () => {
    const exportRows = await loadAllJobsForExport();
    const data = exportRows.map((j: any) => ({
      ID: j.job_id || j.id,
      Title: j.job_title || j.title,
      Company: j.company,
      Location: j.location,
      Type: j.job_type || j.jobType,
      Salary: j.salary,
      Experience: j.experience,
      Skills: (j.key_skills || []).join(", "),
      ApplicationURL: j.application_url,
      Insights: j.insights,
      Remarks: j.remarks,
      Connections: (j.connections || []).join(", "),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Jobs");

    XLSX.writeFile(workbook, `jobs_export_${Date.now()}.xlsx`);
  };

  /* ================= PDF EXPORT ================= */

  const exportJobsPDF = async () => {
    const exportRows = await loadAllJobsForExport();
    const doc = new jsPDF({ orientation: "landscape" });

    const columns = [
      "ID",
      "Title",
      "Company",
      "Location",
      "Type",
      "Salary",
      "Experience",
      "Skills",
      "ApplicationURL",
      "Insights",
      "Remarks",
      "Connections",
    ];

    const rows = exportRows.map((j: any) => [
      j.job_id || j.id,
      j.job_title || j.title,
      j.company,
      j.location,
      j.job_type || j.jobType,
      j.salary,
      j.experience,
      (j.key_skills || []).join(", "),
      j.application_url,
      j.insights,
      j.remarks,
      (j.connections || []).join(", "),
    ]);

    autoTable(doc, {
      head: [columns],
      body: rows,
      startY: 20,
      styles: { fontSize: 7 },
    });

    doc.text("Jobs Export", 14, 15);

    doc.save(`jobs_export_${Date.now()}.pdf`);
  };

  const exportDiscoveryCallEnquiriesCSV = async () => {
    const enquiries = await getDiscoveryCallEnquiries();

    const headers = [
      "ID",
      "Full Name",
      "Email",
      "WhatsApp",
      "Current Role",
      "Target Role",
      "Submitted",
    ];

    const rows = enquiries.map((e) => [
      e.enquiry_id,
      e.full_name,
      e.email,
      e.whatsapp_number,
      e.current_role,
      e.target_role,
      formatCreatedAt(e.created_at),
    ]);

    const csv =
      "data:text/csv;charset=utf-8," +
      headers.join(",") +
      "\n" +
      rows.map((row) => row.join(",")).join("\n");

    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `discovery_call_enquiries_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportDiscoveryCallEnquiriesExcel = async () => {
    const enquiries = await getDiscoveryCallEnquiries();

    const data = enquiries.map((e) => ({
      ID: e.enquiry_id,
      FullName: e.full_name,
      Email: e.email,
      WhatsApp: e.whatsapp_number,
      CurrentRole: e.current_role,
      TargetRole: e.target_role,
      Submitted: formatCreatedAt(e.created_at),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Discovery Call");
    XLSX.writeFile(workbook, `discovery_call_enquiries_${Date.now()}.xlsx`);
  };

  const exportAiEngineerAcceleratorEnquiriesCSV = async () => {
    const enquiries = await getAiEngineerAcceleratorEnquiries();

    const headers = [
      "ID",
      "First Name",
      "Last Name",
      "Work Email",
      "Phone",
      "Current Role",
      "Experience",
      "Python Level",
      "Program",
      "Submitted",
    ];

    const rows = enquiries.map((e) => [
      e.enquiry_id,
      e.first_name,
      e.last_name,
      e.work_email,
      e.phone_number,
      e.current_role,
      e.experience,
      e.python_level,
      e.program_name,
      formatCreatedAt(e.created_at),
    ]);

    const csv =
      "data:text/csv;charset=utf-8," +
      headers.join(",") +
      "\n" +
      rows.map((row) => row.join(",")).join("\n");

    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute(
      "download",
      `ai_engineer_accelerator_enquiries_${Date.now()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportAiEngineerAcceleratorEnquiriesExcel = async () => {
    const enquiries = await getAiEngineerAcceleratorEnquiries();

    const data = enquiries.map((e) => ({
      ID: e.enquiry_id,
      FirstName: e.first_name,
      LastName: e.last_name,
      WorkEmail: e.work_email,
      Phone: e.phone_number,
      CurrentRole: e.current_role,
      Experience: e.experience,
      PythonLevel: e.python_level,
      Program: e.program_name,
      Submitted: formatCreatedAt(e.created_at),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "AI Accelerator");
    XLSX.writeFile(workbook, `ai_engineer_accelerator_enquiries_${Date.now()}.xlsx`);
  };

  const exportFdeEnquiriesCSV = async () => {
    const enquiries = await getFdeEnquiries();
    const headers = [
      "ID", "First Name", "Last Name", "Work Email", "Phone",
      "Current Role", "Experience", "Python Level", "Submitted", "Updated",
    ];
    const rows = enquiries.map((e) => [
      e.enquiry_id,
      e.first_name,
      e.last_name,
      e.work_email,
      e.phone_number,
      e.current_role,
      e.experience,
      e.python_level,
      formatCreatedAt(e.created_at),
      formatCreatedAt(e.updated_at),
    ]);
    const csv = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map((row) => row.join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `fde_enquiries_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportFdeEnquiriesExcel = async () => {
    const enquiries = await getFdeEnquiries();
    const data = enquiries.map((e) => ({
      ID: e.enquiry_id,
      FirstName: e.first_name,
      LastName: e.last_name,
      WorkEmail: e.work_email,
      Phone: e.phone_number,
      CurrentRole: e.current_role,
      Experience: e.experience,
      PythonLevel: e.python_level,
      Submitted: formatCreatedAt(e.created_at),
      Updated: formatCreatedAt(e.updated_at),
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "FDE Applications");
    XLSX.writeFile(workbook, `fde_enquiries_${Date.now()}.xlsx`);
  };

  const exportCareerAuditBookingsCSV = async () => {
    const bookings = await getCareerAuditBookings();

    const headers = [
      "ID",
      "Full Name",
      "Email",
      "WhatsApp",
      "Slot Date",
      "Slot Time",
      "Timezone",
      "Resume",
      "Booked At",
    ];

    const rows = bookings.map((b) => [
      b.booking_id,
      b.full_name,
      b.email,
      b.whatsapp_number,
      b.slot_date,
      b.slot_time,
      b.time_zone,
      b.resume_path || "",
      formatCreatedAt(b.created_at),
    ]);

    const csv =
      "data:text/csv;charset=utf-8," +
      headers.join(",") +
      "\n" +
      rows.map((row) => row.join(",")).join("\n");

    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `career_audit_bookings_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportCareerAuditBookingsExcel = async () => {
    const bookings = await getCareerAuditBookings();

    const data = bookings.map((b) => ({
      ID: b.booking_id,
      FullName: b.full_name,
      Email: b.email,
      WhatsApp: b.whatsapp_number,
      SlotDate: b.slot_date,
      SlotTime: b.slot_time,
      Timezone: b.time_zone,
      Resume: b.resume_path || "",
      BookedAt: formatCreatedAt(b.created_at),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Career Audit");
    XLSX.writeFile(workbook, `career_audit_bookings_${Date.now()}.xlsx`);
  };

  /* ================= USER STATUS ACTIONS ================= */

  const handleApprove = (user: User) => {
  setSelectedUser(user);
  setIsApproveModalOpen(true);
};

  const handleReject  = (user: User) => {
  setSelectedUser(user);
  setIsRejectModalOpen(true);
};

  /* ================= ADD JOB BUTTON ================= */

  const handleAddJob = () => {
    setJobModalOpen(true);
  };

  /* ================= USER ACTIONS ================= */

  const handleCreateInit = () => {
    setSelectedUser(null);
    setUserModalOpen(true);
  };

  const handleEditInit = (user: User) => {
    setSelectedUser(user);
    setUserModalOpen(true);
  };


 const handleDeactivate = async (user: User) => {

  const confirmDeactivate = window.confirm(
    `Are you sure you want to deactivate ${user.name}?`
  );

  if (!confirmDeactivate) return;

  const id =
    (user as any).id ||
    (user as any).userId ||
    (user as any).user_id;

  await updateUserStatus(id, "Deactivated");

  setUsers(prev =>
    prev.map(u =>
      ((u as any).user_id || (u as any).id) === id
        ? { ...u, status: UserStatus.DEACTIVATED }
        : u
    )
  );

};
const handleReactivate = async (user: User) => {

  const confirmReactivate = window.confirm(
    `Are you sure you want to reactivate ${user.name}?`
  );

  if (!confirmReactivate) return;

  const id =
    (user as any).id ||
    (user as any).userId ||
    (user as any).user_id;

  await updateUserStatus(id, "Approved");

  loadStats();
};

const handleTogglePremium = async (user: User, value: boolean) => {

  const id =
    (user as any).id ||
    (user as any).userId ||
    (user as any).user_id;

  await updateUserStatus(id, "Approved", undefined, value);

  setUsers(prev =>
    prev.map(u =>
      ((u as any).user_id || (u as any).id) === id
        ? { ...u, isPremium: value }
        : u
    )
  );
};

const handleToggleLoginDisabled = async (user: User, value: boolean) => {
  const id = user.id || user.userId || user.user_id;
  if (!id) return;

  try {
    await updateUserLoginDisabled(id, value);
    setUsers((prev) =>
      prev.map((item) =>
        (item.id || item.userId || item.user_id) === id
          ? { ...item, loginDisabled: value, login_disabled: value }
          : item
      )
    );
  } catch (error) {
    console.error("Failed to update user login access:", error);
    alert("Failed to update login access. Please try again.");
  }
};

  /* ================= SAFE RESPONSE NORMALIZER ================= */

  const unwrap = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.users)) return res.users;
    if (Array.isArray(res.jobs)) return res.jobs;
    if (Array.isArray(res.data?.users)) return res.data.users;
    if (Array.isArray(res.data?.jobs)) return res.data.jobs;
    if (Array.isArray(res.enquiries)) return res.enquiries;
    if (Array.isArray(res.data?.enquiries)) return res.data.enquiries;
    return [];
  };

  /* ================= LOAD STATS ================= */

  const loadStats = async () => {
    try {
      setLoadingStats(true);

      const [usersRes, jobsRes, statsRes]: any = await Promise.all([
        axiosClient.get("/admin/users"),
        getAllJobs({ page: 0, size: 5 }),
        getJobStats(),
      ]);

      const usersData = unwrap(usersRes);
      const jobsData = unwrap(jobsRes);

      setUsers(usersData);
      setJobs(jobsData);
      setJobStats({
        activeJobs: Number(statsRes?.activeJobs ?? jobsRes?.totalElements ?? jobsData.length),
        offersGiven: Number(statsRes?.offersGiven ?? 0),
      });
    } catch (err) {
      console.error("Stats load failed", err);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    loadStats();
  }, [isAuthenticated]);

  useEffect(() => {
    const pagePath = isAuthenticated ? `/admin/${view}` : "/admin/login";
    window.gtag?.("config", "G-7VFQ334X5H", {
      page_path: pagePath,
      page_location: `${window.location.origin}${pagePath}`,
      page_title: document.title,
    });
  }, [isAuthenticated, view]);

  useEffect(() => {
    const handleExpiredSession = () => {
      clearAdminSession();
      setIsAuthenticated(false);
    };

    window.addEventListener("admin-session-expired", handleExpiredSession);
    return () => {
      window.removeEventListener("admin-session-expired", handleExpiredSession);
    };
  }, []);

  if (!isAuthenticated) {
    return <LoginScreen onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <>
      <Layout
        currentView={view}
        onChangeView={setView}
        onLogout={() => {
          clearAdminSession();
          setIsAuthenticated(false);
        }}
      >
        {view === "dashboard" && (
          <div className="animate-fadeIn">
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold text-white">
                Dashboard Overview
              </h1>

              <Button onClick={handleCreateInit} icon={<Plus size={16} />}>
                Create User
              </Button>
            </div>
            {!loadingStats && (
              <DashboardStats
                users={users}
                activeJobs={jobStats.activeJobs}
                offersGiven={jobStats.offersGiven}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card title="Recent Users">
                <UserTable users={users.slice(0, 5)} onEdit={handleEditInit} />
              </Card>

              <Card title="Recent Jobs Added">
                <JobTable jobs={jobs} pageSize={5} />
              </Card>
            </div>
          </div>
        )}
        {view === "requests" && (
          <SignupRequestsPage
            users={users.filter(
              (u: any) =>
                u.status === "PENDING" ||
                u.status === "Pending" ||
                u.status === UserStatus.PENDING,
            )}
            onApprove={handleApprove}
            onReject={handleReject}
            onEdit={handleEditInit}
          />
        )}

        {view === "users" && (
          <div className="animate-fadeIn">
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold text-white">All Users</h1>

              <Button onClick={handleCreateInit}>Create User Manually</Button>
            </div>

            <UserTable
  users={users}
  onApprove={handleApprove}
  onReject={handleReject}
  onEdit={handleEditInit}
  onDeactivate={handleDeactivate}
  onReactivate={handleReactivate}
  onTogglePremium={handleTogglePremium}
  onToggleLoginDisabled={handleToggleLoginDisabled}
  isPendingView={false}
/>
          </div>
        )}

        {view === "jobs" && (
          <div className="animate-fadeIn">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  Application Tracker
                </h1>
                <p className="text-sm text-slate-500">
                  Manage and track your job applications
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={exportJobs}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export CSV
                </Button>

                <Button
                  onClick={exportJobsExcel}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export Excel
                </Button>

                <Button
                  onClick={exportJobsPDF}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export PDF
                </Button>

                <Button
                  onClick={handleAddJob}
                  className="bg-white text-black font-bold hover:bg-slate-200"
                  icon={<Plus size={16} />}
                >
                  Add Job
                </Button>
              </div>
            </div>

            <JobTable />
          </div>
        )}
        {view === "referral-community" && <ReferralCommunityPage />}

        {view === "discovery-call-enquiries" && (
          <div className="animate-fadeIn">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white">Discovery Call Forms</h1>
                <p className="text-sm text-slate-500">
                  All discovery call form submissions and lead details
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={exportDiscoveryCallEnquiriesCSV}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export CSV
                </Button>

                <Button
                  onClick={exportDiscoveryCallEnquiriesExcel}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export Excel
                </Button>
              </div>
            </div>

            <DiscoveryCallEnquiryTable />
          </div>
        )}

        {view === "ai-engineer-accelerator-enquiries" && (
          <div className="animate-fadeIn">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  AI Accelerator Forms
                </h1>
                <p className="text-sm text-slate-500">
                  All AI Engineer Accelerator form submissions and lead details
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={exportAiEngineerAcceleratorEnquiriesCSV}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export CSV
                </Button>

                <Button
                  onClick={exportAiEngineerAcceleratorEnquiriesExcel}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export Excel
                </Button>
              </div>
            </div>

            <AiEngineerAcceleratorEnquiryTable />
          </div>
        )}

        {view === "fde-enquiries" && (
          <div className="animate-fadeIn">
            <div className="flex flex-col items-start justify-between gap-4 mb-6 md:flex-row md:items-center">
              <div>
                <h1 className="text-2xl font-bold text-white">FDE Applications</h1>
                <p className="text-sm text-slate-500">
                  All Forward Deployed Engineer application submissions and lead details
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={exportFdeEnquiriesCSV} variant="secondary" icon={<Download size={16} />}>
                  Export CSV
                </Button>
                <Button onClick={exportFdeEnquiriesExcel} variant="secondary" icon={<Download size={16} />}>
                  Export Excel
                </Button>
              </div>
            </div>

            <FdeEnquiryTable />
          </div>
        )}

        {view === "python-genai-enquiries" && (
          <div className="animate-fadeIn">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-white">Python + GenAI Applications</h1>
              <p className="text-sm text-slate-500">
                Applications, candidate details, and submitted resumes
              </p>
            </div>
            <PythonGenAiEnquiryTable />
          </div>
        )}

        {view === "career-audit-bookings" && (
          <div className="animate-fadeIn">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  Career Audit Bookings
                </h1>
                <p className="text-sm text-slate-500">
                  All booked career audit calls and uploaded resumes
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={exportCareerAuditBookingsCSV}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export CSV
                </Button>

                <Button
                  onClick={exportCareerAuditBookingsExcel}
                  variant="secondary"
                  icon={<Download size={16} />}
                >
                  Export Excel
                </Button>
              </div>
            </div>

            <CareerAuditBookingTable />
          </div>
        )}
      </Layout>
      <UserFormModal
        open={userModalOpen}
        user={selectedUser}
        onClose={() => setUserModalOpen(false)}
        onSuccess={loadStats}
      />
      <JobFormModal
        open={jobModalOpen}
        job={null}
        onClose={() => setJobModalOpen(false)}
        onSuccess={loadStats}
      />
      {/* APPROVE USER MODAL */}
      <ApproveUserModal
        isOpen={isApproveModalOpen}
        onClose={() => setIsApproveModalOpen(false)}
        onConfirm={async (password: string, isPremium: boolean) => {
          if (!selectedUser) return;

          await updateUserStatus(
  (selectedUser as any).userId || (selectedUser as any).user_id,
  "Approved",
  password,
  isPremium
);
          setIsApproveModalOpen(false);
          loadStats();
        }}
        user={selectedUser}
      />

      {/* REJECT USER MODAL */}
      <RejectModal
  isOpen={isRejectModalOpen}
  onClose={() => setIsRejectModalOpen(false)}
  onConfirm={async (reason: string) => {
    if (!selectedUser) return;

    const userId =
      (selectedUser as any).id ||
      (selectedUser as any).userId ||
      (selectedUser as any).user_id;

    await updateUserStatus(
      userId,
      "Rejected",
      undefined,
      undefined,
      reason
    );

    setIsRejectModalOpen(false);
    loadStats();
  }}
  user={selectedUser}
/>   
    </>
  );
}
