import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaBookOpen,
  FaComments,
  FaPaperPlane,
  FaRobot,
  FaSearch,
  FaTimes,
  FaTrashAlt,
} from 'react-icons/fa';
import { aiApi } from '../../services/aiApi';
import { shopmateApi } from '../../services/shopmateApi';
import { useAuth } from '../../context/hooks';

const QUICK_PROMPTS = {
  rag: [
    'How long does shipping take?',
    'What payment methods do you accept?',
    'What is your return policy?',
    'How do I manage my account?',
  ],
  live: [
    'I need a phone under 500 with good battery life',
    'Show wireless audio under 200',
    'Check my orders',
  ],
};

export default function ChatbotWidget() {
  const { isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState('rag'); // 'rag' (Python FastAPI :8000) | 'live' (Spring Boot :8087)
  const [ragStatus, setRagStatus] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      mode: 'rag',
      content:
        'Hi! I am the ShopMate AI Assistant. Ask me about shipping, payments, returns, or switch to "Live Store & Orders" to search real inventory and check your orders.',
      grounded: true,
      sources: [],
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    aiApi
      .getRagHealth()
      .then((h) => setRagStatus(h))
      .catch(() => setRagStatus({ status: 'OFFLINE' }));
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendMessage = async (textOverride = null) => {
    const question = (textOverride ?? input).trim();
    if (!question || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      mode,
      content: question,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      if (mode === 'rag') {
        const history = nextMessages
          .filter((m) => m.id !== 'welcome' && m.mode === 'rag' && !m.isError)
          .slice(-10)
          .map((m) => ({ role: m.role, content: m.content }));

        const resp = await aiApi.askRagChatbot(question, history.slice(0, -1));
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            mode: 'rag',
            content: resp.answer,
            grounded: resp.grounded,
            sources: resp.sources || [],
          },
        ]);
      } else {
        const resp = await shopmateApi.askStoreChatbot(question);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            mode: 'live',
            content: resp.reply,
            intent: resp.intent,
            products: resp.recommendedProducts || [],
            orders: resp.orders || [],
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          mode,
          isError: true,
          content:
            mode === 'rag'
              ? `RAG Chatbot error: ${err.message}. Ensure shopmate-chatbot is running on port 8000.`
              : `Store Chatbot error: ${err.message}. Ensure api-gateway (8080) and chatbot-service (8087) are running.`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* Floating Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-700 hover:to-cyan-700 text-white px-5 py-3.5 rounded-full shadow-2xl shadow-indigo-500/30 transition-all hover:scale-105"
          aria-label="Open AI shopping assistant"
        >
          <FaRobot className="text-xl" />
          <span className="font-bold text-sm hidden sm:inline">SHOPMate AI Assistant</span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="w-[calc(100vw-2.5rem)] sm:w-[410px] h-[560px] max-h-[82vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white px-5 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500 flex items-center justify-center">
                  <FaRobot />
                </div>
                <div>
                  <h3 className="font-bold text-sm">ShopMate AI Assistant</h3>
                  <p className="text-[11px] text-stone-300 flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        ragStatus?.status === 'ok' || ragStatus?.status === 'UP'
                          ? 'bg-emerald-400'
                          : 'bg-amber-400'
                      }`}
                    />
                    {mode === 'rag'
                      ? `FastAPI RAG (${ragStatus?.chunks_indexed ?? '?'} chunks)`
                      : 'Spring Boot Live Catalog & Orders'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMessages((prev) => prev.slice(0, 1))
                  }
                  className="p-2 rounded-full hover:bg-white/10 text-stone-300"
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <FaTrashAlt size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-full hover:bg-white/10 text-stone-300"
                  aria-label="Close chatbot"
                >
                  <FaTimes />
                </button>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 mt-3 bg-zinc-950/60 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('rag')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'rag' ? 'bg-orange-500 text-white' : 'text-stone-300 hover:text-white'
                }`}
              >
                <FaBookOpen size={11} /> Store Info (RAG)
              </button>
              <button
                type="button"
                onClick={() => setMode('live')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === 'live' ? 'bg-emerald-600 text-white' : 'text-stone-300 hover:text-white'
                }`}
              >
                <FaSearch size={11} /> Live Orders & Items
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-orange-500 text-white rounded-br-sm'
                      : msg.isError
                        ? 'bg-red-50 border border-red-200 text-red-800 rounded-bl-sm'
                        : 'bg-white border border-stone-200 text-zinc-800 rounded-bl-sm shadow-xs'
                  }`}
                >
                  {msg.content}

                  {/* RAG Grounded Sources */}
                  {msg.role === 'assistant' && msg.mode === 'rag' && msg.sources?.length > 0 && (
                    <details className="mt-2 pt-2 border-t border-stone-100 text-xs text-zinc-500">
                      <summary className="cursor-pointer font-semibold text-emerald-700">
                        {msg.grounded ? 'Grounded sources' : 'Checked sources'} ({msg.sources.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1.5">
                        {msg.sources.map((src, idx) => (
                          <li key={idx} className="bg-stone-50 rounded-lg p-2 border border-stone-200/70">
                            <div className="flex justify-between font-semibold text-zinc-700">
                              <span>{src.source}</span>
                              <span>score {Number(src.score).toFixed(2)}</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">{src.snippet}</p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {/* Spring Boot Live Product Cards */}
                  {msg.products?.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {msg.products.slice(0, 4).map((p) => (
                        <Link
                          key={p.id}
                          to={`/products/${p.id}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center justify-between gap-2 bg-stone-50 hover:bg-orange-50 border border-stone-200 rounded-xl px-3 py-2 text-xs transition"
                        >
                          <span className="font-semibold text-zinc-800 truncate">{p.name}</span>
                          <span className="font-bold text-orange-600 shrink-0">
                            ${Number(p.price).toFixed(2)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Spring Boot Live Order Links */}
                  {msg.orders?.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {msg.orders.slice(0, 4).map((o) => (
                        <Link
                          key={o.id}
                          to={`/orders/${o.id}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center justify-between gap-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl px-3 py-2 text-xs transition"
                        >
                          <span className="font-semibold text-emerald-900">
                            Order #{o.id} · {o.status}
                          </span>
                          <span className="font-bold text-emerald-700">
                            ${Number(o.totalAmount).toFixed(2)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 px-2">
                <FaComments className="animate-pulse text-orange-500" /> Thinking...
              </div>
            )}
          </div>

          {/* Quick prompts */}
          <div className="px-3 py-2 bg-white border-t border-stone-100 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS[mode].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                disabled={sending}
                className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-stone-100 hover:bg-orange-50 hover:text-orange-600 text-zinc-700 transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-stone-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'rag'
                  ? 'Ask about shipping, returns, payments...'
                  : isAuthenticated
                    ? 'Search products or ask "Check my orders"...'
                    : 'Search products (sign in for orders)...'
              }
              className="flex-1 text-sm px-3.5 py-2.5 rounded-xl bg-stone-100 focus:bg-white border border-transparent focus:border-orange-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="w-10 h-10 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-stone-300 text-white flex items-center justify-center transition shrink-0"
              aria-label="Send message"
            >
              <FaPaperPlane size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
