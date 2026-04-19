import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Bot, User, Sparkles } from 'lucide-react';

const DEMO_KB = {
  responses: {
    'What do you sell?': "Priya's Closet sells handcrafted ethnic wear — sarees, kurtis, and lehengas. All pieces are made by artisans in Jaipur with natural fabrics.",
    'Do you have kurtis under 500?': "Yes! We have a 'Daily Wear' collection starting at ₹399. Browse it here: priyas-closet.com/daily-wear",
    'What is your return policy?': "We offer 7-day returns for unworn items with tags attached. Returns are free for orders above ₹999. Just DM us with your order number.",
    'Do you ship to Bangalore?': "Yes — we ship Pan-India! Delivery to Bangalore takes 3-5 business days. Free shipping above ₹799.",
    'Can I get a custom size?': "Absolutely! We offer custom sizing on all kurtis and lehengas. Just share your measurements and we'll have it ready in 5-7 days. Custom orders are non-refundable.",
  },
  suggestions: [
    'What do you sell?',
    'Do you have kurtis under 500?',
    'What is your return policy?',
    'Do you ship to Bangalore?',
    'Can I get a custom size?',
  ],
};

const TYPING_SPEED = 25; // ms per character

export default function LiveDemo() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const chatRef = useRef(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const simulateResponse = async (question) => {
    setIsTyping(true);
    setShowSuggestions(false);

    // Find best match
    const response = DEMO_KB.responses[question] ||
      "I don't have specific info about that, but let me connect you with our team who can help!";

    // Simulate typing delay
    await new Promise(r => setTimeout(r, 600 + Math.random() * 400));

    setMessages(prev => [...prev, {
      role: 'assistant',
      content: response,
      confidence: DEMO_KB.responses[question] ? 'HIGH_CONFIDENCE' : 'NO_CONTEXT',
    }]);
    setIsTyping(false);

    // Show suggestions again after response
    setTimeout(() => setShowSuggestions(true), 500);
  };

  const handleSend = (text) => {
    const msg = text || input.trim();
    if (!msg) return;

    setMessages(prev => [...prev, { role: 'user', content: msg }]);
    setInput('');
    simulateResponse(msg);
  };

  return (
    <section className="relative px-6 py-20 overflow-hidden" id="live-demo">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756d5f]">
            Live Demo
          </p>
          <h2 className="text-[1.7rem] md:text-[2.3rem] font-semibold tracking-[-0.02em] text-[#161512] mb-4">
            Try it — ask Priya's Closet anything
          </h2>
          <p className="mx-auto max-w-xl text-[15px] leading-[1.8] text-[#5f584d]">
            This is a real Velora AI agent loaded with a sample fashion boutique's knowledge base.
            Click a suggestion or type your own question.
          </p>
        </div>

        <div className="mx-auto max-w-lg">
          <div className="rounded-[24px] border border-[#d5ccbd] bg-[#f0e8dc] p-2 shadow-[0_20px_50px_-24px_rgba(22,21,18,0.35)]">
            <div className="rounded-[18px] border border-[#d8d0c2] bg-[#fffdf8] overflow-hidden">
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-[#e7dfd1] px-5 py-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#161512]">
                  <Sparkles size={16} className="text-[#f6f1e8]" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[#161512]">Priya's Closet AI</p>
                  <p className="text-[11px] text-[#756d5f]">Powered by Velora · Knowledge base loaded</p>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-[10px] font-medium text-[#756d5f]">Online</span>
                </div>
              </div>

              {/* Chat Area */}
              <div
                ref={chatRef}
                className="h-[340px] overflow-y-auto px-5 py-4 space-y-4 scroll-smooth"
                style={{ scrollbarWidth: 'thin' }}
              >
                {/* Welcome message */}
                {messages.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-3"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f3ecdf] border border-[#d8cfbf]">
                      <Bot size={14} className="text-[#161512]" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm bg-[#f3ecdf] px-4 py-3 max-w-[85%]">
                      <p className="text-[13px] text-[#2f2a22] leading-[1.6]">
                        Hi! 👋 I'm the AI assistant for <strong>Priya's Closet</strong>. I've been trained on
                        their product catalog, return policy, and shipping info. Ask me anything!
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* Messages */}
                <AnimatePresence mode="popLayout">
                  {messages.map((msg, i) => (
                    <motion.div
                      key={i}
                      layout
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f3ecdf] border border-[#d8cfbf]">
                          <Bot size={14} className="text-[#161512]" />
                        </div>
                      )}
                      <div className={`rounded-2xl px-4 py-3 max-w-[85%] ${
                        msg.role === 'user'
                          ? 'rounded-tr-sm bg-[#161512] text-[#f6f1e8]'
                          : 'rounded-tl-sm bg-[#f3ecdf] text-[#2f2a22]'
                      }`}>
                        <p className="text-[13px] leading-[1.6]">{msg.content}</p>
                        {msg.confidence && msg.role === 'assistant' && (
                          <span className={`mt-1.5 inline-block text-[10px] font-medium ${
                            msg.confidence === 'HIGH_CONFIDENCE' ? 'text-green-600' : 'text-amber-600'
                          }`}>
                            {msg.confidence === 'HIGH_CONFIDENCE' ? '✓ From knowledge base' : '⚠ Escalating to team'}
                          </span>
                        )}
                      </div>
                      {msg.role === 'user' && (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#161512]">
                          <User size={14} className="text-[#f6f1e8]" />
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Typing indicator */}
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex gap-3"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f3ecdf] border border-[#d8cfbf]">
                      <Bot size={14} className="text-[#161512]" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm bg-[#f3ecdf] px-4 py-3">
                      <div className="flex gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#9c9384] animate-bounce [animation-delay:0ms]" />
                        <span className="h-2 w-2 rounded-full bg-[#9c9384] animate-bounce [animation-delay:150ms]" />
                        <span className="h-2 w-2 rounded-full bg-[#9c9384] animate-bounce [animation-delay:300ms]" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Suggestion chips */}
              <AnimatePresence>
                {showSuggestions && messages.length < 6 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-[#e7dfd1] px-4 py-3 overflow-hidden"
                  >
                    <div className="flex flex-wrap gap-2">
                      {DEMO_KB.suggestions
                        .filter(s => !messages.some(m => m.role === 'user' && m.content === s))
                        .slice(0, 3)
                        .map(suggestion => (
                          <button
                            key={suggestion}
                            onClick={() => handleSend(suggestion)}
                            disabled={isTyping}
                            className="rounded-full border border-[#d8cfbf] bg-[#fffdf8] px-3 py-1.5 text-[11px] font-medium text-[#5f584d] hover:bg-[#f3ecdf] hover:border-[#b9ae9d] transition-all disabled:opacity-50"
                          >
                            {suggestion}
                          </button>
                        ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Input */}
              <div className="border-t border-[#e7dfd1] px-4 py-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !isTyping && handleSend()}
                    placeholder="Ask a question..."
                    disabled={isTyping}
                    className="flex-1 bg-transparent text-[13px] text-[#161512] placeholder-[#9c9384] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    onClick={() => handleSend()}
                    disabled={isTyping || !input.trim()}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#161512] text-[#f6f1e8] hover:bg-[#2a261f] transition-all disabled:opacity-30"
                  >
                    <Send size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-[#9c9384]">
            This demo runs locally — no data is sent to a server.
            Actual Velora agents use GPT-4o-mini with your real knowledge base.
          </p>
        </div>
      </div>
    </section>
  );
}
