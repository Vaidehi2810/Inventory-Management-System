import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  PlayCircle,
  Truck,
  PackageCheck,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  MapPin,
  LogOut,
  Menu,
  X,
  Eye,
  Phone,
  Car,
  UserCheck,
  CheckCircle2,
  Lock,
  FileText,
  Clock,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";
import DispatchModal from "../components/DispatchModal";
import OrderTrackingTimeline, { STATUS_BADGES } from "../components/OrderTrackingTimeline";
import CustomerTrackingMap from "../components/CustomerTrackingMap";
import OrderInvoiceModal from "../components/OrderInvoiceModal";
import Pagination from "../components/Pagination";

const staffModules = [
  { key: "Dashboard Overview", label: "Dashboard Overview", icon: LayoutDashboard },
  { key: "Assigned Orders", label: "Assigned Orders", icon: ClipboardList },
  { key: "Process Orders", label: "Process Orders", icon: PlayCircle },
  { key: "Manage Dispatch", label: "Manage Dispatch", icon: Truck },
  { key: "Delivery Status", label: "Delivery Status", icon: PackageCheck },
  { key: "Order Tracking", label: "Order Tracking", icon: MapPin },
  { key: "Stock In", label: "Stock In", icon: ArrowDownLeft },
  { key: "Stock Out", label: "Stock Out", icon: ArrowUpRight },
  { key: "Low Stock", label: "Low Stock", icon: AlertTriangle },
  { key: "Attendance", label: "Attendance", icon: Clock },
];

const PAGE_SIZE = 8;

export default function StaffDashboard() {
  const { user, logout } = useAuth();
  const [active, setActive] = useState("Dashboard Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [movements, setMovements] = useState([]);
  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [statusModalOrder, setStatusModalOrder] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [selectedTrackId, setSelectedTrackId] = useState("");
  const [lowPage, setLowPage] = useState(1);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [attendance, setAttendance] = useState(null);
  const [employeePayroll, setEmployeePayroll] = useState([]);
  const [attendanceSection, setAttendanceSection] = useState("My Profile");
  const [clockNow, setClockNow] = useState(() => new Date());
  const [leaveRequest, setLeaveRequest] = useState({ date: "", leaveType: "Unpaid", note: "" });

  useEffect(() => {
    const timer = setInterval(() => setClockNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadAttendance = async () => {
    try {
      const [attendanceRes, payrollRes] = await Promise.all([
        api.get("/attendance/mine"),
        api.get("/attendance/payroll/mine"),
      ]);
      setAttendance(attendanceRes.data);
      setEmployeePayroll(payrollRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load attendance");
    }
  };

  useEffect(() => {
    if (active === "Attendance") loadAttendance();
  }, [active]);

  const punch = async (type) => {
    const scannedId = window.prompt("Scan or enter your staff ID (email or account ID):");
    if (!scannedId) return;
    const acceptedIds = [user.email, user.staffId, user._id].filter(Boolean).map((value) => String(value).toLowerCase());
    if (!acceptedIds.includes(scannedId.trim().toLowerCase())) {
      setError("The scanned ID/account does not match your signed-in staff account.");
      return;
    }
    setError("");
    try {
      await api.post(`/attendance/${type}`, { staffIdentifier: scannedId.trim() });
      setNotice(type === "punch-in" ? "Punch-in recorded." : "Punch-out recorded.");
      await loadAttendance();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to record attendance");
    }
  };

  const submitLeave = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await api.post("/attendance/leave-request", leaveRequest);
      setNotice("Leave request submitted for admin approval.");
      setLeaveRequest({ date: "", leaveType: "Unpaid", note: "" });
      await loadAttendance();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to submit leave request");
    }
  };

  const submitCorrection = async (record) => {
    const punchIn = window.prompt("Correct punch-in (YYYY-MM-DDTHH:mm)", record.punchIn ? new Date(record.punchIn).toISOString().slice(0, 16) : "");
    if (punchIn === null) return;
    const punchOut = window.prompt("Correct punch-out (YYYY-MM-DDTHH:mm)", record.punchOut ? new Date(record.punchOut).toISOString().slice(0, 16) : "");
    if (punchOut === null) return;
    const reason = window.prompt("Reason for correction", "") || "";
    setError("");
    setNotice("");
    try {
      await api.post("/attendance/correction-request", { date: record.date, punchIn, punchOut, reason });
      setNotice("Attendance correction submitted for admin approval.");
      await loadAttendance();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to submit correction request");
    }
  };

  const downloadPayslip = (payroll) => {
    const profile = attendance?.profile || user;
    const content = [
      "Employee Payslip",
      `Month: ${payroll.month}`,
      `Employee: ${profile?.name || "-"}`,
      `Employee ID: ${profile?.staffId || "-"}`,
      `Basic salary: ₹${Number(payroll.basicSalary || 0).toFixed(2)}`,
      `Deductions: ₹${Number(payroll.deductions || 0).toFixed(2)}`,
      `Overtime pay: ₹${Number(payroll.overtimePay || 0).toFixed(2)}`,
      `Net payable: ₹${Number(payroll.netPay || 0).toFixed(2)}`,
    ].join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `payslip-${payroll.month}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const liveWorkedHours = (() => {
    const record = attendance?.todayRecord;
    if (!record?.punchIn) return 0;
    if (record.punchOut) return Number(record.workedHours || 0);
    return Math.max(0, (clockNow.getTime() - new Date(record.punchIn).getTime()) / 3600000);
  })();

  const formatWorkedTime = (decimalHours) => {
    const totalMinutes = Math.max(0, Math.round(Number(decimalHours || 0) * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours} hr ${minutes} min`;
    if (hours) return `${hours} hr`;
    return `${minutes} min`;
  };

  const loadAll = async () => {
    try {
      const [prodRes, ordRes, movRes] = await Promise.all([
        api.get("/products"),
        api.get("/orders"),
        api.get("/stock/movements"),
      ]);
      setProducts(prodRes.data || []);
      setOrders(ordRes.data || []);
      setMovements(movRes.data || []);
      if (ordRes.data?.length && !selectedTrackId) {
        setSelectedTrackId(ordRes.data[0]._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load workspace data");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateOrderStatus = async (order, status) => {
    setError("");
    setNotice("");
    if (order.status === "Delivered") {
      return setError("Delivered orders are locked and cannot be edited.");
    }
    if (status === "Dispatched" && (!order.deliveryBoy?.name || !order.deliveryBoy?.vehicleNo)) {
      setDispatchOrder(order);
      return;
    }
    try {
      await api.patch(`/orders/${order._id}/status`, { status });
      setNotice(`${order.orderNo} updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update order");
    }
  };

  const confirmDispatch = async (order, payload) => {
    await api.patch(`/orders/${order._id}/dispatch`, payload);
    setNotice(`${order.orderNo} dispatched with ${payload.deliveryBoy.name} (${payload.deliveryBoy.vehicleNo}). Customer notified.`);
    await loadAll();
  };

  const lowStock = products.filter((p) => p.quantity <= p.minStock);
  const placedOrders = orders.filter((o) => o.status === "Placed");
  const processingOrders = orders.filter((o) => o.status === "Processing");
  const dispatchedOrders = orders.filter((o) => o.status === "Dispatched");
  const deliveredOrders = orders.filter((o) => o.status === "Delivered");
  const pagedLow = lowStock.slice((lowPage - 1) * PAGE_SIZE, lowPage * PAGE_SIZE);

  return (
    <div className="dashboard-app d-flex min-vh-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-20 d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`dashboard-sidebar d-flex flex-column text-white ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="d-flex align-items-center justify-content-between px-3 py-4 border-bottom border-white/10">
          <div className="d-flex align-items-center gap-3">
            <div className="brand-mark">SF</div>
            <div>
              <p className="fw-bold mb-0 text-white">Staff Workspace</p>
              <small className="text-slate-400">Operations</small>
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
          {staffModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.key}
                onClick={() => {
                  setActive(mod.key);
                  setSidebarOpen(false);
                  setNotice("");
                  setError("");
                }}
                className={`nav-link d-flex align-items-center gap-2.5 text-start ${
                  active === mod.key ? "active" : ""
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{mod.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-top border-white/10 mt-auto">
          <button
            onClick={logout}
            className="btn btn-danger w-100 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      <div className="dashboard-content flex-grow-1 min-width-0">
        <header className="dashboard-header d-flex align-items-center justify-content-between px-4">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="btn btn-light btn-sm d-lg-none"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="h6 mb-0 fw-bold text-slate-800">{active}</h1>
          </div>
          <div className="d-flex align-items-center gap-3">
            <div className="text-end d-none sm:block">
              <div className="small fw-bold text-slate-800">{user.name}</div>
              <div className="text-muted" style={{ fontSize: "11px" }}>Employee</div>
            </div>
            <span className="avatar">{user.name?.[0]?.toUpperCase()}</span>
          </div>
        </header>

        <main className="p-4 p-lg-5 space-y-5">
          {error && <div className="alert alert-danger mb-0">{error}</div>}
          {notice && <div className="alert alert-success mb-0">{notice}</div>}

          {active === "Dashboard Overview" && (
            <div className="space-y-5">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <h2 className="h3 fw-bold text-slate-900 mb-1">Employee Operations Overview</h2>
                  <p className="text-secondary mb-0">Quick snapshot of order processing, dispatch, and inventory alerts.</p>
                </div>
                <div className="d-flex gap-2">
                  <button
                    onClick={() => setActive("Process Orders")}
                    className="btn btn-sm btn-primary px-3 py-2 fw-semibold"
                  >
                    Start Process Order
                  </button>
                  <button
                    onClick={() => setActive("Order Tracking")}
                    className="btn btn-sm btn-outline-dark px-3 py-2 fw-semibold"
                  >
                    Live Order Tracking
                  </button>
                </div>
              </div>

              <div className="row g-4">
                <div className="col-sm-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => setActive("Process Orders")}
                    className="w-100 text-start border-0 p-0 bg-transparent"
                  >
                    <div className="admin-stat-card admin-card-indigo shadow-sm h-100">
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <p className="text-uppercase small fw-bold opacity-75 mb-2">Orders to Process</p>
                          <h3 className="fw-bold mb-0">{placedOrders.length}</h3>
                        </div>
                        <div className="admin-stat-icon"><PlayCircle className="w-5 h-5" /></div>
                      </div>
                      <div className="small mt-4 fw-semibold">Process Orders →</div>
                    </div>
                  </button>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => setActive("Manage Dispatch")}
                    className="w-100 text-start border-0 p-0 bg-transparent"
                  >
                    <div className="admin-stat-card admin-card-blue shadow-sm h-100">
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <p className="text-uppercase small fw-bold opacity-75 mb-2">Ready / Dispatched</p>
                          <h3 className="fw-bold mb-0">{processingOrders.length + dispatchedOrders.length}</h3>
                        </div>
                        <div className="admin-stat-icon"><Truck className="w-5 h-5" /></div>
                      </div>
                      <div className="small mt-4 fw-semibold">Manage Dispatch →</div>
                    </div>
                  </button>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => setActive("Delivery Status")}
                    className="w-100 text-start border-0 p-0 bg-transparent"
                  >
                    <div className="admin-stat-card admin-card-green shadow-sm h-100">
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <p className="text-uppercase small fw-bold opacity-75 mb-2">Delivered Orders</p>
                          <h3 className="fw-bold mb-0">{deliveredOrders.length}</h3>
                        </div>
                        <div className="admin-stat-icon"><CheckCircle2 className="w-5 h-5" /></div>
                      </div>
                      <div className="small mt-4 fw-semibold">Delivery Status →</div>
                    </div>
                  </button>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <button
                    type="button"
                    onClick={() => setActive("Low Stock")}
                    className="w-100 text-start border-0 p-0 bg-transparent"
                  >
                    <div className="admin-stat-card admin-card-red shadow-sm h-100">
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <p className="text-uppercase small fw-bold opacity-75 mb-2">Low Stock Alerts</p>
                          <h3 className="fw-bold mb-0">{lowStock.length}</h3>
                        </div>
                        <div className="admin-stat-icon"><AlertTriangle className="w-5 h-5" /></div>
                      </div>
                      <div className="small mt-4 fw-semibold">Inspect Low Stock →</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="card admin-panel border-0 shadow-sm bg-white">
                <div className="card-header bg-white border-0 d-flex justify-content-between align-items-center pt-4 px-4">
                  <h3 className="h5 fw-bold mb-0">Recent Orders</h3>
                  <button onClick={() => setActive("Assigned Orders")} className="btn btn-sm btn-outline-primary">
                    View all
                  </button>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Order</th>
                        <th>Customer Name</th>
                        <th>Driver Details</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o._id}>
                          <td className="fw-semibold">{o.orderNo}</td>
                          <td className="fw-medium">{o.customer?.name || o.customer?.email || "Customer"}</td>
                          <td className="small text-secondary">
                            {o.deliveryBoy?.name ? `${o.deliveryBoy.name} (${o.deliveryBoy.vehicleNo})` : "Pending"}
                          </td>
                          <td className="fw-semibold">₹{o.subtotal}</td>
                          <td>
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[o.status]}`}>
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {!orders.length && (
                        <tr>
                          <td colSpan="5" className="text-center text-secondary p-4">No orders available.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {["Assigned Orders", "Process Orders", "Manage Dispatch", "Delivery Status"].includes(active) && (
            <StaffOrderWorkspace
              mode={active}
              orders={orders}
              onUpdateStatus={updateOrderStatus}
              onOpenDispatch={(order) => setDispatchOrder(order)}
              onShowStatus={(order) => setStatusModalOrder(order)}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
            />
          )}

          {active === "Order Tracking" && (
            <StaffTrackingView
              orders={orders}
              selectedId={selectedTrackId}
              setSelectedId={setSelectedTrackId}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
            />
          )}

          {active === "Stock In" && (
            <StaffStockPanel
              direction="IN"
              products={products}
              movements={movements.filter((m) => m.type === "IN")}
              onDone={loadAll}
            />
          )}

          {active === "Stock Out" && (
            <StaffStockPanel
              direction="OUT"
              products={products}
              movements={movements.filter((m) => m.type === "OUT")}
              onDone={loadAll}
            />
          )}

          {active === "Attendance" && (
            <div className="space-y-4">
              <div>
                <h2 className="h3 fw-bold text-slate-900 mb-1">My Attendance &amp; Payroll</h2>
                <p className="text-secondary mb-0">Employee profile, attendance, leave and payroll services.</p>
              </div>
              <ul className="nav nav-pills flex-wrap gap-2">
                {["My Profile", "My Attendance", "Punch In/Out", "My Leave", "My Salary", "My Payslips"].map((section) => (
                  <li className="nav-item" key={section}>
                    <button className={`nav-link ${attendanceSection === section ? "active" : ""}`} onClick={() => setAttendanceSection(section)}>{section}</button>
                  </li>
                ))}
              </ul>

              {attendanceSection === "My Profile" && (
                <div className="card border-0 shadow-sm bg-white p-4">
                  <h5 className="fw-bold mb-3">Personal information</h5>
                  <div className="row g-3">
                    {[["Name", attendance?.profile?.name || user?.name], ["Employee ID", attendance?.profile?.staffId || "-"], ["Email", attendance?.profile?.email || user?.email], ["Phone", attendance?.profile?.phone || "-"], ["Address", attendance?.profile?.address || "-"]].map(([label, value]) => (
                      <div className="col-md-4" key={label}><div className="border rounded p-3 h-100"><div className="small text-secondary">{label}</div><div className="fw-semibold">{value || "-"}</div></div></div>
                    ))}
                  </div>
                </div>
              )}

              {attendanceSection === "My Attendance" && (
                <div className="card admin-panel border-0 shadow-sm bg-white">
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead className="table-light"><tr><th>Date</th><th>Punch in</th><th>Punch out</th><th>Hours</th><th>Status</th><th>Leave</th><th>Correction</th></tr></thead>
                      <tbody>
                        {(attendance?.records || []).map((record) => (
                          <tr key={record._id}>
                            <td>{record.date}</td><td>{record.punchIn ? new Date(record.punchIn).toLocaleTimeString("en-IN") : "-"}</td><td>{record.punchOut ? new Date(record.punchOut).toLocaleTimeString("en-IN") : "-"}</td>
                            <td>{formatWorkedTime(record.workedHours)}</td><td>{record.payStatus}</td><td>{record.leaveStatus && record.leaveStatus !== "None" ? `${record.leaveType || ""} · ${record.leaveStatus}` : "-"}</td>
                            <td>{record.correctionRequest?.status === "Pending" ? <span className="badge text-bg-warning">Pending</span> : <button className="btn btn-sm btn-outline-secondary" onClick={() => submitCorrection(record)}>Request correction</button>}</td>
                          </tr>
                        ))}
                        {!attendance?.records?.length && <tr><td colSpan="7" className="text-center text-secondary p-4">No attendance records.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {attendanceSection === "Punch In/Out" && (
                <div className="card admin-panel border-0 shadow-sm bg-white">
                  <div className="card-body p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div><div className="small text-secondary">Today · {attendance?.today || "-"}</div><div className="h5 fw-bold mt-1 mb-1">{formatWorkedTime(liveWorkedHours)} worked</div><div className="small text-secondary">In: {attendance?.todayRecord?.punchIn ? new Date(attendance.todayRecord.punchIn).toLocaleTimeString("en-IN") : "-"} · Out: {attendance?.todayRecord?.punchOut ? new Date(attendance.todayRecord.punchOut).toLocaleTimeString("en-IN") : "-"}</div></div>
                    <div className="d-flex gap-2"><button className="btn btn-primary" onClick={() => punch("punch-in")} disabled={Boolean(attendance?.todayRecord?.punchIn)}>Punch In</button><button className="btn btn-outline-primary" onClick={() => punch("punch-out")} disabled={!attendance?.todayRecord?.punchIn || Boolean(attendance?.todayRecord?.punchOut)}>Punch Out</button></div>
                  </div>
                </div>
              )}

              {attendanceSection === "My Leave" && (
                <div className="space-y-4">
                  <form className="card border-0 shadow-sm bg-white p-4" onSubmit={submitLeave}>
                    <h5 className="fw-bold mb-3">Apply for leave</h5>
                    <div className="row g-3 align-items-end">
                      <div className="col-md-3"><label className="form-label">Date</label><input required type="date" className="form-control" value={leaveRequest.date} onChange={(event) => setLeaveRequest({ ...leaveRequest, date: event.target.value })} /></div>
                      <div className="col-md-3"><label className="form-label">Leave type</label><select className="form-select" value={leaveRequest.leaveType} onChange={(event) => setLeaveRequest({ ...leaveRequest, leaveType: event.target.value })}><option value="Unpaid">Unpaid leave</option><option value="Paid">Paid leave</option></select></div>
                      <div className="col-md-4"><label className="form-label">Reason</label><input className="form-control" value={leaveRequest.note} onChange={(event) => setLeaveRequest({ ...leaveRequest, note: event.target.value })} /></div>
                      <div className="col-md-2"><button className="btn btn-primary w-100">Submit</button></div>
                    </div>
                  </form>
                  <div className="card border-0 shadow-sm bg-white p-3">
                    <h5 className="fw-bold">Leave history</h5>
                    {(attendance?.records || []).filter((record) => record.leaveStatus && record.leaveStatus !== "None").map((record) => <div className="border-bottom py-2" key={record._id}>{record.date} · {record.leaveType} · {record.leaveStatus}</div>)}
                  </div>
                </div>
              )}

              {attendanceSection === "My Salary" && (
                <div className="card border-0 shadow-sm bg-white p-4">
                  <h5 className="fw-bold mb-3">Monthly salary details</h5>
                  <div className="row g-3">
                    {[["Salary type", attendance?.salaryType || "Daily"], ["Monthly salary", `₹${Number(attendance?.monthlySalary || 0).toFixed(2)}`], ["Daily rate", `₹${Number(attendance?.dailyRate || 0).toFixed(2)}`], ["Working days", attendance?.workingDays || 26], ["Shift hours", `${attendance?.shiftHours || 9} hr`], ["Overtime rate", `₹${Number(attendance?.overtimeRate || 0).toFixed(2)} / hr`]].map(([label, value]) => (
                      <div className="col-md-4" key={label}><div className="border rounded p-3 h-100"><div className="small text-secondary">{label}</div><div className="h6 fw-bold mb-0">{value}</div></div></div>
                    ))}
                  </div>
                </div>
              )}

              {attendanceSection === "My Payslips" && (
                <div className="card border-0 shadow-sm bg-white">
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead className="table-light"><tr><th>Month</th><th>Basic</th><th>Deductions</th><th>Overtime</th><th>Net payable</th><th>Status</th><th></th></tr></thead>
                      <tbody>
                        {employeePayroll.map((payroll) => (
                          <tr key={payroll._id}><td>{payroll.month}</td><td>₹{Number(payroll.basicSalary || 0).toFixed(2)}</td><td>₹{Number(payroll.deductions || 0).toFixed(2)}</td><td>₹{Number(payroll.overtimePay || 0).toFixed(2)}</td><td className="fw-bold">₹{Number(payroll.netPay || 0).toFixed(2)}</td><td>{payroll.status}</td><td><button className="btn btn-sm btn-outline-primary" onClick={() => downloadPayslip(payroll)}>Download</button></td></tr>
                        ))}
                        {!employeePayroll.length && <tr><td colSpan="7" className="text-center text-secondary p-4">No payroll records available.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {active === "Low Stock" && (
            <div className="space-y-4">
              <div>
                <h2 className="h3 fw-bold text-slate-900 mb-1">Low Stock Watchlist</h2>
                <p className="text-secondary mb-0">Products at or below minimum stock thresholds.</p>
              </div>
              <div className="card admin-panel border-0 shadow-sm bg-white">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Current Stock</th>
                        <th>Min Stock</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedLow.map((p) => (
                        <tr key={p._id}>
                          <td className="fw-semibold">{p.name}</td>
                          <td className="small text-secondary">{p.sku || "-"}</td>
                          <td><span className="badge text-bg-danger">{p.quantity}</span></td>
                          <td>{p.minStock}</td>
                          <td>
                            <button onClick={() => setActive("Stock In")} className="btn btn-sm btn-outline-success">
                              Add Stock In
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!lowStock.length && (
                        <tr>
                          <td colSpan="5" className="text-center text-secondary p-5">
                            All inventory items are well stocked.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  totalItems={lowStock.length}
                  pageSize={PAGE_SIZE}
                  currentPage={lowPage}
                  onPageChange={setLowPage}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {dispatchOrder && (
        <DispatchModal
          order={dispatchOrder}
          onClose={() => setDispatchOrder(null)}
          onConfirm={confirmDispatch}
        />
      )}

      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}

      {statusModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900 mb-0">Order Tracking Details</h3>
              <button
                type="button"
                onClick={() => setStatusModalOrder(null)}
                className="btn btn-sm btn-light"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <OrderTrackingTimeline order={statusModalOrder} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StaffOrderWorkspace({ mode, orders, onUpdateStatus, onOpenDispatch, onShowStatus, onOpenInvoice }) {
  const [dispatchTab, setDispatchTab] = useState("all");
  const [page, setPage] = useState(1);

  let filtered = orders;
  if (mode === "Process Orders") {
    filtered = orders.filter((o) => o.status === "Placed");
  } else if (mode === "Manage Dispatch") {
    const dispatchPool = orders.filter((o) => ["Processing", "Dispatched", "Delivered"].includes(o.status));
    filtered =
      dispatchTab === "ready"
        ? dispatchPool.filter((o) => o.status === "Processing")
        : dispatchTab === "dispatched"
          ? dispatchPool.filter((o) => o.status === "Dispatched")
          : dispatchPool.filter((o) => ["Processing", "Dispatched"].includes(o.status));
  } else if (mode === "Delivery Status") {
    filtered = orders.filter((o) => ["Dispatched", "Delivered"].includes(o.status));
  }

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h2 className="h3 fw-bold text-slate-900 mb-1">{mode}</h2>
          <p className="text-secondary mb-0">
            {mode === "Manage Dispatch"
              ? "Processed orders appear here. Enter driver & vehicle details to dispatch."
              : "Manage customer orders and update fulfillment status."}
          </p>
        </div>
        {mode === "Manage Dispatch" && (
          <div className="d-flex gap-1.5 bg-white p-1.5 rounded-pill border shadow-sm">
            {[
              { key: "all", label: "Active Queue" },
              { key: "ready", label: "Ready to Dispatch" },
              { key: "dispatched", label: "Dispatched" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setDispatchTab(t.key);
                  setPage(1);
                }}
                className={`btn btn-sm rounded-pill px-3 ${dispatchTab === t.key ? "btn-primary" : "btn-light"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Order / Dispatch</th>
                <th>Customer Name</th>
                <th>Items</th>
                <th>Driver &amp; Vehicle Details</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((order) => {
                const isDelivered = order.status === "Delivered";
                return (
                  <tr key={order._id}>
                    <td>
                      <div className="fw-bold text-slate-900">{order.orderNo}</div>
                      {order.dispatchNo && (
                        <div className="small text-cyan-700 fw-semibold">{order.dispatchNo}</div>
                      )}
                      <div className="small text-secondary">₹{order.subtotal}</div>
                    </td>
                    <td>
                      <div className="fw-medium">{order.customer?.name || "Customer"}</div>
                      <div className="small text-secondary">{order.customer?.phone || order.customer?.email}</div>
                    </td>
                    <td className="small">
                      {order.items?.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                    </td>
                    <td>
                      {order.deliveryBoy?.name ? (
                        <div className="small">
                          <div className="fw-bold text-slate-900 d-flex align-items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-cyan-600" />
                            {order.deliveryBoy.name}
                          </div>
                          <div className="text-secondary d-flex align-items-center gap-1">
                            <Phone className="w-3 h-3" /> {order.deliveryBoy.phone}
                          </div>
                          <div className="text-secondary d-flex align-items-center gap-1">
                            <Car className="w-3 h-3" /> {order.deliveryBoy.vehicleNo || "-"}
                          </div>
                        </div>
                      ) : (
                        <span className="small text-muted">Not assigned yet</span>
                      )}
                    </td>
                    <td>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[order.status]}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1.5">
                        {!isDelivered && order.status === "Placed" && (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => onUpdateStatus(order, "Processing")}
                          >
                            Process Order
                          </button>
                        )}
                        {!isDelivered && order.status === "Processing" && (
                          <button
                            className="btn btn-sm btn-info text-white"
                            onClick={() => onOpenDispatch(order)}
                          >
                            Create Dispatch
                          </button>
                        )}
                        {!isDelivered && order.status === "Dispatched" && (
                          <>
                            <button
                              className="btn btn-sm btn-outline-info"
                              onClick={() => onOpenDispatch(order)}
                            >
                              Edit Driver
                            </button>
                            <button
                              className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                              onClick={() => onUpdateStatus(order, "Delivered")}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                            </button>
                          </>
                        )}
                        {isDelivered && (
                          <span className="btn btn-sm btn-light disabled d-inline-flex align-items-center gap-1">
                            <Lock className="w-3.5 h-3.5" /> Locked
                          </span>
                        )}
                        {mode !== "Manage Dispatch" && (
                          <button
                            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                            onClick={() => onOpenInvoice(order)}
                          >
                            <FileText className="w-3.5 h-3.5" /> Invoice
                          </button>
                        )}
                        <button
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                          onClick={() => onShowStatus(order)}
                        >
                          <Eye className="w-3.5 h-3.5" /> Show Status
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!paged.length && (
                <tr>
                  <td colSpan="6" className="text-center text-secondary p-5">
                    No matching orders in {mode}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

function StaffTrackingView({ orders, selectedId, setSelectedId, onOpenInvoice }) {
  const [page, setPage] = useState(1);
  const paged = orders.slice((page - 1) * 6, page * 6);
  const selectedOrder = orders.find((o) => o._id === selectedId) || paged[0] || null;

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h2 className="h3 fw-bold text-slate-900 mb-1">Live Order Tracking</h2>
          <p className="text-secondary mb-0">Track rider route map, vehicle details, and fulfillment timeline.</p>
        </div>
        {selectedOrder && (
          <button
            onClick={() => onOpenInvoice(selectedOrder)}
            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> View Barcode Invoice
          </button>
        )}
      </div>

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm rounded-3 bg-white overflow-hidden">
            <div className="p-3 space-y-2">
              {paged.map((order) => (
                <button
                  key={order._id}
                  type="button"
                  onClick={() => setSelectedId(order._id)}
                  className={`w-100 text-start p-3 rounded-3 border transition ${
                    selectedOrder?._id === order._id
                      ? "border-primary bg-primary-subtle"
                      : "border-light-subtle bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-bold text-slate-900">{order.orderNo}</span>
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_BADGES[order.status]}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="small text-secondary mt-1">
                    {order.customer?.name || "Customer"} · ₹{order.subtotal}
                  </div>
                  {order.deliveryBoy?.name && (
                    <div className="small text-info-emphasis mt-1">
                      Driver: {order.deliveryBoy.name} ({order.deliveryBoy.vehicleNo || order.deliveryBoy.phone})
                    </div>
                  )}
                </button>
              ))}
              {!paged.length && (
                <div className="text-center text-secondary py-5 small">No orders available.</div>
              )}
            </div>
            <Pagination
              totalItems={orders.length}
              pageSize={6}
              currentPage={page}
              onPageChange={setPage}
            />
          </div>
        </div>
        <div className="col-lg-7 space-y-4">
          {selectedOrder ? (
            <>
              <CustomerTrackingMap order={selectedOrder} />
              <div className="card border-0 shadow-sm rounded-3 bg-white p-4">
                <OrderTrackingTimeline order={selectedOrder} />
              </div>
            </>
          ) : (
            <div className="card border-0 shadow-sm rounded-3 bg-white p-5 text-center text-secondary">
              Select an order to view live tracking details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StaffStockPanel({ direction, products, movements, onDone }) {
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const isIn = direction === "IN";
  const paged = movements.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    const amount = Number(qty);
    const prod = products.find((p) => p._id === productId);
    if (!prod || !Number.isInteger(amount) || amount < 1) {
      return setErr("Select a product and enter a valid positive quantity.");
    }
    if (!isIn && amount > prod.quantity) {
      return setErr("Stock out quantity cannot exceed available stock.");
    }
    try {
      await api.post("/stock/adjust", { product: productId, type: direction, qty: amount, note });
      setQty("");
      setNote("");
      setMsg(`Stock ${isIn ? "In" : "Out"} recorded for ${prod.name}.`);
      await onDone();
    } catch (error) {
      setErr(error.response?.data?.message || "Failed to adjust stock");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="h3 fw-bold text-slate-900 mb-1">Stock {isIn ? "In" : "Out"} &amp; Movement Logs</h2>
        <p className="text-secondary mb-0">
          {isIn
            ? "Record incoming stock adjustments and monitor all Stock In movements."
            : "Record outgoing stock adjustments and monitor all Stock Out movements."}
        </p>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <form onSubmit={submit} className="card border-0 shadow-sm rounded-3 bg-white p-4 space-y-3">
            <h3 className="h6 fw-bold mb-1">Record Stock {isIn ? "In" : "Out"}</h3>
            {err && <div className="alert alert-danger py-2 small mb-0">{err}</div>}
            {msg && <div className="alert alert-success py-2 small mb-0">{msg}</div>}

            <div>
              <label className="form-label small fw-semibold">Product *</label>
              <select
                required
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="form-select"
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} (Stock: {p.quantity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label small fw-semibold">Quantity *</label>
              <input
                type="number"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Enter quantity"
                className="form-control"
              />
            </div>

            <div>
              <label className="form-label small fw-semibold">Note / Reference</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isIn ? "Supplier batch / return" : "Damaged / internal use"}
                className="form-control"
              />
            </div>

            <button type="submit" className={`btn w-100 fw-semibold ${isIn ? "btn-success" : "btn-danger"}`}>
              Confirm Stock {isIn ? "In" : "Out"}
            </button>
          </form>
        </div>

        <div className="col-lg-8">
          <div className="card admin-panel border-0 shadow-sm bg-white">
            <div className="card-header bg-white border-0 pt-4 px-4">
              <h3 className="h6 fw-bold mb-0">Stock {isIn ? "In" : "Out"} Movement Log</h3>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Balance After</th>
                    <th>Reference</th>
                    <th>By</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((m) => (
                    <tr key={m._id}>
                      <td className="small text-secondary">{new Date(m.createdAt).toLocaleString("en-IN")}</td>
                      <td className="fw-medium">{m.product?.name || "-"}</td>
                      <td>
                        <span className={`badge ${isIn ? "text-bg-success" : "text-bg-danger"}`}>
                          {isIn ? `+${m.qty}` : `-${m.qty}`}
                        </span>
                      </td>
                      <td className="fw-semibold">{m.balanceAfter}</td>
                      <td className="small text-secondary">
                        {m.refNo || m.refType}
                        {m.note ? ` · ${m.note}` : ""}
                      </td>
                      <td className="small">{m.user?.name || "System"}</td>
                    </tr>
                  ))}
                  {!movements.length && (
                    <tr>
                      <td colSpan="6" className="text-center text-secondary p-5">
                        No Stock {isIn ? "In" : "Out"} logs recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={movements.length}
              pageSize={PAGE_SIZE}
              currentPage={page}
              onPageChange={setPage}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
