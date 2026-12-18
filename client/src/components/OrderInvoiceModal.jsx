import Barcode from "react-barcode";
import { Printer, X, Truck, MapPin, User } from "lucide-react";

export default function OrderInvoiceModal({ order, onClose }) {
  if (!order) return null;

  const invoiceNo = order.invoiceNo || `INV-${String(order.orderNo || "").replace("ORD-", "")}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200">
        <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom sticky-top bg-white">
          <div>
            <h3 className="h5 fw-bold mb-0">Tax Invoice &amp; Dispatch Details</h3>
            <small className="text-secondary">
              {invoiceNo} · Order {order.orderNo}
            </small>
          </div>
          <div className="d-flex gap-2">
            <button type="button" onClick={handlePrint} className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1">
              <Printer className="w-4 h-4" /> Print Invoice
            </button>
            <button type="button" onClick={onClose} className="btn btn-sm btn-outline-secondary" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Customer, Rider & Order Metadata */}
          <div className="row g-3">
            <div className="col-md-4">
              <div className="border rounded-3 p-3 h-100 bg-light">
                <div className="small fw-bold text-uppercase text-secondary mb-2 d-flex align-items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Customer Details
                </div>
                <div className="fw-bold">{order.customer?.name || "Customer"}</div>
                <div className="small text-secondary">{order.customer?.email || "-"}</div>
                <div className="small text-secondary">{order.customer?.phone || order.shippingAddress?.phone || "-"}</div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="border rounded-3 p-3 h-100 bg-light">
                <div className="small fw-bold text-uppercase text-secondary mb-2 d-flex align-items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Delivery Address
                </div>
                <div className="small fw-semibold">{order.shippingAddress?.address || "Standard Address"}</div>
                <div className="small text-secondary">
                  {[order.shippingAddress?.city, order.shippingAddress?.pincode].filter(Boolean).join(" - ") || "-"}
                </div>
                <div className="small text-secondary mt-1">
                  Date: {new Date(order.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="border rounded-3 p-3 h-100 bg-light">
                <div className="small fw-bold text-uppercase text-secondary mb-2 d-flex align-items-center gap-1">
                  <Truck className="w-3.5 h-3.5" /> Rider &amp; Dispatch Details
                </div>
                {order.deliveryBoy?.name ? (
                  <>
                    <div className="fw-bold">{order.deliveryBoy.name}</div>
                    <div className="small text-secondary">Mobile: {order.deliveryBoy.phone || "-"}</div>
                    <div className="small text-secondary">Vehicle: {order.deliveryBoy.vehicleNo || "-"}</div>
                    {order.dispatchNo && <div className="small text-primary fw-semibold mt-1">{order.dispatchNo}</div>}
                  </>
                ) : (
                  <div className="small text-secondary">Pending dispatch assignment</div>
                )}
              </div>
            </div>
          </div>

          {/* Product Details + Barcode Table */}
          <div className="border rounded-3 overflow-hidden">
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Product Details</th>
                    <th>SKU / HSN</th>
                    <th>Barcode</th>
                    <th className="text-center">Qty</th>
                    <th className="text-end">Price</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items || []).map((item, idx) => {
                    const code = item.barcode || item.product?.barcode || item.sku || order.orderNo;
                    const sku = item.sku || item.product?.sku || "-";
                    const hsn = item.hsn || item.product?.hsn || "-";
                    const gst = item.gstRate ?? item.product?.gstRate ?? 18;
                    return (
                      <tr key={idx}>
                        <td>
                          <div className="fw-bold">{item.name}</div>
                          <div className="small text-secondary">GST: {gst}%</div>
                        </td>
                        <td className="small">
                          <div>SKU: {sku}</div>
                          <div className="text-secondary">HSN: {hsn}</div>
                        </td>
                        <td>
                          <div className="d-inline-block bg-white p-1 border rounded">
                            <Barcode value={String(code)} height={28} width={1.1} fontSize={10} margin={2} />
                          </div>
                        </td>
                        <td className="text-center fw-semibold">{item.quantity}</td>
                        <td className="text-end">₹{item.price}</td>
                        <td className="text-end fw-bold">₹{item.price * item.quantity}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="d-flex flex-wrap justify-content-between align-items-center bg-light border rounded-3 p-3">
            <div className="small text-secondary">
              Status: <span className="badge text-bg-primary">{order.status}</span>
              {order.returnInfo?.status && order.returnInfo.status !== "None" && (
                <span className="badge text-bg-warning ms-2">Return: {order.returnInfo.status}</span>
              )}
            </div>
            <div className="text-end">
              <div className="small text-secondary">Total Payable</div>
              <div className="h4 fw-bold text-primary mb-0">₹{order.subtotal}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
