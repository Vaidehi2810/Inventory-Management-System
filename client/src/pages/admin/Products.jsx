import { useEffect, useState } from "react";
import Barcode from "react-barcode";
import { Edit3, Plus, Printer, Search, Trash2, Package } from "lucide-react";
import api from "../../api/axios";
import Pagination from "../../components/Pagination";

const empty = {
  name: "",
  sku: "",
  category: "",
  hsn: "",
  gstRate: 18,
  costPrice: "",
  sellPrice: "",
  quantity: "",
  minStock: 5,
  imageUrl: "",
};

const fields = [
  ["name", "Product Name", "text", true],
  ["sku", "SKU", "text", true],
  ["category", "Category", "text", true],
  ["hsn", "HSN Code", "text", true],
  ["gstRate", "GST %", "number", true],
  ["costPrice", "Cost Price (₹)", "number", true],
  ["sellPrice", "Selling Price (₹)", "number", true],
  ["quantity", "Opening Stock Qty", "number", true],
  ["minStock", "Min Stock Alert", "number", true],
  ["imageUrl", "Image URL (Optional)", "text", false],
];

const PAGE_SIZE = 8;

export default function Products() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    const { data } = await api.get("/products", { params: { search } });
    setProducts(data);
    setPage(1);
  };

  useEffect(() => {
    load();
  }, [search]);

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    setForm(empty);
    setError("");
  };

  const startEdit = (p) => {
    const f = {};
    Object.keys(empty).forEach((k) => (f[k] = p[k] ?? ""));
    setForm(f);
    setEditId(p._id);
    setShowForm(true);
    setError("");
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    const payload = {};
    Object.entries(form).forEach(([k, v]) => {
      if (v !== "" && v !== null) payload[k] = v;
    });
    ["gstRate", "costPrice", "sellPrice", "quantity", "minStock"].forEach((k) => {
      if (payload[k] !== undefined) payload[k] = Number(payload[k]);
    });
    try {
      if (editId) await api.put(`/products/${editId}`, payload);
      else await api.post("/products", payload);
      closeForm();
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const printLabel = (p) => {
    const svg = document.querySelector(`#bc-${p._id} svg`)?.outerHTML || "";
    const w = window.open("", "", "width=400,height=300");
    w.document.write(
      `<html><body style="text-align:center;font-family:sans-serif">
        <div style="font-weight:bold">${p.name}</div>
        <div>MRP ₹${p.sellPrice}</div>
        ${svg}
      </body></html>`,
    );
    w.document.close();
    w.print();
  };

  const paged = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Top Toolbar with Search moved higher up & Add Product button */}
      <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 d-flex align-items-center justify-content-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-0">Product Management</h1>
              <span className="small text-secondary">{products.length} products in catalog</span>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1 justify-content-md-end">
            <div className="input-group" style={{ maxWidth: 320 }}>
              <span className="input-group-text bg-light border-end-0">
                <Search className="w-4 h-4 text-secondary" />
              </span>
              <input
                className="form-control border-start-0"
                placeholder="Search name, SKU or barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              onClick={() => {
                setForm(empty);
                setEditId(null);
                setShowForm(true);
              }}
              className="btn btn-primary d-inline-flex align-items-center gap-1.5 fw-semibold px-3"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={save} className="card border-0 shadow-sm rounded-3 bg-white p-4 space-y-3">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
            <h2 className="h6 fw-bold mb-0">{editId ? "Edit Product" : "New Product (All Core Fields Required)"}</h2>
            <button type="button" onClick={closeForm} className="btn-close" aria-label="Close" />
          </div>
          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}
          <div className="row g-3">
            {fields.map(([key, label, type, isReq]) => (
              <div className="col-md-4" key={key}>
                <label className="form-label small fw-semibold">
                  {label} {isReq && <span className="text-danger">*</span>}
                </label>
                <input
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  step={type === "number" ? "any" : undefined}
                  required={isReq}
                  className="form-control"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <p className="small text-secondary mb-0">Barcode is generated automatically if not specified.</p>
          <div className="d-flex gap-2 pt-1">
            <button type="submit" className="btn btn-success btn-sm px-4 fw-semibold">
              {editId ? "Update Product" : "Save Product"}
            </button>
            <button type="button" onClick={closeForm} className="btn btn-light btn-sm border px-3">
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
                <th>Product</th>
                <th>SKU / Category</th>
                <th>HSN &amp; GST</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Barcode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((p) => (
                <tr key={p._id}>
                  <td className="fw-semibold">{p.name}</td>
                  <td className="small">
                    <div className="fw-medium">{p.sku || "-"}</div>
                    <div className="text-secondary">{p.category || "General"}</div>
                  </td>
                  <td className="small">
                    <div>{p.hsn || "-"}</div>
                    <div className="text-secondary">{p.gstRate}% GST</div>
                  </td>
                  <td className="fw-semibold">₹{p.sellPrice}</td>
                  <td>
                    <span className={`badge ${p.quantity <= p.minStock ? "text-bg-danger" : "text-bg-success"}`}>
                      {p.quantity}
                    </span>
                  </td>
                  <td>
                    <div id={`bc-${p._id}`}>
                      <Barcode value={p.barcode} height={28} width={1} fontSize={10} margin={2} />
                    </div>
                  </td>
                  <td className="text-nowrap">
                    <div className="d-flex align-items-center gap-1.5">
                      <button
                        onClick={() => startEdit(p)}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => printLabel(p)}
                        className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> Label
                      </button>
                      <button
                        onClick={() => remove(p._id)}
                        className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan="7" className="p-5 text-center text-secondary">
                    No products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={products.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
