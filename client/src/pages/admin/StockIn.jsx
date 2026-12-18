import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, PackagePlus } from "lucide-react";
import api from "../../api/axios";

export default function StockIn() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("IN");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    const [prodRes, movRes] = await Promise.all([
      api.get("/products"),
      api.get("/stock/movements", { params: { type: "IN" } }),
    ]);
    setProducts(prodRes.data);
    setMovements(movRes.data);
  };

  useEffect(() => {
    load().catch(() => setError("Unable to load stock data"));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const amount = Number(qty);
    if (!productId || !Number.isInteger(amount) || amount < 1) {
      return setError("Select a product and enter a valid positive quantity.");
    }
    try {
      await api.post("/stock/adjust", { product: productId, type, qty: amount, note });
      setQty("");
      setNote("");
      setNotice(`Stock ${type === "IN" ? "In" : "Out"} recorded successfully.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update stock");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h3 fw-bold mb-1">Stock In Management</h1>
        <p className="text-secondary mb-0">Add incoming inventory directly and review recent Stock In entries.</p>
      </div>

      <div className="row g-4">
        <div className="col-lg-5">
          <form onSubmit={submit} className="card border-0 shadow-sm rounded-2xl bg-white p-4 space-y-4">
            <div className="d-flex align-items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 d-flex align-items-center justify-content-center">
                <PackagePlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="h6 fw-bold mb-0">Record Stock Adjustment</h2>
                <small className="text-secondary">Updates MongoDB inventory &amp; ledger immediately</small>
              </div>
            </div>

            {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}
            {notice && <div className="alert alert-success py-2 small mb-0">{notice}</div>}

            <div>
              <label className="form-label small fw-semibold">Operation Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType("IN")}
                  className={`btn btn-sm py-2.5 fw-semibold d-flex align-items-center justify-content-center gap-1.5 ${
                    type === "IN" ? "btn-success" : "btn-outline-secondary"
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" /> Stock In
                </button>
                <button
                  type="button"
                  onClick={() => setType("OUT")}
                  className={`btn btn-sm py-2.5 fw-semibold d-flex align-items-center justify-content-center gap-1.5 ${
                    type === "OUT" ? "btn-danger" : "btn-outline-secondary"
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" /> Stock Out
                </button>
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold">Product <span className="text-danger">*</span></label>
              <select
                required
                className="form-select"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                <option value="">Choose a product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} (Current: {p.quantity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label small fw-semibold">Quantity <span className="text-danger">*</span></label>
              <input
                type="number"
                min="1"
                required
                placeholder="Enter quantity"
                className="form-control"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label small fw-semibold">Reference / Note</label>
              <input
                type="text"
                placeholder="e.g. Opening stock, restock batch #42"
                className="form-control"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary w-100 py-2.5 fw-semibold">
              {type === "IN" ? "Add Stock In" : "Record Stock Out"}
            </button>
          </form>
        </div>

        <div className="col-lg-7">
          <div className="card admin-panel border-0 shadow-sm bg-white">
            <div className="card-header bg-white border-0 pt-4 px-4">
              <h2 className="h6 fw-bold mb-0">Recent Stock In History</h2>
            </div>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Balance</th>
                    <th>Ref / Note</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.slice(0, 15).map((m) => (
                    <tr key={m._id}>
                      <td className="small text-secondary">{new Date(m.createdAt).toLocaleString("en-IN")}</td>
                      <td className="fw-medium">{m.product?.name || "-"}</td>
                      <td>
                        <span className="badge text-bg-success">+{m.qty}</span>
                      </td>
                      <td className="fw-semibold">{m.balanceAfter}</td>
                      <td className="small text-secondary">
                        {m.refNo || m.refType}
                        {m.note ? ` · ${m.note}` : ""}
                      </td>
                    </tr>
                  ))}
                  {!movements.length && (
                    <tr>
                      <td colSpan="5" className="text-center text-secondary p-4">No Stock In entries recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
