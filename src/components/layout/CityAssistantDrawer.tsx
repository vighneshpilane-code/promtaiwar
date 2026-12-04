"use client";

import React, { useState } from "react";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: "gemini" | "grounded-local";
  citations?: {
    places: string[];
    wards: string[];
    hazards: string[];
  };
}

const QUICK_PROMPTS = [
  "Plan a curated 1-day tour with safety advisories",
  "Compare ward population density and transit scores",
  "What active road hazards or alerts should I avoid?",
  "Recommend top dining spots and nearby hospitals",
];

export function CityAssistantDrawer() {
  const { assistantOpen, setAssistantOpen } = useSession();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am the City Life AI Assistant grounded directly in our municipal wards, directory, demographic census, and live hazard feeds. How can I help you explore or plan today?",
      mode: "grounded-local",
    },
  ]);

  if (!assistantOpen) return null;

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply || data.error || "Unable to respond right now.",
          mode: data.mode,
          citations: data.citations,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: "Network error reaching City Assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-city-border bg-city-bg shadow-2xl">
        <div className="flex items-center justify-between border-b border-city-border bg-city-card px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-city-primary/15 text-city-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                AI City Assistant
              </h2>
              <p className="text-[11px] text-slate-400">
                Grounded in live municipal & safety data
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAssistantOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-city-surface hover:text-white"
            aria-label="Close AI Assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-city-border bg-city-card/50 px-4 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendPrompt(qp)}
                className="rounded-full border border-city-border bg-city-surface px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-city-primary/50 hover:text-city-primary"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-city-accent text-white"
                    : "border border-city-border bg-city-card text-slate-200"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-city-primary">
                    <Bot className="h-3 w-3" />
                    <span>
                      {m.mode === "gemini"
                        ? "Gemini Grounded"
                        : "Municipal Grounded Engine"}
                    </span>
                  </div>
                )}
                {m.content}
              </div>

              {m.citations &&
                (m.citations.places.length > 0 ||
                  m.citations.wards.length > 0 ||
                  m.citations.hazards.length > 0) && (
                  <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1">
                    {m.citations.wards.map((w) => (
                      <span
                        key={w}
                        className="rounded bg-city-surface px-1.5 py-0.5 text-[10px] text-sky-300"
                      >
                        Ward: {w}
                      </span>
                    ))}
                    {m.citations.places.slice(0, 3).map((p) => (
                      <span
                        key={p}
                        className="rounded bg-city-surface px-1.5 py-0.5 text-[10px] text-emerald-300"
                      >
                        {p}
                      </span>
                    ))}
                    {m.citations.hazards.slice(0, 2).map((h) => (
                      <span
                        key={h}
                        className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300"
                      >
                        Hazard: {h}
                      </span>
                    ))}
                  </div>
                )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-400">
              Querying municipal records & hazards...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex items-center gap-2 border-t border-city-border bg-city-card p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about tours, wards, dining, hazards..."
            className="flex-1 rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-city-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-city-primary text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50"
            aria-label="Send prompt"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
