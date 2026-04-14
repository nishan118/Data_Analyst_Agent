import { PropsWithChildren } from "react";
import { useAppStore } from "../store/appStore";
import { Sidebar } from "../components/Sidebar";

export function AppShell({ children }: PropsWithChildren) {
  const datasetMeta = useAppStore((state) => state.datasetMeta);
  const activeDatasetId = useAppStore((state) => state.activeDatasetId);

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-4 lg:flex-row lg:px-6">
        <aside className="glass-card overflow-hidden lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:w-80 lg:flex-shrink-0">
          <Sidebar datasetMeta={datasetMeta} activeDatasetId={activeDatasetId} />
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
