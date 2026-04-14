import { ChangeEvent, DragEvent, useMemo, useState } from "react";
import axios from "axios";
import { LoaderCircle, UploadCloud } from "lucide-react";
import { uploadDataset } from "../api/datasets";

type FileUploadProps = {
  onUploadSuccess: (datasetId: string) => void;
};

export function FileUpload({ onUploadSuccess }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  const helperText = useMemo(
    () => "Supports CSV and Excel uploads, including multi-sheet workbooks.",
    []
  );

  async function processFile(file?: File) {
    if (!file) {
      return;
    }

    setFileName(file.name);
    setError("");
    setUploading(true);
    setProgress(0);

    try {
      const response = await uploadDataset(file, setProgress);
      onUploadSuccess(response.datasetId);
    } catch (uploadError) {
      const message = axios.isAxiosError(uploadError)
        ? uploadError.response?.data?.message || uploadError.message
        : "Upload failed. Please check the file format and try again.";
      setError(message);
    } finally {
      setUploading(false);
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    void processFile(event.target.files?.[0]);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void processFile(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="glass-card overflow-hidden">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative min-h-[360px] p-8 transition-all ${
          isDragging ? "bg-blue-50" : "bg-white/40"
        }`}
      >
        <div className="absolute inset-5 rounded-[28px] border-2 border-dashed border-slate-200" />
        <div className="relative flex h-full flex-col justify-between">
          <div>
            <span className="inline-flex rounded-full bg-slate-100 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
              Smart Upload
            </span>
            <h2 className="mt-6 max-w-xl text-4xl font-extrabold tracking-tight text-ink">
              Drop raw files in and turn them into dashboards, charts, and AI insights.
            </h2>
            <p className="mt-4 max-w-lg text-base leading-8 text-slate-600">{helperText}</p>
          </div>

          <div className="mt-10 w-full max-w-xl">
            <label className="inline-flex cursor-pointer items-center gap-3 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
              <UploadCloud className="h-4 w-4" />
              Choose File
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={handleInput}
              />
            </label>

            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-mint transition-all duration-300"
                style={{ width: `${uploading ? progress : 0}%` }}
              />
            </div>

            <div className="mt-4 space-y-2">
              <p className="text-sm font-semibold text-slate-700">
                {fileName || "No file selected yet"}
              </p>

              {uploading ? (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Parsing workbook, cleaning data, and preparing the dashboard.
                  <span className="font-semibold text-slate-900">{progress}%</span>
                </div>
              ) : error ? (
                <p className="text-sm text-rose-500">{error}</p>
              ) : (
                <p className="text-sm text-slate-500">
                  Drag and drop a CSV or Excel workbook, or choose a file to begin.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
