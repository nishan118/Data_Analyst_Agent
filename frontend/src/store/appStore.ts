import { create } from "zustand";
import { ChatThreadMessage, DashboardPayload, DatasetMeta } from "../types";

type AppState = {
  datasetMeta: DatasetMeta | null;
  dashboard: DashboardPayload | null;
  activeDatasetId: string | null;
  activeSheet: string | null;
  chatThreads: Record<string, ChatThreadMessage[]>;
  setDatasetMeta: (dataset: DatasetMeta | null) => void;
  setDashboard: (dashboard: DashboardPayload | null) => void;
  setActiveDatasetId: (datasetId: string | null) => void;
  setActiveSheet: (sheet: string | null) => void;
  setChatThread: (datasetId: string, messages: ChatThreadMessage[]) => void;
  appendChatMessage: (datasetId: string, message: ChatThreadMessage) => void;
  resetWorkspace: () => void;
  removeDatasetState: (datasetId: string) => void;
};

export const useAppStore = create<AppState>((set) => ({
  datasetMeta: null,
  dashboard: null,
  activeDatasetId: null,
  activeSheet: null,
  chatThreads: {},
  setDatasetMeta: (datasetMeta) => set({ datasetMeta }),
  setDashboard: (dashboard) => set({ dashboard }),
  setActiveDatasetId: (activeDatasetId) => set({ activeDatasetId }),
  setActiveSheet: (activeSheet) => set({ activeSheet }),
  setChatThread: (datasetId, messages) =>
    set((state) => ({
      chatThreads: {
        ...state.chatThreads,
        [datasetId]: messages
      }
    })),
  appendChatMessage: (datasetId, message) =>
    set((state) => ({
      chatThreads: {
        ...state.chatThreads,
        [datasetId]: [...(state.chatThreads[datasetId] || []), message]
      }
    })),
  resetWorkspace: () =>
    set({
      datasetMeta: null,
      dashboard: null,
      activeDatasetId: null,
      activeSheet: null
    }),
  removeDatasetState: (datasetId) =>
    set((state) => {
      const nextThreads = Object.fromEntries(
        Object.entries(state.chatThreads).filter(([key]) => !key.startsWith(`${datasetId}::`))
      );

      if (state.activeDatasetId === datasetId) {
        return {
          datasetMeta: null,
          dashboard: null,
          activeDatasetId: null,
          activeSheet: null,
          chatThreads: nextThreads
        };
      }

      return {
        chatThreads: nextThreads
      };
    })
}));
