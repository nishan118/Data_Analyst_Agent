import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { deleteDataset, deleteSheet, fetchDashboard } from "../api/datasets";
import { Dashboard } from "../components/Dashboard";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { useAppStore } from "../store/appStore";
import { SheetMeta } from "../types";

export function DashboardPage() {
  const { datasetId = "" } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [deletingDataset, setDeletingDataset] = useState(false);
  const [deletingSheetKey, setDeletingSheetKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const activeSheet = useAppStore((state) => state.activeSheet);
  const dashboard = useAppStore((state) => state.dashboard);
  const setActiveDatasetId = useAppStore((state) => state.setActiveDatasetId);
  const setDatasetMeta = useAppStore((state) => state.setDatasetMeta);
  const setDashboard = useAppStore((state) => state.setDashboard);
  const setActiveSheet = useAppStore((state) => state.setActiveSheet);
  const removeDatasetState = useAppStore((state) => state.removeDatasetState);

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const data = await fetchDashboard(datasetId, activeSheet || undefined);
        if (cancelled) {
          return;
        }

        setActiveDatasetId(datasetId);
        setDatasetMeta(data.dataset);
        setDashboard(data);
        setActiveSheet(data.activeSheet.name);
      } catch (loadError) {
        if (!cancelled) {
          setError("Unable to load the dashboard right now. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [datasetId, activeSheet, setActiveDatasetId, setActiveSheet, setDashboard, setDatasetMeta]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-32" lines={4} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <LoadingSkeleton key={index} className="h-36" lines={3} />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <LoadingSkeleton key={index} className="h-[360px]" lines={5} />
          ))}
        </div>
      </div>
    );
  }

  if (!dashboard || error) {
    return (
      <div className="glass-card p-8">
        <h2 className="text-2xl font-bold text-ink">Dashboard Unavailable</h2>
        <p className="mt-3 text-slate-600">{error || "No dashboard data is available yet."}</p>
      </div>
    );
  }

  const currentDashboard = dashboard;

  async function handleDeleteSheet(sheet: SheetMeta) {
    const deletingLastSheet = currentDashboard.dataset.sheetCount === 1;
    const confirmationMessage = deletingLastSheet
      ? `Delete "${sheet.name}"? This is the last remaining sheet, so the whole dataset will be removed.`
      : `Delete "${sheet.name}" from this dataset?`;

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    setDeletingSheetKey(sheet.key);
    setError("");

    try {
      const result = await deleteSheet(datasetId, sheet.key);

      if (result.datasetDeleted) {
        removeDatasetState(datasetId);
        navigate("/upload");
        return;
      }

      setLoading(true);
      const nextDashboard = await fetchDashboard(datasetId, result.dataset?.activeSheet);
      setActiveDatasetId(datasetId);
      setDatasetMeta(nextDashboard.dataset);
      setDashboard(nextDashboard);
      setActiveSheet(nextDashboard.activeSheet.name);
    } catch (deleteError) {
      setError("Unable to delete that sheet right now. Please try again.");
    } finally {
      setDeletingSheetKey(null);
      setLoading(false);
    }
  }

  async function handleDeleteDataset() {
    if (
      !window.confirm(
        `Delete "${currentDashboard.dataset.name}"? This will remove the uploaded file, all sheets, dashboards, and related analysis records.`
      )
    ) {
      return;
    }

    setDeletingDataset(true);
    setError("");

    try {
      await deleteDataset(datasetId);
      removeDatasetState(datasetId);
      navigate("/upload");
    } catch (deleteError) {
      setError("Unable to delete that dataset right now. Please try again.");
      setDeletingDataset(false);
    }
  }

  async function handleRefresh() {
    if (!datasetId) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await fetchDashboard(datasetId, activeSheet || undefined, true);
      setActiveDatasetId(datasetId);
      setDatasetMeta(data.dataset);
      setDashboard(data);
      setActiveSheet(data.activeSheet.name);
    } catch (refreshError) {
      setError("Unable to refresh the dashboard right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dashboard
      datasetId={datasetId}
      dashboard={currentDashboard}
      onRefresh={handleRefresh}
      onSheetChange={setActiveSheet}
      onDeleteSheet={handleDeleteSheet}
      onDeleteDataset={handleDeleteDataset}
      deletingSheetKey={deletingSheetKey}
      deletingDataset={deletingDataset}
    />
  );
}
