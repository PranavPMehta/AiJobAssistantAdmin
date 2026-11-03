import React, { useState } from 'react';
import { Menu, X, LayoutDashboard, Users, UserPlus, LogOut, ShieldCheck, Briefcase, Phone, GraduationCap, CalendarCheck, Star, MessageSquareText, Cpu } from 'lucide-react';
import { ViewState } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  currentView: ViewState;
  onChangeView: (view: ViewState) => void;
  onLogout: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, currentView, onChangeView, onLogout }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'requests', label: 'Signup Requests', icon: UserPlus },
    { id: 'users', label: 'All Users', icon: Users },
    { id: 'jobs', label: 'Jobs', icon: Briefcase },
    { id: 'referral-community', label: 'Referral Community', icon: Star },
    { id: 'discovery-call-enquiries', label: 'Discovery Call Forms', icon: Phone },
    { id: 'ai-engineer-accelerator-enquiries', label: 'AI Accelerator Forms', icon: GraduationCap },
    { id: 'python-genai-enquiries', label: 'Python + GenAI Applications', icon: Cpu },
    { id: 'remote-jobs-inquiries', label: 'Global Remote Jobs Inquiries', icon: MessageSquareText },
    { id: 'linkedin-cv-inquiries', label: 'Resume & LinkedIn Inquiries', icon: MessageSquareText },
    { id: 'product-referral-inquiries', label: 'Product Referral Inquiries', icon: MessageSquareText },
    { id: 'interview-prep-inquiries', label: 'Interview Prep Inquiries', icon: MessageSquareText },
    { id: 'career-audit-bookings', label: 'Career Audit Bookings', icon: CalendarCheck },
  ];

  return (
    <div className="h-screen overflow-hidden flex bg-surface-main text-slate-200 font-sans selection:bg-neon-green/30">
      {/* Mobile Header */}
      <div className="fixed top-0 left-0 right-0 h-16 bg-surface-card border-b border-slate-800 flex items-center justify-between px-4 z-40 md:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck className="text-neon-green" />
          <span className="font-bold text-lg text-white tracking-tight">DRC<span className="text-neon-green">Admin</span></span>
        </div>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-slate-400 hover:text-white">
          {isSidebarOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-slate-950/95 border-r border-slate-800 transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:h-screen
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="h-full flex flex-col">
          <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-slate-950">
            <ShieldCheck className="text-neon-green mr-2" />
            <span className="font-bold text-xl text-white tracking-tight">DRC<span className="text-neon-green">Admin</span></span>
          </div>

          <nav className="flex-1 min-h-0 overflow-y-auto px-4 py-6 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onChangeView(item.id as ViewState);
                  setIsSidebarOpen(false);
                }}
              className={`w-full flex items-center gap-3 px-3 py-3 text-left text-sm font-medium rounded-lg border transition-all duration-200 group
                  ${currentView === item.id 
                    ? 'bg-neon-green/10 text-neon-green shadow-[0_0_10px_rgba(74,222,128,0.1)] border border-neon-green/20' 
                    : 'border-transparent text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-800'
                  }
                `}
              >
                <item.icon size={18} className={`shrink-0 ${currentView === item.id ? 'text-neon-green' : 'text-slate-500 group-hover:text-white'}`} />
                <span className="min-w-0 flex-1 text-left leading-5">{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-800">
            <button 
              onClick={onLogout}
              className="w-full flex items-center px-4 py-2 text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <LogOut size={18} className="mr-3" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="min-w-0 flex-1 pt-16 md:pt-0 overflow-y-auto overflow-x-hidden">
        <div className="w-full min-w-0 p-4 md:p-6 xl:p-8">
          {children}
        </div>
      </main>
    </div>
  );
};
