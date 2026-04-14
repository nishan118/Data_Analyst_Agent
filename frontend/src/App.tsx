import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { ChartIdeasPage } from "./pages/ChartIdeasPage";
import { DashboardPage } from "./pages/DashboardPage";
import { UploadPage } from "./pages/UploadPage";

function LegacyChatRedirect() {
  const { datasetId = "" } = useParams();
  return <Navigate to={datasetId ? `/chart-ideas/${datasetId}` : "/upload"} replace />;
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/upload" replace />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/dashboard/:datasetId" element={<DashboardPage />} />
        <Route path="/chart-ideas/:datasetId" element={<ChartIdeasPage />} />
        <Route path="/chat/:datasetId" element={<LegacyChatRedirect />} />
      </Routes>
    </AppShell>
  );
}
