import { useState } from "react";
import * as XLSX from "xlsx";
import { Download, Upload } from "lucide-react";
import api from "../../api/axios";

const MAX_ROWS = 2000;
const required = ["name", "sku", "hsn", "gstRate", "costPrice", "sellPrice", "quantity", "minStock"];
const aliases = {
  name: ["name", "Product Name"],
  sku: ["sku", "SKU"],
  hsn: ["hsn", "HSN"],
  gstRate: ["gstRate", "gst", "GST", "GST %"],
  costPrice: ["costPrice", "Cost Price"],
  sellPrice: ["sellPrice", "Selling Price", "Price"],
  quantity: ["quantity", "Quantity", "Stock"],
  minStock: ["minStock", "Min Stock"],
  category: ["category", "Category"],
  barcode: ["barcode", "Barcode"],
  imageUrl: ["imageUrl", "Image URL"],
};

function normalizeRow(row) {
  const out = {};
  Object.entries(aliases).forEach(([key, names]) => {
    const source = names.find((name) => row[name] !== undefined && row[name] !== "");
    if (source !== undefined) out[key] = row[source];
  });
  return out;
}

export default function BulkImport() {
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = (parsed) => {
    const validation = [];
    parsed.forEach((raw, index) => {
      const row = normalizeRow(raw);
      const missing = required.filter((key) => String(row[key] ?? "").trim() === "");
      if (missing.length) validation.push({ row: index + 2, message: `Missing: ${missing.join(", ")}` });
      ["gstRate", "costPrice", "sellPrice", "quantity", "minStock"].forEach((key) => {
        if (row[key] !== undefined && (Number.isNaN(Number(row[key])) || Number(row[key]) < 0)) {
          validation.push({ row: index + 2, message: `${key} must be a non-negative number` });
        }
      });
    });
    return validation;
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    setNotice("");
    setErrors([]);
    setRows([]);
    if (!file) return;
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) {
      setErrors([{ row: "-", message: "Choose a CSV or Excel file" }]);
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const parsed = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      if (parsed.length > MAX_ROWS) {
        setErrors([{ row: "-", message: `Maximum ${MAX_ROWS} data rows allowed` }]);
        return;
      }
      setRows(parsed);
      setErrors(validate(parsed));
    } catch {
      setErrors([{ row: "-", message: "Unable to parse this file" }]);
    }
  };

  const submit = async () => {
    if (!rows.length || errors.length) return;
    setLoading(true);
    setNotice("");
    try {
      const normalized = rows.map(normalizeRow);
      const { data } = await api.post("/products/bulk-import", { rows: normalized });
      setNotice(`Processed ${data.processedCount}; inserted ${data.insertedCount}; updated ${data.updatedCount}; failed ${data.failedCount}`);
      if (data.errors?.length) setErrors(data.errors);
    } catch (err) {
      setErrors([{ row: "-", message: err.response?.data?.message || "Import failed" }]);
    } finally {
      setLoading(false);
    }
  };

  const template = () => {
    const headers = ["name", "sku", "hsn", "category", "gstRate", "costPrice", "sellPrice", "quantity", "minStock", "barcode", "imageUrl"];
    const csv = `${headers.join(",")}\n`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "product-import-template.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div><h2 className="h4 fw-bold mb-1">Bulk Product Import</h2><p className="text-secondary mb-0">CSV or Excel, maximum {MAX_ROWS} rows.</p></div>
        <button className="btn btn-outline-primary d-flex align-items-center gap-2" onClick={template}><Download size={16}/>Template</button>
      </div>
      <div className="card border-0 shadow-sm"><div className="card-body">
        <label className="form-label fw-semibold">Import file</label>
        <input className="form-control" type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} />
        {rows.length > 0 && <div className="small text-secondary mt-2">{rows.length} data rows parsed.</div>}
        {errors.length > 0 && (
          <div className="alert alert-danger mt-3 mb-0">
            {errors.slice(0, 20).map((error, index) => <div key={index}>Row {error.row}: {error.message}</div>)}
            {errors.length > 20 && <div>And {errors.length - 20} more.</div>}
          </div>
        )}
        {notice && <div className="alert alert-success mt-3 mb-0">{notice}</div>}
        <button className="btn btn-primary d-flex align-items-center gap-2 mt-3" onClick={submit} disabled={loading || !rows.length || errors.length > 0}>
          <Upload size={16}/>{loading ? "Importing..." : "Import products"}
        </button>
      </div></div>
    </div>
  );
}
