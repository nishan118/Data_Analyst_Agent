import { BarChart3, Database, Lightbulb, Upload } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../store/appStore";
import { DatasetMeta } from "../types";

type SidebarProps = {
  datasetMeta: DatasetMeta | null;
  activeDatasetId: string | null;
};

const navigation = [
  { label: "Upload", icon: Upload, path: "/upload" },
  { label: "Dashboard", icon: BarChart3, path: "/dashboard" },
  { label: "Chart Ideas", icon: Lightbulb, path: "/chart-ideas" }
];

export function Sidebar({ datasetMeta, activeDatasetId }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const resetWorkspace = useAppStore((state) => state.resetWorkspace);

  function handleUploadNavigation() {
    resetWorkspace();
    navigate("/upload");
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-6">
      <div className="rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-800 to-accent p-6 text-white shadow-soft">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-white/70">AI Analytics</p>
            <h1 className="mt-1 text-xl font-extrabold">Data Analysis Agent</h1>
          </div>
        </div>
        <p className="mt-4 text-sm leading-7 text-white/80">
          Upload raw datasets, generate dashboards automatically, and discover which other charts
          your data can support next.
        </p>
      </div>

      <nav className="mt-8 space-y-2">
        {navigation.map((item) => {
          if (item.path === "/upload") {
            const isActive = location.pathname === "/upload";

            return (
              <button
                key={item.label}
                type="button"
                onClick={handleUploadNavigation}
                className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                  isActive
                    ? "bg-slate-950 text-white shadow-soft"
                    : "text-slate-500 hover:bg-white hover:text-ink"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          }

          const target = activeDatasetId ? `${item.path}/${activeDatasetId}` : "/upload";

          return (
            <NavLink
              key={item.label}
              to={target}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  isActive || location.pathname.startsWith(item.path)
                    ? "bg-slate-950 text-white shadow-soft"
                    : "text-slate-500 hover:bg-white hover:text-ink"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-8 rounded-3xl border border-slate-200 bg-white/70 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          Active Dataset
        </p>
        <p className="mt-3 text-lg font-bold text-ink">
          {datasetMeta?.name || "No dataset selected"}
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {datasetMeta
            ? `${datasetMeta.rowCount.toLocaleString()} rows / ${datasetMeta.columnCount.toLocaleString()} columns`
            : "Upload a CSV or Excel workbook to begin."}
        </p>
        <button
          type="button"
          onClick={handleUploadNavigation}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <Upload className="h-4 w-4" />
          Upload New File
        </button>
      </div>
    </div>
  );
}
