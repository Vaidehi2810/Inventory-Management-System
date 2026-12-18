import { useEffect, useMemo, useState } from "react";
import { BarChart3, IndianRupee, Package, RefreshCw, ShoppingBag, TrendingUp } from "lucide-react";
import api from "../../api/axios";

const STATUS_COLORS = {
  Placed: "#3b82f6",
  Processing: "#f59e0b",
  Dispatched: "#06b6d4",
  Delivered: "#10b981",
  Cancelled: "#ef4444",
};

export default function Reports() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [ordRes, prodRes, purRes, movRes, supRes] = await Promise.all([
        api.get("/orders"),
        api.get("/products"),
        api.get("/purchases"),
        api.get("/stock/movements"),
        api.get("/suppliers"),
      ]);
      setOrders(ordRes.data || []);
      setProducts(prodRes.data || []);
      setPurchases(purRes.data || []);
      setMovements(movRes.data || []);
      setSuppliers(supRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load report metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== "Cancelled");
    const totalRevenue = validOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
    const totalPurchaseSpend = purchases.reduce((s, p) => s + (p.grandTotal || 0), 0);
    const inventoryValuation = products.reduce((s, p) => s + (p.quantity || 0) * (p.costPrice || 0), 0);
    const lowStockCount = products.filter((p) => p.quantity <= p.minStock).length;

    // Order counts by status
    const statusMap = { Placed: 0, Processing: 0, Dispatched: 0, Delivered: 0, Cancelled: 0 };
    orders.forEach((o) => {
      if (statusMap[o.status] !== undefined) statusMap[o.status] += 1;
    });

    // Monthly revenue vs purchase (last 6 months)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleString("en-IN", { month: "short" });
      months.push({ key, label, sales: 0, purchases: 0 });
    }
    const monthIndex = new Map(months.map((m, idx) => [m.key, idx]));
    validOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (monthIndex.has(key)) months[monthIndex.get(key)].sales += o.subtotal || 0;
    });
    purchases.forEach((p) => {
      const d = new Date(p.date || p.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (monthIndex.has(key)) months[monthIndex.get(key)].purchases += p.grandTotal || 0;
    });

    // Top selling products
    const productSales = new Map();
    validOrders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const cur = productSales.get(it.name) || { name: it.name, qty: 0, revenue: 0 };
        cur.qty += it.quantity || 0;
        cur.revenue += (it.quantity || 0) * (it.price || 0);
        productSales.set(it.name, cur);
      });
    });
    const topProducts = [...productSales.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    // Stock movement summary
    const stockInUnits = movements.filter((m) => m.type === "IN").reduce((s, m) => s + (m.qty || 0), 0);
    const stockOutUnits = movements.filter((m) => m.type === "OUT").reduce((s, m) => s + (m.qty || 0), 0);

    return {
      totalRevenue,
      totalPurchaseSpend,
      inventoryValuation,
      lowStockCount,
      statusMap,
      months,
      topProducts,
      stockInUnits,
      stockOutUnits,
    };
  }, [orders, products, purchases, movements]);

  const maxChartVal = Math.max(
    1,
    ...metrics.months.map((m) => Math.max(m.sales, m.purchases)),
  );
  const totalOrdersCount = Math.max(1, orders.length);

  return (
    <div className="space-y-6">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Reports &amp; Analytics</h1>
          <p className="text-secondary mb-0">
            Live MongoDB insights across sales orders, supplier purchases, and stock movements.
          </p>
        </div>
        <button onClick={load} disabled={loading} className="btn btn-outline-primary d-inline-flex align-items-center gap-2">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {/* Top KPI Cards */}
      <div className="row g-4">
        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm rounded-2xl p-4 bg-white h-100">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <p className="small text-secondary fw-semibold mb-1">Order Revenue</p>
                <h2 className="h3 fw-bold text-indigo-600 mb-0">
                  ₹{metrics.totalRevenue.toLocaleString("en-IN")}
                </h2>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 mb-0">{orders.length} total orders</p>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm rounded-2xl p-4 bg-white h-100">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <p className="small text-secondary fw-semibold mb-1">Purchase Spend</p>
                <h2 className="h3 fw-bold text-cyan-600 mb-0">
                  ₹{metrics.totalPurchaseSpend.toLocaleString("en-IN")}
                </h2>
              </div>
              <div className="p-2.5 rounded-xl bg-cyan-50 text-cyan-600">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 mb-0">
              {purchases.length} purchases · {suppliers.length} suppliers
            </p>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm rounded-2xl p-4 bg-white h-100">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <p className="small text-secondary fw-semibold mb-1">Stock Valuation</p>
                <h2 className="h3 fw-bold text-emerald-600 mb-0">
                  ₹{metrics.inventoryValuation.toLocaleString("en-IN")}
                </h2>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <IndianRupee className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 mb-0">
              {products.length} SKUs · {metrics.lowStockCount} low stock
            </p>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm rounded-2xl p-4 bg-white h-100">
            <div className="d-flex justify-content-between align-items-start">
              <div>
                <p className="small text-secondary fw-semibold mb-1">Stock Flow (In / Out)</p>
                <h2 className="h3 fw-bold text-slate-900 mb-0">
                  +{metrics.stockInUnits} / -{metrics.stockOutUnits}
                </h2>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                <Package className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 mb-0">{movements.length} ledger entries</p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="row g-4">
        {/* Monthly Sales vs Purchases Bar Chart */}
        <div className="col-xl-8">
          <div className="card border-0 shadow-sm rounded-2xl bg-white p-4 h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div>
                <h2 className="h5 fw-bold mb-1 d-flex align-items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" />
                  Monthly Sales vs. Purchases (Last 6 Months)
                </h2>
                <p className="small text-secondary mb-0">Calculated directly from live orders and purchase invoices</p>
              </div>
              <div className="d-flex gap-3 small fw-semibold">
                <span className="d-flex align-items-center gap-1.5 text-indigo-600">
                  <span className="w-3 h-3 rounded bg-indigo-600 inline-block" /> Sales
                </span>
                <span className="d-flex align-items-center gap-1.5 text-cyan-600">
                  <span className="w-3 h-3 rounded bg-cyan-500 inline-block" /> Purchases
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-3 items-end pt-4" style={{ height: 260 }}>
              {metrics.months.map((m) => {
                const salesH = Math.round((m.sales / maxChartVal) * 180);
                const purchH = Math.round((m.purchases / maxChartVal) * 180);
                return (
                  <div key={m.key} className="flex flex-col items-center justify-end h-full">
                    <div className="flex items-end gap-1.5 w-full justify-center" style={{ height: 190 }}>
                      <div
                        title={`Sales: ₹${m.sales.toLocaleString("en-IN")}`}
                        className="w-5 sm:w-7 rounded-t-lg bg-indigo-600 transition-all"
                        style={{ height: Math.max(m.sales > 0 ? 8 : 2, salesH) }}
                      />
                      <div
                        title={`Purchases: ₹${m.purchases.toLocaleString("en-IN")}`}
                        className="w-5 sm:w-7 rounded-t-lg bg-cyan-500 transition-all"
                        style={{ height: Math.max(m.purchases > 0 ? 8 : 2, purchH) }}
                      />
                    </div>
                    <div className="text-xs font-bold text-slate-700 mt-2">{m.label}</div>
                    <div className="text-[10px] text-slate-400">₹{Math.round(m.sales / 1000)}k</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Order Status Breakdown */}
        <div className="col-xl-4">
          <div className="card border-0 shadow-sm rounded-2xl bg-white p-4 h-100">
            <h2 className="h5 fw-bold mb-1">Order Status Breakdown</h2>
            <p className="small text-secondary mb-4">Distribution across fulfillment stages</p>

            <div className="space-y-3">
              {Object.entries(metrics.statusMap).map(([status, count]) => {
                const pct = Math.round((count / totalOrdersCount) * 100);
                return (
                  <div key={status}>
                    <div className="d-flex justify-content-between small fw-semibold mb-1">
                      <span>{status}</span>
                      <span className="text-slate-600">
                        {count} ({orders.length ? pct : 0}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${orders.length ? pct : 0}%`,
                          backgroundColor: STATUS_COLORS[status],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Top Selling Products & Low Stock */}
      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm rounded-2xl bg-white p-4 h-100">
            <h2 className="h5 fw-bold mb-3">Top Products by Order Revenue</h2>
            {metrics.topProducts.length ? (
              <div className="space-y-3">
                {metrics.topProducts.map((item, i) => (
                  <div key={item.name} className="d-flex align-items-center justify-content-between border-bottom pb-2.5">
                    <div className="d-flex align-items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 fw-bold small d-flex align-items-center justify-content-center">
                        #{i + 1}
                      </span>
                      <div>
                        <div className="fw-semibold text-slate-900">{item.name}</div>
                        <div className="small text-secondary">{item.qty} unit(s) ordered</div>
                      </div>
                    </div>
                    <span className="fw-bold text-indigo-600">₹{item.revenue.toLocaleString("en-IN")}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-secondary small mb-0">No product order data available yet.</p>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card border-0 shadow-sm rounded-2xl bg-white p-4 h-100">
            <h2 className="h5 fw-bold mb-3">Low Stock Inventory Watchlist</h2>
            {products.filter((p) => p.quantity <= p.minStock).length ? (
              <div className="space-y-2.5">
                {products
                  .filter((p) => p.quantity <= p.minStock)
                  .slice(0, 6)
                  .map((p) => (
                    <div key={p._id} className="d-flex justify-content-between align-items-center border-bottom pb-2.5">
                      <div>
                        <div className="fw-semibold text-slate-900">{p.name}</div>
                        <div className="small text-secondary">Min threshold: {p.minStock}</div>
                      </div>
                      <span className="badge text-bg-danger">{p.quantity} left</span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-success small mb-0">All products are above minimum stock levels.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
