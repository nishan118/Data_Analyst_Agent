import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { deleteDataset, fetchDatasets } from "../api/datasets";
import { FileUpload } from "../components/FileUpload";
import { useAppStore } from "../store/appStore";
import { DatasetMeta } from "../types";

export function UploadPage() {
  const navigate = useNavigate();
  const setActiveDatasetId = useAppStore((state) => state.setActiveDatasetId);
  const removeDatasetState = useAppStore((state) => state.removeDatasetState);
  const [recentDatasets, setRecentDatasets] = useState<DatasetMeta[]>([]);
  const [deletingDatasetId, setDeletingDatasetId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadRecentDatasets() {
      try {
        const datasets = await fetchDatasets();
        if (!cancelled) {
          setRecentDatasets(datasets);
        }
      } catch {
        if (!cancelled) {
          setRecentDatasets([]);
        }
      }
    }

    void loadRecentDatasets();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDeleteDataset(
    event: React.MouseEvent<HTMLButtonElement>,
    dataset: DatasetMeta
  ) {
    event.preventDefault();
    event.stopPropagation();

    if (
      !window.confirm(
        `Delete "${dataset.name}"? This will remove the uploaded file, all sheets, dashboards, and related analysis records.`
      )
    ) {
      return;
    }

    setDeletingDatasetId(dataset.id);

    try {
      await deleteDataset(dataset.id);
      removeDatasetState(dataset.id);
      setRecentDatasets((current) => current.filter((item) => item.id !== dataset.id));
    } finally {
      setDeletingDatasetId(null);
    }
  }

  return (
    <div className="space-y-6">
      <FileUpload
        onUploadSuccess={(datasetId) => {
          setActiveDatasetId(datasetId);
          navigate(`/dashboard/${datasetId}`);
        }}
      />

      <div className="glass-card p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
              Recent Datasets
            </p>
            <h3 className="mt-2 text-2xl font-bold text-ink">
              Reopen saved datasets and explore more visuals
            </h3>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recentDatasets.length ? (
            recentDatasets.map((dataset) => (
              <Link
                key={dataset.id}
                to={`/dashboard/${dataset.id}`}
                onClick={() => setActiveDatasetId(dataset.id)}
                className="rounded-3xl border border-slate-200 bg-white/80 p-5 transition hover:-translate-y-0.5 hover:shadow-soft"
              >
                <div className="flex items-start justify-between gap-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    {dataset.fileType.toUpperCase()} / {dataset.status}
                  </p>
                  <button
                    type="button"
                    onClick={(event) => void handleDeleteDataset(event, dataset)}
                    disabled={deletingDatasetId === dataset.id}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-600 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    title={`Delete ${dataset.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-3 text-lg font-bold text-ink">{dataset.name}</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {dataset.sheetCount} sheet(s) / {dataset.rowCount.toLocaleString()} rows /{" "}
                  {dataset.columnCount.toLocaleString()} columns
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  Uploaded {new Date(dataset.createdAt).toLocaleString()}
                </p>
              </Link>
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-sm text-slate-500 md:col-span-2 xl:col-span-3">
              No datasets have been stored in the database yet. Upload a new CSV or Excel workbook
              to create the first record.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
