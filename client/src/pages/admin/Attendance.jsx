import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import api from "../../api/axios";

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const time = (value) => value ? new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-";

export default function Attendance() {
  const [records, setRecords] = useState([]);
  const [staff, setStaff] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tab, setTab] = useState("Overview");
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [salaryEdit, setSalaryEdit] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get("/attendance");
      setRecords(data.records || []);
      setStaff(data.staff || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load attendance");
    }
  };
  const loadPayroll = async () => {
    try {
      const { data } = await api.get(`/attendance/payroll/${month}`);
      setPayroll(data || []);
    } catch (err) {
      setPayroll([]);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { loadPayroll(); }, [month]);
  useEffect(() => {
    if (!selectedStaffId && staff.length) setSelectedStaffId(staff[0]._id);
  }, [staff, selectedStaffId]);

  const monthlyRecords = useMemo(() => records.filter((record) => record.date?.startsWith(month)), [records, month]);
  const pendingLeaves = monthlyRecords.filter((record) => record.leaveStatus === "Pending");
  const corrections = monthlyRecords.filter((record) => record.correctionRequest?.status === "Pending");
  const present = monthlyRecords.filter((record) => ["Full Day", "Half Day"].includes(record.payStatus)).length;
  const absent = monthlyRecords.filter((record) => record.payStatus === "Absent").length;
  const late = monthlyRecords.filter((record) => record.punchIn && record.punchIn.slice(11, 16) > "09:30").length;

  const reviewLeave = async (record, status) => {
    setError("");
    try {
      await api.patch(`/attendance/leave/${record._id}/status`, { status });
      setNotice(`Leave request ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to review leave");
    }
  };

  const reviewCorrection = async (record, status) => {
    try {
      await api.patch(`/attendance/correction/${record._id}/status`, { status });
      setNotice(`Correction ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to review correction");
    }
  };

  const saveSalary = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await api.patch(`/attendance/staff/${salaryEdit._id}/rate`, salaryEdit);
      setNotice("Salary setup saved.");
      setSalaryEdit(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save salary setup");
    }
  };

  const processPayroll = async () => {
    try {
      await api.post(`/attendance/payroll/${month}/process`);
      setNotice(`Payroll for ${month} processed.`);
      await loadPayroll();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to process payroll");
    }
  };

  const recordPayment = async (row) => {
    const amount = window.prompt("Payment amount", row.netPay);
    if (amount === null) return;
    const mode = window.prompt("Payment mode (Bank/Cash/UPI)", "Bank");
    if (mode === null) return;
    const reference = window.prompt("Transaction reference", "") || "";
    try {
      await api.patch(`/attendance/payroll/${month}/${row.staff?._id || row.staff}/payment`, {
        date: new Date().toISOString().slice(0, 10), amount, mode, reference,
      });
      setNotice("Payment recorded.");
      await loadPayroll();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to record payment");
    }
  };

  const exportExcel = () => {
    const rows = monthlyRecords.map((record) => ({
      Employee: record.staff?.name || "",
      "Employee ID": record.staff?.staffId || "",
      Date: record.date,
      "Punch In": record.punchIn ? new Date(record.punchIn).toLocaleString("en-IN") : "",
      "Punch Out": record.punchOut ? new Date(record.punchOut).toLocaleString("en-IN") : "",
      "Worked Hours": record.workedHours || 0,
      Status: record.payStatus,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Attendance");
    XLSX.writeFile(workbook, `attendance-${month}.xlsx`);
  };

  const printPdf = () => window.print();
  const tabs = ["Overview", "Daily Attendance", "Corrections", "Leave", "Payroll", "Salary Setup"];

  return (
    <div className="attendance-admin">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <div>
          <h2 className="h4 fw-bold mb-1">Attendance &amp; Payroll</h2>
          <div className="text-secondary small">Admin attendance, leave, correction and salary management</div>
        </div>
        <div className="d-flex gap-2">
          <input className="form-control" style={{ maxWidth: 180 }} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          <button className="btn btn-outline-primary" onClick={exportExcel}>Export Excel</button>
          <button className="btn btn-outline-secondary" onClick={printPdf}>PDF / Print</button>
        </div>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <ul className="nav nav-pills gap-2 mb-4 flex-wrap">
        {tabs.map((item) => (
          <li className="nav-item" key={item}>
            <button className={`nav-link ${tab === item ? "active" : ""}`} onClick={() => setTab(item)}>{item}</button>
          </li>
        ))}
      </ul>

      {tab === "Overview" && (
        <>
          <div className="row g-3 mb-4">
            {[
              ["Present", present, "success"],
              ["Absent", absent, "danger"],
              ["Late", late, "warning"],
              ["Pending leaves", pendingLeaves.length, "secondary"],
              ["Pending corrections", corrections.length, "primary"],
            ].map(([label, value, color]) => (
              <div className="col-6 col-md" key={label}>
                <div className={`card border-0 shadow-sm border-top border-${color} border-3 h-100`}>
                  <div className="card-body"><div className="text-secondary small">{label}</div><div className="h3 mb-0">{value}</div></div>
                </div>
              </div>
            ))}
          </div>
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <h5 className="fw-bold">Monthly attendance overview</h5>
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead><tr><th>Employee</th><th>Present</th><th>Absent</th><th>Late</th><th>Worked</th></tr></thead>
                  <tbody>
                    {staff.map((person) => {
                      const rows = monthlyRecords.filter((r) => String(r.staff?._id || r.staff) === person._id);
                      return <tr key={person._id}>
                        <td><span className="fw-semibold">{person.name}</span><div className="small text-secondary">{person.staffId || "-"}</div></td>
                        <td>{rows.filter((r) => ["Full Day", "Half Day"].includes(r.payStatus)).length}</td>
                        <td>{rows.filter((r) => r.payStatus === "Absent").length}</td>
                        <td>{rows.filter((r) => r.punchIn && r.punchIn.slice(11,16) > "09:30").length}</td>
                        <td>{rows.reduce((sum, r) => sum + Number(r.workedHours || 0), 0).toFixed(1)} hr</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "Daily Attendance" && (
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Daily / employee attendance</h5>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Date</th><th>Employee</th><th>Punch in</th><th>Punch out</th><th>Worked</th><th>Status</th><th>Approved</th></tr></thead>
                <tbody>
                  {monthlyRecords.map((record) => (
                    <tr key={record._id}>
                      <td>{record.date}</td><td>{record.staff?.name || "-"}</td><td>{time(record.punchIn)}</td><td>{time(record.punchOut)}</td>
                      <td>{Number(record.workedHours || 0).toFixed(2)} hr</td><td>{record.payStatus}</td><td>{record.approved ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                  {!monthlyRecords.length && <tr><td colSpan="7" className="text-center text-secondary p-4">No records for this month.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "Corrections" && (
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Attendance correction requests</h5>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Employee</th><th>Date</th><th>Requested punches</th><th>Reason</th><th>Action</th></tr></thead>
                <tbody>
                  {corrections.map((record) => (
                    <tr key={record._id}>
                      <td>{record.staff?.name}</td><td>{record.date}</td>
                      <td>{time(record.correctionRequest.punchIn)} - {time(record.correctionRequest.punchOut)}</td>
                      <td>{record.correctionRequest.reason || "-"}</td>
                      <td className="d-flex gap-2"><button className="btn btn-sm btn-success" onClick={() => reviewCorrection(record, "Approved")}>Approve</button><button className="btn btn-sm btn-outline-danger" onClick={() => reviewCorrection(record, "Rejected")}>Reject</button></td>
                    </tr>
                  ))}
                  {!corrections.length && <tr><td colSpan="5" className="text-center text-secondary p-4">No pending corrections.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "Leave" && (
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Leave approval</h5>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Employee</th><th>Date</th><th>Type</th><th>Reason</th><th>Action</th></tr></thead>
                <tbody>
                  {pendingLeaves.map((record) => (
                    <tr key={record._id}>
                      <td>{record.staff?.name}</td><td>{record.date}</td><td>{record.leaveType}</td><td>{record.note || "-"}</td>
                      <td className="d-flex gap-2"><button className="btn btn-sm btn-success" onClick={() => reviewLeave(record, "Approved")}>Approve</button><button className="btn btn-sm btn-outline-danger" onClick={() => reviewLeave(record, "Rejected")}>Reject</button></td>
                    </tr>
                  ))}
                  {!pendingLeaves.length && <tr><td colSpan="5" className="text-center text-secondary p-4">No pending leave requests.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "Payroll" && (
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">Monthly payroll - {month}</h5>
              <button className="btn btn-primary" onClick={processPayroll}>Calculate &amp; Process</button>
            </div>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Employee</th><th>Present</th><th>Unpaid leave</th><th>OT hours</th><th>Basic</th><th>Deductions</th><th>OT pay</th><th>Net</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {payroll.map((row) => (
                    <tr key={row._id}>
                      <td>{row.staff?.name || "-"}</td><td>{row.presentDays}</td><td>{row.unpaidLeaveDays}</td><td>{Number(row.overtimeHours || 0).toFixed(2)}</td>
                      <td>{money(row.basicSalary)}</td><td>{money(row.deductions)}</td><td>{money(row.overtimePay)}</td><td className="fw-bold">{money(row.netPay)}</td>
                      <td><span className={`badge ${row.status === "Paid" ? "text-bg-success" : "text-bg-warning"}`}>{row.status}</span></td>
                      <td>{row.status !== "Paid" && <button className="btn btn-sm btn-outline-primary" onClick={() => recordPayment(row)}>Record payment</button>}</td>
                    </tr>
                  ))}
                  {!payroll.length && <tr><td colSpan="10" className="text-center text-secondary p-4">Process payroll to generate records.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "Salary Setup" && (
        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Employee salary setup</h5>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Employee</th><th>Employee ID</th><th>Salary type</th><th>Basic / Daily</th><th>Working days</th><th>Shift</th><th>OT rate</th><th></th></tr></thead>
                <tbody>
                  {staff.map((person) => (
                    <tr key={person._id}>
                      <td>{person.name}</td><td>{person.staffId || "-"}</td><td>{person.salaryType || "Daily"}</td>
                      <td>{person.salaryType === "Monthly" ? money(person.monthlySalary) : money(person.dailyRate)}</td>
                      <td>{person.workingDays || 26}</td><td>{person.shiftHours || 9} hr</td><td>{money(person.overtimeRate)}</td>
                      <td><button className="btn btn-sm btn-outline-primary" onClick={() => setSalaryEdit({ ...person })}>Edit</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {salaryEdit && (
        <div className="modal d-block" style={{ background: "rgba(0,0,0,.45)" }} role="dialog">
          <form className="modal-dialog modal-dialog-centered" onSubmit={saveSalary}>
            <div className="modal-content">
              <div className="modal-header"><h5 className="modal-title">Salary setup - {salaryEdit.name}</h5><button type="button" className="btn-close" onClick={() => setSalaryEdit(null)} /></div>
              <div className="modal-body row g-3">
                <div className="col-md-6"><label className="form-label">Salary type</label><select className="form-select" value={salaryEdit.salaryType || "Daily"} onChange={(e) => setSalaryEdit({ ...salaryEdit, salaryType: e.target.value })}><option>Monthly</option><option>Daily</option></select></div>
                <div className="col-md-6"><label className="form-label">Monthly salary</label><input type="number" min="0" className="form-control" value={salaryEdit.monthlySalary || 0} onChange={(e) => setSalaryEdit({ ...salaryEdit, monthlySalary: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label">Daily rate</label><input type="number" min="0" className="form-control" value={salaryEdit.dailyRate || 0} onChange={(e) => setSalaryEdit({ ...salaryEdit, dailyRate: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label">Working days</label><input type="number" min="1" className="form-control" value={salaryEdit.workingDays || 26} onChange={(e) => setSalaryEdit({ ...salaryEdit, workingDays: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label">Shift hours</label><input type="number" min="1" className="form-control" value={salaryEdit.shiftHours || 9} onChange={(e) => setSalaryEdit({ ...salaryEdit, shiftHours: e.target.value })} /></div>
                <div className="col-md-6"><label className="form-label">Overtime rate / hour</label><input type="number" min="0" className="form-control" value={salaryEdit.overtimeRate || 0} onChange={(e) => setSalaryEdit({ ...salaryEdit, overtimeRate: e.target.value })} /></div>
              </div>
              <div className="modal-footer"><button type="button" className="btn btn-light" onClick={() => setSalaryEdit(null)}>Cancel</button><button className="btn btn-primary">Save salary setup</button></div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
