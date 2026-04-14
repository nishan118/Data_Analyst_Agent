import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { fetchChatHistory, fetchDashboard, fetchDataset, sendChatMessage } from "../api/datasets";
import { ChatInterface } from "../components/ChatInterface";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { useAppStore } from "../store/appStore";
import { ChatThreadMessage, PersistedChatMessage } from "../types";

type ChatNavigationState = {
  pendingQuestion?: string;
  pendingSheet?: string;
} | null;

function mapPersistedHistoryToThread(messages: PersistedChatMessage[]) {
  return messages.map((item, index) => ({
    id: `${item.createdAt}_${index}`,
    role: item.role,
    content: item.content,
    answer:
      item.role === "assistant" && item.answerType
        ? {
            answerType: item.answerType,
            message: item.content,
            table: item.table,
            chart: item.chart
          }
        : undefined
  })) as ChatThreadMessage[];
}

export function ChatPage() {
  const { datasetId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const datasetMeta = useAppStore((state) => state.datasetMeta);
  const dashboard = useAppStore((state) => state.dashboard);
  const activeSheet = useAppStore((state) => state.activeSheet);
  const chatThreads = useAppStore((state) => state.chatThreads);
  const setActiveDatasetId = useAppStore((state) => state.setActiveDatasetId);
  const setActiveSheet = useAppStore((state) => state.setActiveSheet);
  const setDatasetMeta = useAppStore((state) => state.setDatasetMeta);
  const setDashboard = useAppStore((state) => state.setDashboard);
  const setChatThread = useAppStore((state) => state.setChatThread);
  const appendChatMessage = useAppStore((state) => state.appendChatMessage);
  const threadKey = `${datasetId}::${activeSheet || "default"}`;
  const navigationState = location.state as ChatNavigationState;

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    let cancelled = false;

    async function bootstrap() {
      setLoading(true);
      setError("");

      try {
        const [dataset, dashboardPayload] = await Promise.all([
          fetchDataset(datasetId),
          fetchDashboard(datasetId, activeSheet || undefined)
        ]);

        const historyResponse = await fetchChatHistory(
          datasetId,
          dashboardPayload.activeSheet.name
        ).catch(() => ({ history: [] }));

        if (cancelled) {
          return;
        }

        setActiveDatasetId(datasetId);
        setDatasetMeta(dataset);
        setDashboard(dashboardPayload);
        setActiveSheet(dashboardPayload.activeSheet.name);
        setChatThread(
          `${datasetId}::${dashboardPayload.activeSheet.name}`,
          mapPersistedHistoryToThread(historyResponse.history)
        );
      } catch (loadError) {
        if (!cancelled) {
          setError("Unable to prepare the chat workspace right now.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [datasetId, activeSheet, setActiveDatasetId, setActiveSheet, setDashboard, setDatasetMeta]);

  const messages = useMemo(() => chatThreads[threadKey] || [], [chatThreads, threadKey]);

  async function handleSend(message: string) {
    if (!datasetId) {
      return;
    }

    const optimisticUserMessage: ChatThreadMessage = {
      id: `${Date.now()}_user`,
      role: "user",
      content: message
    };

    appendChatMessage(threadKey, optimisticUserMessage);
    setSending(true);

    try {
      const response = await sendChatMessage(datasetId, {
        message,
        sheet: activeSheet || undefined
      });

      if (response.history?.length) {
        setChatThread(threadKey, mapPersistedHistoryToThread(response.history));
      } else {
        appendChatMessage(threadKey, {
          id: `${Date.now()}_assistant`,
          role: "assistant",
          content: response.message,
          answer: response
        });
      }
    } catch (sendError) {
      appendChatMessage(threadKey, {
        id: `${Date.now()}_assistant_error`,
        role: "assistant",
        content: "I couldn't complete that analysis. Please try rephrasing the question."
      });
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    const pendingQuestion = navigationState?.pendingQuestion;
    const pendingSheet = navigationState?.pendingSheet;

    if (loading || sending || !pendingQuestion || !activeSheet) {
      return;
    }

    if (pendingSheet && pendingSheet !== activeSheet) {
      return;
    }

    navigate(location.pathname, { replace: true, state: null });
    void handleSend(pendingQuestion);
  }, [activeSheet, loading, location.pathname, navigate, navigationState, sending]);

  if (loading) {
    return <LoadingSkeleton className="h-[720px]" lines={8} />;
  }

  if (error) {
    return (
      <div className="glass-card p-8">
        <h2 className="text-2xl font-bold text-ink">Chat Unavailable</h2>
        <p className="mt-3 text-slate-600">{error}</p>
      </div>
    );
  }

  return (
    <ChatInterface
      messages={messages}
      loading={sending}
      columnProfiles={dashboard?.schemaProfile.columns || []}
      sheetName={activeSheet}
      onSend={handleSend}
    />
  );
}
