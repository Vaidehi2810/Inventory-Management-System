import { Fragment, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ClipboardList, Search } from "lucide-react";
import api from "../../api/axios";
import Pagination from "../../components/Pagination";

const PAGE_SIZE = 10;

export default function StockLedger() {
  const [rows, setRows] = useState([]);
  const [filterType, setFilterType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(1);

  const load = () => {
    api.get("/stock/movements").then((res) => setRows(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = rows.filter((m) => {
    const matchesType = filterType === "ALL" || m.type === filterType;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      `${m.product?.name || ""} ${m.product?.sku || ""} ${m.refNo || ""} ${m.refType || ""} ${m.user?.name || ""}`
        .toLowerCase()
        .includes(term);
    return matchesType && matchesSearch;
  });

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 d-flex align-items-center justify-content-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-0">Stock Ledger</h1>
              <span className="small text-secondary">{filtered.length} movement entries</span>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2 align-items-center">
            <div className="input-group input-group-sm" style={{ maxWidth: 240 }}>
              <span className="input-group-text bg-light border-end-0">
                <Search className="w-3.5 h-3.5 text-secondary" />
              </span>
              <input
                className="form-control border-start-0"
                placeholder="Filter product or ref..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {["ALL", "IN", "OUT"].map((t) => (
              <button
                key={t}
                onClick={() => {
                  setFilterType(t);
                  setPage(1);
                }}
                className={`btn btn-sm rounded-pill px-3 ${filterType === t ? "btn-primary" : "btn-light border"}`}
              >
                {t === "ALL" ? "All" : `Stock ${t}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: 36 }}></th>
                <th>Date</th>
                <th>Product</th>
                <th>Type</th>
                <th>Qty</th>
                <th>Balance</th>
                <th>Reference</th>
                <th>Updated By</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((m) => {
                const isOpen = expandedId === m._id;
                return (
                  <Fragment key={m._id}>
                    <tr
                      onClick={() => setExpandedId(isOpen ? null : m._id)}
                      style={{ cursor: "pointer" }}
                    >
                      <td className="text-secondary">
                        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </td>
                      <td className="small text-secondary">{new Date(m.createdAt).toLocaleString("en-IN")}</td>
                      <td className="fw-semibold">{m.product?.name || "-"}</td>
                      <td>
                        <span className={`badge ${m.type === "IN" ? "text-bg-success" : "text-bg-danger"}`}>
                          {m.type}
                        </span>
                      </td>
                      <td className="fw-bold">{m.type === "IN" ? `+${m.qty}` : `-${m.qty}`}</td>
                      <td className="fw-semibold">{m.balanceAfter}</td>
                      <td className="small text-secondary">{m.refNo || m.refType || "-"}</td>
                      <td className="small">{m.user?.name || "System"}</td>
                    </tr>
                    {isOpen && (
                      <tr className="table-light">
                        <td colSpan="8" className="px-4 py-3">
                          <div className="row g-2 small">
                            <div className="col-md-3">
                              <strong>Reference Type:</strong> {m.refType || "Adjustment"}
                            </div>
                            <div className="col-md-3">
                              <strong>Product SKU:</strong> {m.product?.sku || "-"}
                            </div>
                            <div className="col-md-3">
                              <strong>Barcode:</strong> {m.product?.barcode || "-"}
                            </div>
                            <div className="col-md-3">
                              <strong>Note:</strong> {m.note || "No remarks"}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="8" className="p-5 text-center text-secondary">
                    No stock movements found.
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
