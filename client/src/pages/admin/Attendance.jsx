import { useEffect, useState } from "react";
import api from "../../api/axios";

const formatWorkedTime = (decimalHours) => {
  const totalMinutes = Math.max(0, Math.round(Number(decimalHours || 0) * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours} hr ${minutes} min`;
  if (hours) return `${hours} hr`;
  return `${minutes} min`;
};

export default function Attendance() {
  const [records, setRecords] = useState([]);
  const [staff, setStaff] = useState([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/attendance");
      setRecords(data.records || []);
      setStaff(data.staff || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load attendance");
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!selectedStaffId && staff.length) setSelectedStaffId(staff[0]._id);
  }, [staff, selectedStaffId]);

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

  const toggleApproval = async (record) => {
    await api.patch(`/attendance/${record._id}`, { approved: !record.approved });
    await load();
  };

  const monthlyRecords = records.filter((record) => record.date?.startsWith(month));
  const pendingLeaves = records.filter((record) => record.leaveStatus === "Pending");
  const selectedStaff = staff.find((person) => person._id === selectedStaffId);
  const employeeRecords = selectedStaffId
    ? monthlyRecords.filter((record) => String(record.staff?._id || record.staff) === selectedStaffId)
    : [];
  const employeeLeaves = selectedStaffId
    ? records.filter((record) =>
        record.leaveStatus && record.leaveStatus !== "None" &&
        String(record.staff?._id || record.staff) === selectedStaffId,
      ).sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const payrollByStaff = staff.map((person) => {
    const rows = monthlyRecords.filter((record) => String(record.staff?._id || record.staff) === String(person._id));
    const fullDays = rows.filter((record) => record.payStatus === "Full Day").length;
    const halfDays = rows.filter((record) => record.payStatus === "Half Day").length;
    const paidLeaves = rows.filter((record) => record.payStatus === "Paid Leave").length;
    const paidUnits = fullDays + halfDays * 0.5 + paidLeaves;
    const dailyRate = Number(person.dailyRate || 800);
    const monthlyBase = dailyRate * 26;
    return {
      ...person,
      fullDays,
      halfDays,
      paidLeaves,
      leave: rows.filter((record) => record.payStatus === "Leave").length,
      absent: rows.filter((record) => record.payStatus === "Absent").length,
      workedHours: rows.reduce((sum, record) => sum + Number(record.workedHours || 0), 0),
      monthlyBase,
      monthlyPay: monthlyBase / 26 * paidUnits,
    };
  });
  const selectedPayroll = payrollByStaff.find((person) => person._id === selectedStaffId);

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <h2 className="h4 fw-bold mb-0">Attendance &amp; Payroll</h2>
        <input className="form-control" style={{ maxWidth: 180 }} type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {pendingLeaves.length > 0 && (
        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Pending leave requests</h5>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead><tr><th>Staff</th><th>Date</th><th>Type</th><th>Reason</th><th>Action</th></tr></thead>
                <tbody>{pendingLeaves.map((record) => (
                  <tr key={record._id}>
                    <td>{record.staff?.name || staff.find((person) => person._id === String(record.staff))?.name || "-"}</td>
                    <td>{record.date}</td><td>{record.leaveType}</td><td>{record.note || "-"}</td>
                    <td className="d-flex gap-2">
                      <button className="btn btn-sm btn-success" onClick={() => reviewLeave(record, "Approved")}>Approve</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => reviewLeave(record, "Rejected")}>Reject</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <h5 className="fw-bold mb-3">Staff / Employees</h5>
              <div className="d-grid gap-2">
                {payrollByStaff.map((person) => (
                  <button
                    type="button"
                    key={person._id}
                    className={`btn text-start p-3 ${selectedStaffId === person._id ? "btn-primary" : "btn-light border"}`}
                    onClick={() => setSelectedStaffId(person._id)}
                  >
                    <div className="fw-bold">{person.name}</div>
                    <div className={`small ${selectedStaffId === person._id ? "text-white-50" : "text-secondary"}`}>{person.email}</div>
                    <div className={`small mt-1 ${selectedStaffId === person._id ? "text-white-50" : "text-secondary"}`}>
                      ₹{person.monthlyPay.toFixed(2)} · {formatWorkedTime(person.workedHours)}
                    </div>
                  </button>
                ))}
                {!payrollByStaff.length && <div className="text-secondary small">No staff accounts found.</div>}
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          {selectedStaff && selectedPayroll ? (
            <div className="card border-0 shadow-sm">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div><h4 className="fw-bold mb-1">{selectedStaff.name}</h4><div className="small text-secondary">{selectedStaff.email} · Staff ID: {selectedStaff.staffId || "-"}</div></div>
                  <div className="text-end"><div className="small text-secondary">Generated pay</div><div className="h4 fw-bold text-primary mb-0">₹{selectedPayroll.monthlyPay.toFixed(2)}</div></div>
                </div>
                <div className="row g-2 mt-3">
                  <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="small text-secondary">Full days</div><div className="fw-bold">{selectedPayroll.fullDays}</div></div></div>
                  <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="small text-secondary">Half days</div><div className="fw-bold">{selectedPayroll.halfDays}</div></div></div>
                  <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="small text-secondary">Leave / absent</div><div className="fw-bold">{selectedPayroll.leave} / {selectedPayroll.absent}</div></div></div>
                  <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="small text-secondary">26-day base</div><div className="fw-bold">₹{selectedPayroll.monthlyBase.toFixed(2)}</div></div></div>
                </div>
              </div>
            </div>
          ) : (
            <div className="card border-0 shadow-sm p-4 text-secondary">Select an employee to view records.</div>
          )}
        </div>
      </div>

      {selectedStaff && (
        <>
          <div className="card border-0 shadow-sm mt-4">
            <div className="card-body">
              <h5 className="fw-bold mb-1">{selectedStaff.name} - attendance</h5>
              <div className="small text-secondary mb-3">Punch-in, punch-out, worked time and payable amount for {month}</div>
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead><tr><th>Date</th><th>Punch in</th><th>Punch out</th><th>Worked</th><th>Pay status</th><th>Payable</th><th>Approved</th></tr></thead>
                  <tbody>
                    {employeeRecords.map((record) => (
                      <tr key={record._id}>
                        <td>{record.date}</td>
                        <td>{record.punchIn ? new Date(record.punchIn).toLocaleTimeString("en-IN") : "-"}</td>
                        <td>{record.punchOut ? new Date(record.punchOut).toLocaleTimeString("en-IN") : "-"}</td>
                        <td>{formatWorkedTime(record.workedHours)}</td><td>{record.payStatus}</td><td>₹{record.payableAmount}</td>
                        <td><button className={`btn btn-sm ${record.approved ? "btn-success" : "btn-outline-secondary"}`} onClick={() => toggleApproval(record)}>{record.approved ? "Approved" : "Approve"}</button></td>
                      </tr>
                    ))}
                    {!employeeRecords.length && <tr><td colSpan="7" className="text-center text-secondary p-4">No attendance records for this month.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm mt-4">
            <div className="card-body">
              <h5 className="fw-bold mb-3">{selectedStaff.name} - leave history</h5>
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead><tr><th>Date</th><th>Type</th><th>Reason</th><th>Status</th><th>Payment</th></tr></thead>
                  <tbody>
                    {employeeLeaves.map((record) => (
                      <tr key={record._id}>
                        <td>{record.date}</td><td>{record.leaveType || "-"}</td><td>{record.note || "-"}</td><td>{record.leaveStatus}</td>
                        <td>{record.leaveType === "Paid" && record.leaveStatus === "Approved" ? "Paid" : "No pay"}</td>
                      </tr>
                    ))}
                    {!employeeLeaves.length && <tr><td colSpan="5" className="text-center text-secondary p-4">No leave records.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
