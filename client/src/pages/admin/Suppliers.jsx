import { useEffect, useState } from "react";
import { Building2, Edit3, Plus, Search, Trash2 } from "lucide-react";
import api from "../../api/axios";
import Pagination from "../../components/Pagination";

const empty = {
  name: "",
  gstin: "",
  state: "",
  phone: "",
  email: "",
  address: "",
};
const fields = [
  ["name", "Supplier Name", true],
  ["gstin", "GSTIN", false],
  ["state", "State", false],
  ["phone", "Phone", false],
  ["email", "Email", false],
  ["address", "Address", false],
];

const PAGE_SIZE = 8;

export default function Suppliers() {
  const [list, setList] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  const load = async () => setList((await api.get("/suppliers")).data);
  useEffect(() => {
    load();
  }, []);

  const close = () => {
    setShow(false);
    setEditId(null);
    setForm(empty);
    setError("");
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    const gstin = form.gstin.trim().toUpperCase();
    if (
      gstin &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)
    ) {
      return setError("Invalid GSTIN format (15 characters)");
    }
    try {
      const payload = { ...form, gstin };
      if (editId) await api.put(`/suppliers/${editId}`, payload);
      else await api.post("/suppliers", payload);
      close();
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (s) => {
    const f = {};
    Object.keys(empty).forEach((k) => (f[k] = s[k] ?? ""));
    setForm(f);
    setEditId(s._id);
    setShow(true);
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this supplier?")) return;
    await api.delete(`/suppliers/${id}`);
    load();
  };

  const filtered = list.filter((s) =>
    `${s.name} ${s.gstin || ""} ${s.state || ""} ${s.phone || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 d-flex align-items-center justify-content-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-0">Supplier Management</h1>
              <span className="small text-secondary">{list.length} registered suppliers</span>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="input-group" style={{ maxWidth: 280 }}>
              <span className="input-group-text bg-light border-end-0">
                <Search className="w-4 h-4 text-secondary" />
              </span>
              <input
                className="form-control border-start-0"
                placeholder="Search suppliers..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <button
              onClick={() => setShow(true)}
              className="btn btn-primary d-inline-flex align-items-center gap-1.5 fw-semibold px-3"
            >
              <Plus className="w-4 h-4" /> Add Supplier
            </button>
          </div>
        </div>
      </div>

      {show && (
        <form onSubmit={save} className="card border-0 shadow-sm rounded-3 bg-white p-4 space-y-3">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
            <h2 className="h6 fw-bold mb-0">{editId ? "Edit Supplier" : "New Supplier"}</h2>
            <button type="button" onClick={close} className="btn-close" aria-label="Close" />
          </div>
          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}
          <div className="row g-3">
            {fields.map(([k, label, isReq]) => (
              <div className="col-md-4" key={k}>
                <label className="form-label small fw-semibold">
                  {label} {isReq && <span className="text-danger">*</span>}
                </label>
                <input
                  required={isReq}
                  className="form-control"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="d-flex gap-2 pt-1">
            <button type="submit" className="btn btn-success btn-sm px-4 fw-semibold">Save</button>
            <button type="button" onClick={close} className="btn btn-light btn-sm border px-3">Cancel</button>
          </div>
        </form>
      )}

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>GSTIN</th>
                <th>State</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((s) => (
                <tr key={s._id}>
                  <td className="fw-semibold">{s.name}</td>
                  <td className="small">{s.gstin || "-"}</td>
                  <td className="small">{s.state || "-"}</td>
                  <td className="small">{s.phone || "-"}</td>
                  <td className="small text-secondary">{s.email || "-"}</td>
                  <td>
                    <div className="d-flex align-items-center gap-1.5">
                      <button
                        onClick={() => edit(s)}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => remove(s._id)}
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
                  <td colSpan="6" className="p-5 text-center text-secondary">
                    No suppliers found.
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
