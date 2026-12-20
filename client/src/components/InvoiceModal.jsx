import { useEffect, useState } from "react";
import api from "../services/api";
import { downloadPdf } from "../utils/pdf";

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v12m0 0 4-4m-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17v2h14v-2" strokeLinecap="round" />
    </svg>
  );
}

export default function InvoiceModal({ path, params = {}, filename, title, onClose }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(path, { params, responseType: "blob" });
        objectUrl = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
        if (!cancelled) setUrl(objectUrl);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load PDF preview.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, paramsKey]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-stone-900">{title}</h2>
            <p className="text-xs text-stone-500">PDF preview</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadPdf(path, filename, params).catch(() => setError("Download failed. Please try again."))}
              className="btn-primary"
              disabled={loading || !!error}
            >
              <DownloadIcon />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">Download</span>
            </button>
            <button onClick={onClose} className="btn-ghost p-2" aria-label="Close preview">
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-stone-100">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-stone-500">Loading PDF…</div>
          ) : error ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm text-rose-700">{error}</div>
          ) : (
            <iframe src={url} title={title} className="h-full w-full border-0" />
          )}
        </div>
      </div>
    </div>
  );
}
