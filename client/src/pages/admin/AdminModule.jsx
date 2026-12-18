import { useEffect, useMemo, useState } from "react";
import { Edit3, Plus, Search, Trash2, Users, UserCog } from "lucide-react";
import api from "../../api/axios";
import Pagination from "../../components/Pagination";

const PAGE_SIZE = 8;

export default function AdminModule({ module }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");

  const isCustomers = module === "customers";
  const title = isCustomers ? "Customer Management" : "Staff / User Management";
  const Icon = isCustomers ? Users : UserCog;

  const load = async () => {
    setError("");
    try {
      const role = isCustomers ? "customer" : "user";
      const { data } = await api.get("/users", { params: { role } });
      setRows(data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load records");
    }
  };

  useEffect(() => {
    setShowForm(false);
    setEditId(null);
    setPage(1);
    load();
  }, [module]);

  const filtered = useMemo(
    () =>
      rows.filter((row) =>
        `${row.name || ""} ${row.email || ""} ${row.phone || ""} ${row.status || ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [rows, search],
  );

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openNew = () => {
    setForm({
      name: "",
      email: "",
      phone: "",
      staffId: "",
      password: "",
      role: isCustomers ? "customer" : "user",
      status: "Active",
    });
    setEditId(null);
    setShowForm(true);
    setError("");
  };

  const openEdit = (row) => {
    setForm({
      name: row.name || "",
      email: row.email || "",
      phone: row.phone || "",
      staffId: row.staffId || "",
      role: row.role || (isCustomers ? "customer" : "user"),
      status: row.status || "Active",
    });
    setEditId(row._id);
    setShowForm(true);
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    try {
      if (editId) await api.put(`/users/${editId}`, form);
      else await api.post("/users", form);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this record?")) return;
    try {
      await api.delete(`/users/${id}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 d-flex align-items-center justify-content-center">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-0">{title}</h1>
              <span className="small text-secondary">{rows.length} total accounts</span>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="input-group" style={{ maxWidth: 280 }}>
              <span className="input-group-text bg-light border-end-0">
                <Search className="w-4 h-4 text-secondary" />
              </span>
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, phone..."
                className="form-control border-start-0"
              />
            </div>
            <button
              onClick={openNew}
              className="btn btn-primary d-inline-flex align-items-center gap-1.5 fw-semibold px-3"
            >
              <Plus className="w-4 h-4" /> Add {isCustomers ? "Customer" : "Staff"}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {showForm && (
        <form onSubmit={save} className="card border-0 shadow-sm rounded-3 p-4 bg-white">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
            <h2 className="h6 fw-bold mb-0">{editId ? "Edit Account" : "Create New Account"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="btn-close" aria-label="Close" />
          </div>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Name *</label>
              <input
                required
                value={form.name || ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Email *</label>
              <input
                required
                type="email"
                disabled={Boolean(editId)}
                value={form.email || ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Mobile Number</label>
              <input
                value={form.phone || ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="form-control"
              />
            </div>
            {!isCustomers && (
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Staff ID / Card ID</label>
                <input
                  value={form.staffId || ""}
                  onChange={(e) => setForm({ ...form, staffId: e.target.value })}
                  className="form-control"
                  placeholder="Assigned card identifier"
                />
              </div>
            )}
            {!editId && (
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Password *</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={form.password || ""}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="form-control"
                />
              </div>
            )}
            <div className="col-md-3">
              <label className="form-label small fw-semibold">Status</label>
              <select
                value={form.status || "Active"}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="form-select"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold">Login Role</label>
              <select
                value={form.role || (isCustomers ? "customer" : "user")}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="form-select"
              >
                <option value="user">Staff / User</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
              <div className="form-text">Changing this changes the dashboard opened after login.</div>
            </div>
          </div>

          <div className="d-flex gap-2 mt-4">
            <button type="submit" className="btn btn-success btn-sm px-4 fw-semibold">Save</button>
            <button type="button" onClick={() => setShowForm(false)} className="btn btn-light btn-sm border px-3">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile Number</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((row) => (
                <tr key={row._id}>
                  <td>
                    <div className="d-flex align-items-center gap-2.5">
                      <span className="avatar" style={{ width: 32, height: 32, fontSize: 13 }}>
                        {row.name?.[0]?.toUpperCase()}
                      </span>
                      <span className="fw-semibold">{row.name}</span>
                    </div>
                  </td>
                  <td className="small">{row.email}</td>
                  <td className="small">{row.phone || "-"}</td>
                  <td><span className="badge text-bg-light border text-dark">{row.role}</span></td>
                  <td>
                    <span className={`badge ${row.status === "Inactive" ? "text-bg-secondary" : "text-bg-success"}`}>
                      {row.status || "Active"}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-1.5">
                      <button
                        onClick={() => openEdit(row)}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => remove(row._id)}
                        className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center text-secondary p-5">
                    No records found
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
