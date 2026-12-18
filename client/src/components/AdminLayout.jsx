import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Upload,
  Building2,
  Users,
  UserCog,
  Clock,
  ShoppingCart,
  Truck,
  MapPin,
  PackagePlus,
  ShoppingBag,
  ClipboardList,
  BarChart3,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/admin", label: "Dashboard Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Product Management", icon: Package },
  { to: "/admin/bulk-import", label: "Bulk Import (CSV/Excel)", icon: Upload },
  { to: "/admin/suppliers", label: "Supplier Management", icon: Building2 },
  { to: "/admin/customers", label: "Customer Management", icon: Users },
  { to: "/admin/staff", label: "Staff / User Management", icon: UserCog },
  { to: "/admin/attendance", label: "Attendance & Payroll", icon: Clock },
  { to: "/admin/orders", label: "Order Management", icon: ShoppingCart },
  { to: "/admin/dispatch", label: "Manage Dispatch", icon: Truck },
  { to: "/admin/tracking", label: "Order Tracking", icon: MapPin },
  { to: "/admin/stock-in", label: "Stock In", icon: PackagePlus },
  { to: "/admin/purchases", label: "Purchase Management", icon: ShoppingBag },
  { to: "/admin/stock", label: "Stock Ledger", icon: ClipboardList },
  { to: "/admin/reports", label: "Reports & Analytics", icon: BarChart3 },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="dashboard-app d-flex min-vh-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-20 d-lg-none no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        id="adminSidebar"
        className={`dashboard-sidebar d-flex flex-column text-white no-print ${sidebarOpen ? "sidebar-open" : ""}`}
      >
        <div className="d-flex align-items-center justify-content-between px-3 py-4 border-bottom border-white/10">
          <div className="d-flex align-items-center gap-3">
            <div className="brand-mark">SF</div>
            <div>
              <h5 className="mb-0 fw-bold text-white" style={{ fontSize: "1rem" }}>StockFlow Admin</h5>
              <small className="text-slate-400">Admin Panel</small>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="btn btn-sm text-white d-lg-none"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="dashboard-nav nav nav-pills d-flex flex-column gap-1 p-3 overflow-auto">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `nav-link d-flex align-items-center gap-2.5 text-start ${isActive ? "active" : ""}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{l.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-top border-white/10">
          <button
            onClick={logout}
            className="btn btn-danger w-100 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dashboard-content flex-grow-1 min-width-0">
        <header className="dashboard-header d-flex align-items-center justify-content-between px-4 no-print">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="btn btn-light btn-sm d-lg-none"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
          <div className="ms-auto d-flex align-items-center gap-3">
            <div className="text-end d-none sm:block">
              <div className="small fw-bold text-slate-800">{user.name}</div>
              <div className="text-muted" style={{ fontSize: "11px" }}>{user.email}</div>
            </div>
            <span className="avatar">{user.name?.[0]?.toUpperCase()}</span>
          </div>
        </header>
        <main className="p-4 p-lg-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
