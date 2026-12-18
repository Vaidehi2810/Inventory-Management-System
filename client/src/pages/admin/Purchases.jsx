import { useEffect, useState } from "react";
import { Plus, ShoppingBag, Trash2, Barcode as BarcodeIcon } from "lucide-react";
import api from "../../api/axios";
import Pagination from "../../components/Pagination";

const r2 = (n) => Math.round(n * 100) / 100;
const PAGE_SIZE = 8;

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [creating, setCreating] = useState(false);
  const [supplier, setSupplier] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [items, setItems] = useState([]);
  const [scan, setScan] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = async () => {
    const [purRes, supRes, prodRes] = await Promise.all([
      api.get("/purchases"),
      api.get("/suppliers"),
      api.get("/products"),
    ]);
    setPurchases(purRes.data);
    setSuppliers(supRes.data);
    setProducts(prodRes.data);
  };

  useEffect(() => {
    load();
  }, []);

  const addProduct = (p) => {
    setItems((prev) => {
      const found = prev.find((i) => i.product === p._id);
      if (found)
        return prev.map((i) =>
          i.product === p._id ? { ...i, qty: Number(i.qty) + 1 } : i,
        );
      return [
        ...prev,
        {
          product: p._id,
          name: p.name,
          qty: 1,
          costPrice: p.costPrice || 0,
          gstRate: p.gstRate ?? 18,
        },
      ];
    });
  };

  const onScan = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.get(`/products/barcode/${scan.trim()}`);
      addProduct(data);
      setScan("");
    } catch {
      setError("No product found for this barcode");
    }
  };

  const updateItem = (id, key, value) =>
    setItems(items.map((i) => (i.product === id ? { ...i, [key]: value } : i)));

  const subtotal = r2(items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.costPrice || 0), 0));
  const gstTotal = r2(
    items.reduce((s, i) => s + (Number(i.qty || 0) * Number(i.costPrice || 0) * Number(i.gstRate || 0)) / 100, 0),
  );

  const reset = () => {
    setCreating(false);
    setSupplier("");
    setInvoiceNo("");
    setItems([]);
    setScan("");
    setError("");
  };

  const submit = async () => {
    setError("");
    if (!supplier) return setError("Select a supplier");
    if (items.length === 0) return setError("Add at least one product");
    try {
      await api.post("/purchases", {
        supplier,
        invoiceNo,
        items: items.map(({ product, qty, costPrice }) => ({
          product,
          qty: Number(qty),
          costPrice: Number(costPrice),
        })),
      });
      reset();
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save purchase");
    }
  };

  const totalSpend = purchases.reduce((sum, p) => sum + (p.grandTotal || 0), 0);
  const paged = purchases.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 d-flex align-items-center justify-content-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-0">Purchase Management</h1>
              <span className="small text-secondary">
                {purchases.length} invoices · ₹{totalSpend.toLocaleString("en-IN")} total spend
              </span>
            </div>
          </div>
          {!creating && (
            <button
              onClick={() => setCreating(true)}
              className="btn btn-primary d-inline-flex align-items-center gap-1.5 fw-semibold px-3"
            >
              <Plus className="w-4 h-4" /> New Purchase
            </button>
          )}
        </div>
      </div>

      {creating && (
        <div className="card border-0 shadow-sm rounded-3 bg-white p-4 space-y-4">
          <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
            <h2 className="h6 fw-bold mb-0">Record Supplier Purchase (Auto Stock In)</h2>
            <button type="button" onClick={reset} className="btn-close" aria-label="Close" />
          </div>

          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Supplier *</label>
              <select
                className="form-select"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Supplier Invoice No.</label>
              <input
                className="form-control"
                placeholder="e.g. SUP-2026-001"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold d-flex align-items-center gap-1">
                <BarcodeIcon className="w-3.5 h-3.5" /> Scan Barcode (press Enter)
              </label>
              <input
                autoFocus
                className="form-control"
                placeholder="Focus here and scan barcode..."
                value={scan}
                onChange={(e) => setScan(e.target.value)}
                onKeyDown={onScan}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Or Choose Product</label>
              <select
                className="form-select"
                value=""
                onChange={(e) => {
                  const p = products.find((x) => x._id === e.target.value);
                  if (p) addProduct(p);
                }}
              >
                <option value="">Add product to invoice...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} (Stock: {p.quantity})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-responsive border rounded-3">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Product</th>
                  <th style={{ width: 110 }}>Qty</th>
                  <th style={{ width: 130 }}>Cost Price</th>
                  <th>GST</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => {
                  const taxable = Number(i.qty || 0) * Number(i.costPrice || 0);
                  return (
                    <tr key={i.product}>
                      <td className="fw-medium">{i.name}</td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          className="form-control form-control-sm"
                          value={i.qty}
                          onChange={(e) => updateItem(i.product, "qty", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          className="form-control form-control-sm"
                          value={i.costPrice}
                          onChange={(e) => updateItem(i.product, "costPrice", e.target.value)}
                        />
                      </td>
                      <td className="small">{i.gstRate}%</td>
                      <td className="fw-semibold">₹{r2(taxable + (taxable * i.gstRate) / 100)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setItems(items.filter((x) => x.product !== i.product))}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {items.length === 0 && (
                  <tr>
                    <td colSpan="6" className="p-4 text-center text-secondary">
                      Scan a barcode or select products above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="d-flex flex-wrap justify-content-between align-items-center bg-light p-3 rounded-3">
            <div className="d-flex gap-2">
              <button type="button" onClick={submit} className="btn btn-success btn-sm px-4 fw-semibold">
                Save Purchase
              </button>
              <button type="button" onClick={reset} className="btn btn-light btn-sm border px-3">
                Cancel
              </button>
            </div>
            <div className="text-end small">
              <div>Subtotal: <strong>₹{subtotal}</strong> · GST: <strong>₹{gstTotal}</strong></div>
              <div className="h5 fw-bold text-primary mb-0 mt-1">Grand Total: ₹{r2(subtotal + gstTotal)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Purchase No.</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Invoice No.</th>
                <th>Items</th>
                <th>Grand Total</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((p) => (
                <tr key={p._id}>
                  <td className="fw-bold text-primary">{p.purchaseNo}</td>
                  <td className="small">{new Date(p.date).toLocaleDateString("en-IN")}</td>
                  <td className="fw-medium">{p.supplier?.name || "-"}</td>
                  <td className="small text-secondary">{p.invoiceNo || "-"}</td>
                  <td><span className="badge text-bg-light border">{p.items.length} item(s)</span></td>
                  <td className="fw-bold">₹{p.grandTotal}</td>
                </tr>
              ))}
              {purchases.length === 0 && (
                <tr>
                  <td colSpan="6" className="p-5 text-center text-secondary">
                    No purchases yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={purchases.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
