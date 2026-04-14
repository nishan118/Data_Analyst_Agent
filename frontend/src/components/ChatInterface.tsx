import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, SendHorizonal, User2 } from "lucide-react";
import { ChartConfig, ChatThreadMessage, SchemaColumnProfile } from "../types";
import { formatLabel } from "../utils/format";
import { ChartRenderer } from "./ChartRenderer";

type ChatInterfaceProps = {
  messages: ChatThreadMessage[];
  loading: boolean;
  columnProfiles: SchemaColumnProfile[];
  sheetName?: string | null;
  onSend: (message: string) => Promise<void>;
};

function ResultTable({
  table
}: {
  table: { columns: string[]; rows: (string | number | boolean | null)[][] };
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              {table.columns.map((column) => (
                <th key={column} className="px-4 py-3 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className="border-t border-slate-100">
                {row.map((cell, cellIndex) => (
                  <td key={`${index}-${cellIndex}`} className="px-4 py-3 text-slate-600">
                    {cell === null ? "-" : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ChatInterface({
  messages,
  loading,
  columnProfiles,
  sheetName,
  onSend
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) {
      return;
    }

    viewport.scrollTo({
      top: viewport.scrollHeight,
      behavior: "smooth"
    });
  }, [messages.length, loading]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) {
      return;
    }

    setInput("");
    await onSend(trimmed);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_320px] xl:grid-cols-[minmax(0,1.65fr)_360px]">
      <div className="glass-card flex min-h-[76vh] flex-col overflow-hidden lg:h-[calc(100vh-4rem)] lg:min-h-0">
        <div className="border-b border-slate-100 bg-white/70 px-6 py-5 backdrop-blur sm:px-7">
          <h2 className="text-2xl font-bold text-ink">Chat With Data</h2>
        </div>

        <div
          ref={messagesViewportRef}
          className="subtle-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6 lg:px-7"
        >
          {messages.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/80 p-8 text-sm leading-7 text-slate-500">
              Ask about this sheet using the available columns on the right. If a question is not
              related to this dataset, the assistant will reply with "Not able to find."
            </div>
          ) : (
            messages.map((message) => {
              const hasRichAnswer = Boolean(message.answer?.table || message.answer?.chart);

              return (
                <div
                  key={message.id}
                  className={`min-w-0 rounded-3xl p-5 ${
                    message.role === "user"
                      ? "ml-auto w-fit max-w-[88%] bg-ink text-white lg:max-w-[82%]"
                      : hasRichAnswer
                        ? "mr-auto w-full max-w-full bg-slate-50 text-ink sm:max-w-[96%]"
                        : "mr-auto w-fit max-w-[94%] bg-slate-50 text-ink"
                  }`}
                >
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]">
                    {message.role === "user" ? <User2 className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    {message.role}
                  </div>
                  <p className="text-sm leading-7 lg:text-[15px]">{message.content}</p>
                  {message.answer?.table ? (
                    <div className="mt-4 min-w-0">
                      <ResultTable table={message.answer.table} />
                    </div>
                  ) : null}
                  {message.answer?.chart ? (
                    <div className="mt-4 min-w-0">
                      <ChartRenderer chart={message.answer.chart as ChartConfig} compact />
                    </div>
                  ) : null}
                </div>
              );
            })
          )}

          {loading ? (
            <div className="mr-auto max-w-2xl rounded-3xl bg-slate-50 p-5 text-sm leading-7 text-slate-500">
              Thinking through the schema, planning the query, and building the answer.
            </div>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-100 bg-white/80 px-4 py-4 backdrop-blur sm:px-6 lg:px-7"
        >
          <div className="flex items-center gap-3 rounded-[28px] border border-slate-200 bg-white p-2 shadow-sm">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="flex-1 border-0 bg-transparent px-3 py-3 text-sm text-ink outline-none lg:text-[15px]"
              placeholder="Ask about this dataset using the column names on the right"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <SendHorizonal className="h-4 w-4" />
              Send
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4 lg:sticky lg:top-4">
        <div className="glass-card max-h-[calc(100vh-4rem)] overflow-hidden p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            Available Columns
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {sheetName ? `Current sheet: ${sheetName}. ` : ""}
            Use these column names in your questions for more accurate answers.
          </p>
          <div className="subtle-scrollbar mt-4 max-h-[calc(100vh-11rem)] space-y-3 overflow-y-auto pr-1">
            {columnProfiles.length ? (
              columnProfiles.map((column) => (
                <div
                  key={column.normalizedName || column.name}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 flex-1 text-sm font-semibold text-ink">
                      {formatLabel(column.name)}
                    </p>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      {column.inferredType}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                No column metadata is available for this sheet yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
