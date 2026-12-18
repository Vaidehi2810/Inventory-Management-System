import { useEffect, useRef } from "react";
import L from "leaflet";

const WAREHOUSE_COORDS = [23.0225, 72.5714];

const CITY_OFFSETS = {
  ahmedabad: [23.0485, 72.525],
  gandhinagar: [23.2156, 72.6369],
  surat: [21.1702, 72.8311],
  vadodara: [22.3072, 73.1812],
  mumbai: [19.076, 72.8777],
  delhi: [28.6139, 77.209],
};

function getCustomerCoords(order) {
  if (typeof order?.shippingAddress?.lat === "number" && typeof order?.shippingAddress?.lng === "number") {
    return [order.shippingAddress.lat, order.shippingAddress.lng];
  }
  const city = (order?.shippingAddress?.city || "").trim().toLowerCase();
  if (CITY_OFFSETS[city]) return CITY_OFFSETS[city];

  const seed = String(order?.orderNo || "1")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const dLat = ((seed % 7) - 3) * 0.012 + 0.025;
  const dLng = (((seed * 3) % 7) - 3) * 0.014 - 0.02;
  return [WAREHOUSE_COORDS[0] + dLat, WAREHOUSE_COORDS[1] + dLng];
}

function makeBadgeIcon(label, bg) {
  return L.divIcon({
    className: "custom-map-pin",
    html: `<div style="background:${bg};color:#fff;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,.35);border:2px solid #fff;">${label}</div>`,
    iconSize: [140, 28],
    iconAnchor: [70, 14],
  });
}

export default function CustomerTrackingMap({ order }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !order) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const destCoords = getCustomerCoords(order);
    const progress =
      order.status === "Delivered"
        ? 1
        : order.status === "Dispatched"
          ? 0.65
          : order.status === "Processing"
            ? 0.18
            : 0;

    const riderCoords = [
      WAREHOUSE_COORDS[0] + (destCoords[0] - WAREHOUSE_COORDS[0]) * progress,
      WAREHOUSE_COORDS[1] + (destCoords[1] - WAREHOUSE_COORDS[1]) * progress,
    ];

    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    L.polyline([WAREHOUSE_COORDS, destCoords], {
      color: "#94a3b8",
      weight: 4,
      dashArray: "8, 8",
    }).addTo(map);

    if (progress > 0) {
      L.polyline([WAREHOUSE_COORDS, riderCoords], {
        color: "#4f46e5",
        weight: 5,
      }).addTo(map);
    }

    L.marker(WAREHOUSE_COORDS, {
      icon: makeBadgeIcon("Warehouse Hub", "#0f172a"),
    })
      .addTo(map)
      .bindPopup("<b>Central Dispatch Hub</b><br/>Order packing &amp; dispatch center");

    L.marker(destCoords, {
      icon: makeBadgeIcon("Delivery Address", "#059669"),
    })
      .addTo(map)
      .bindPopup(
        `<b>Destination</b><br/>${order.shippingAddress?.address || "Customer Address"}`,
      );

    if (order.status !== "Cancelled" && progress > 0 && progress < 1) {
      const riderName = order.deliveryBoy?.name || "Driver";
      const vehicle = order.deliveryBoy?.vehicleNo ? ` · ${order.deliveryBoy.vehicleNo}` : "";
      L.marker(riderCoords, {
        icon: makeBadgeIcon(`${riderName}${vehicle}`, "#0891b2"),
      })
        .addTo(map)
        .bindPopup(
          `<b>${riderName}</b><br/>${order.deliveryBoy?.phone || "En route"}${vehicle}<br/>Status: ${order.status}`,
        )
        .openPopup();
    }

    const bounds = L.latLngBounds([WAREHOUSE_COORDS, destCoords, riderCoords]);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [order]);

  if (!order) return null;

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-4 py-3 bg-light border-bottom">
        <div>
          <p className="small fw-bold text-uppercase text-secondary mb-0">Live Order Tracking Map</p>
          <p className="small text-secondary mb-0">
            {order.status === "Delivered"
              ? "Delivered to destination"
              : order.status === "Dispatched"
                ? `In transit · ${order.deliveryBoy?.name || "Driver"} (${order.deliveryBoy?.vehicleNo || "Vehicle"})`
                : order.status === "Processing"
                  ? "Preparing at Central Dispatch Hub"
                  : order.status === "Cancelled"
                    ? "Delivery route cancelled"
                    : "Awaiting warehouse processing"}
          </p>
        </div>
        <div className="d-flex align-items-center gap-3 small fw-semibold">
          <span className="d-flex align-items-center gap-1.5 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" /> Hub
          </span>
          <span className="d-flex align-items-center gap-1.5 text-cyan-700">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-600 inline-block" /> Rider
          </span>
          <span className="d-flex align-items-center gap-1.5 text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Destination
          </span>
        </div>
      </div>
      <div ref={containerRef} style={{ height: 320, width: "100%" }} />
    </div>
  );
}
