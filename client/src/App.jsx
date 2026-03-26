import { useState, useEffect, useRef } from 'react';

export default function App() {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("chatMessages");
      return saved ? JSON.parse(saved) : [{ sender: "bot", text: "How can I help you?", timestamp: new Date().toISOString() }];
    } catch {
      return [{ sender: "bot", text: "How can I help you?", timestamp: new Date().toISOString() }];
    }
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [dotCount, setDotCount] = useState(1);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!loading) return;
    const interval = setInterval(() => setDotCount((prev) => (prev < 3 ? prev + 1 : 1)), 400);
    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    try { localStorage.setItem("chatMessages", JSON.stringify(messages)); } catch { }
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (e) => {
    e.preventDefault();
    //----temporary----
    console.log("sending request to beackend...");
    //------------------
    if (!input.trim() || loading) return;

    const userMessage = { sender: 'user', text: input.trim(), timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input.trim();
    setInput('');
    inputRef.current?.focus();
    setLoading(true);

    try {
      const res = await fetch('http://127.0.0.1:5000/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentInput,
          business_id: "497ba3df-95e9-42c2-9524-136cd76907d2"
        }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [...prev, { sender: 'bot', text: data.reply || 'No response from bot 🤖', timestamp: new Date().toISOString() }]);
    } catch (error) {
      console.error('Fetch error:', error);
      setMessages((prev) => [...prev, { sender: 'bot', text: `Error contacting server: ${error.message}`, timestamp: new Date().toISOString() }]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => setMessages([{ sender: "bot", text: "How can I help you?", timestamp: new Date().toISOString() }]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', fontFamily: "'Georgia', serif", padding: '1rem' }}>
      <div style={{ width: '100%', maxWidth: '680px', background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Header */}
        <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'linear-gradient(135deg, #a78bfa, #60a5fa)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', boxShadow: '0 0 15px rgba(167,139,250,0.4)' }}>🤖</div>
            <div>
              <div style={{ color: '#f1f5f9', fontWeight: '600', fontSize: '1rem', letterSpacing: '0.02em' }}>Velora SupportBot</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 6px #4ade80' }}></div>
                <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>Online</span>
              </div>
            </div>
          </div>
          <button onClick={clearChat} style={{ background: 'rgba(255,255,255,0.07)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.12)', padding: '0.35rem 0.9rem', borderRadius: '8px', fontSize: '0.78rem', cursor: 'pointer', transition: 'all 0.2s' }}
            onMouseEnter={e => e.target.style.background = 'rgba(255,255,255,0.13)'}
            onMouseLeave={e => e.target.style.background = 'rgba(255,255,255,0.07)'}>
            Clear
          </button>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '460px', scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}>
          {messages.map((msg, index) => (
            <div key={index} style={{ display: 'flex', justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start', animation: 'fadeInUp 0.25s ease' }}>
              <div style={{
                maxWidth: '72%', padding: '0.75rem 1rem', borderRadius: msg.sender === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px', fontSize: '0.9rem', lineHeight: '1.55', boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                background: msg.sender === 'user' ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'rgba(255,255,255,0.07)',
                color: msg.sender === 'user' ? '#fff' : '#e2e8f0',
                border: msg.sender === 'user' ? 'none' : '1px solid rgba(255,255,255,0.08)'
              }}>
                <div>{msg.text}</div>
                <div style={{ fontSize: '0.68rem', color: msg.sender === 'user' ? 'rgba(255,255,255,0.55)' : '#475569', marginTop: '0.35rem', textAlign: 'right' }}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div style={{ padding: '0.75rem 1.1rem', borderRadius: '18px 18px 18px 4px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: '5px', alignItems: 'center' }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#a78bfa', animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}></div>
                ))}
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.02)' }}>
          <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.6rem' }}>
            <input ref={inputRef} type="text" value={input} onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..." disabled={loading}
              style={{ flex: 1, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', padding: '0.75rem 1rem', color: '#f1f5f9', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.2s' }}
              onFocus={e => e.target.style.borderColor = 'rgba(167,139,250,0.6)'}
              onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.12)'} />
            <button type="submit" disabled={loading || !input.trim()}
              style={{ background: loading || !input.trim() ? 'rgba(99,102,241,0.4)' : 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: '#fff', border: 'none', borderRadius: '12px', padding: '0.75rem 1.3rem', fontSize: '0.9rem', cursor: loading || !input.trim() ? 'not-allowed' : 'pointer', transition: 'all 0.2s', boxShadow: loading ? 'none' : '0 0 20px rgba(99,102,241,0.3)' }}>
              {loading ? '...' : '➤'}
            </button>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes bounce { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-6px); } }
        input::placeholder { color: #475569; }
      `}</style>
    </div>
  );
}