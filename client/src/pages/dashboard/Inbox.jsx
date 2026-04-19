import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import { useRealtimeInbox } from '../../hooks/useRealtimeInbox';
import { useAuthStore } from '../../store/authStore';
import { useConversations, useConversationMessages, useSendMessage, useUpdateConversation } from '../../hooks/useApi';
import { 
  Search, 
  AlertCircle, 
  Bot, 
  User, 
  Clock, 
  Send, 
  ShieldAlert, 
  Filter,
  MoreVertical,
  MessageCircle,
  Hash,
  Zap,
  UserCheck,
  Loader2
} from 'lucide-react';

export default function Inbox() {
  const [selectedConvo, setSelectedConvo] = useState(null);
  const [isManualTakeover, setIsManualTakeover] = useState(false);
  const [isAITyping, setIsAITyping] = useState(false);
  const [manualMessage, setManualMessage] = useState('');
  const messagesEndRef = useRef(null);
  const workspace = useAuthStore((s) => s.workspace);
  const { mutate: sendMessage, isPending: isSendingMessage } = useSendMessage();
  const { mutate: updateConversation, isPending: isUpdatingStatus } = useUpdateConversation();

  // Realtime inbox subscription
  useRealtimeInbox(workspace?.id);
  useEffect(() => {
    if (selectedConvo && !isManualTakeover) {
      setIsAITyping(true);
      const timer = setTimeout(() => setIsAITyping(false), 2000);
      return () => clearTimeout(timer);
    } else {
      setIsAITyping(false);
    }
  }, [selectedConvo, isManualTakeover]);

  const { data: conversationsResponse, isLoading, isError } = useConversations({ page: 1, limit: 20 });
  const conversations = conversationsResponse?.conversations || [];

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  const handleManualSend = () => {
    const content = manualMessage.trim();
    if (!content || !selectedConvo?.id || !selectedConvo?.bot_id || !isManualTakeover) {
      return;
    }

    sendMessage(
      {
        message: content,
        botId: selectedConvo.bot_id,
        conversationId: selectedConvo.id,
      },
      {
        onSuccess: () => setManualMessage(''),
      }
    );
  };

  return (
    <div className="animate-fade-in-up flex flex-col h-[calc(100vh-145px)] pb-2">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1">Inbox</h1>
          <p className="text-[13px] text-text-muted">
            Monitor active AI chats and manually intervene when necessary.
          </p>
        </div>
        <div className="flex items-center gap-3 mb-1">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-accent-green-bg text-accent-green-text rounded-full text-[10px] font-bold uppercase tracking-wider border-[0.5px] border-accent-green-text/20">
            <div className="w-1.5 h-1.5 rounded-full bg-accent-green-text animate-pulse" />
            Active now
          </div>
        </div>
      </div>

      <div className="flex-1 flex gap-0 min-h-0 bg-white border-[0.5px] border-border rounded-[14px] overflow-hidden shadow-sm">
        
        {/* Left Side: Conversation List */}
        <div className="w-[340px] shrink-0 border-r-[0.5px] border-sb flex flex-col bg-white">
          <div className="p-4 border-b-[0.5px] border-sb bg-main/10 flex items-center gap-2">
            <div className="relative flex-1 group">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
              <input 
                type="text" 
                placeholder="Search messages..." 
                className="pl-9 pr-3 py-1.5 w-full bg-white border-[0.5px] border-border rounded-[8px] text-[12px] focus:outline-none focus:border-text-primary transition-all text-text-primary placeholder:text-text-light"
              />
            </div>
            <button className="p-2 border-[0.5px] border-border rounded-[8px] text-text-secondary hover:bg-main hover:border-text-muted transition-all active:scale-95 bg-white shadow-sm">
              <Filter size={14} />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {isLoading && (
              <div className="p-4 space-y-5">
                 {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-[38px] h-[38px] rounded-[10px] bg-main animate-pulse shrink-0"></div>
                      <div className="flex-1 space-y-2.5 py-0.5">
                        <div className="h-3 bg-main rounded animate-pulse w-24"></div>
                        <div className="h-2 bg-main rounded animate-pulse w-full"></div>
                      </div>
                    </div>
                 ))}
              </div>
            )}

            {!isLoading && (isError || conversations.length === 0) && (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center grayscale opacity-60">
                <div className="w-12 h-12 rounded-full bg-sb flex items-center justify-center mb-4">
                  <MessageCircle size={24} className="text-text-light" />
                </div>
                <p className="text-[13px] font-bold text-text-primary mb-1">
                  {isError ? 'Messages offline' : 'No active chats'}
                </p>
                <p className="text-[11px] text-text-muted leading-relaxed">
                  {isError ? 'Unable to reach sync server.' : 'Conversations will appear here once customers start chatting.'}
                </p>
              </div>
            )}

            {!isLoading && !isError && conversations.map((c) => (
              <motion.div 
                key={c.id} 
                whileHover={{ x: 2 }}
                onClick={() => setSelectedConvo(c)}
                className={cn(
                  "p-4 border-b-[0.5px] border-shell cursor-pointer transition-all flex gap-3.5 relative group",
                  selectedConvo?.id === c.id ? 'bg-main/60' : 'hover:bg-main/30'
                )}
              >
                {selectedConvo?.id === c.id && (
                  <motion.div layoutId="active-indicator" className="absolute left-0 top-0 bottom-0 w-1 bg-text-primary" />
                )}
                <div className={cn(
                  "w-[40px] h-[40px] rounded-[10px] flex items-center justify-center text-[13px] font-bold shrink-0 uppercase transition-all duration-300",
                  selectedConvo?.id === c.id ? 'bg-text-primary text-shell shadow-sm' : 'bg-sb text-text-secondary group-hover:bg-border'
                )}>
                  {getInitials(c.customer?.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={cn(
                      "text-[12.5px] font-bold truncate transition-colors",
                      selectedConvo?.id === c.id ? 'text-text-primary' : 'text-text-secondary group-hover:text-text-primary'
                    )}>
                      {c.customer?.name || 'Anonymous User'}
                    </span>
                    <span className="text-[10px] font-medium text-text-light tabular-nums">
                      {new Date(c.updated_at || Date.now()).toLocaleTimeString([], {timeStyle: 'short'})}
                    </span>
                  </div>
                  <p className={cn(
                    "text-[11.5px] truncate leading-tight transition-colors",
                    isAITyping && selectedConvo?.id === c.id ? "text-accent-green-text font-medium" : "text-text-muted"
                  )}>
                    {isAITyping && selectedConvo?.id === c.id ? "AI is typing..." : (c.last_message || 'Waiting for first response...')}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Right Side: Chat View */}
        <div className="flex-1 flex flex-col bg-shell/20 relative">
          <AnimatePresence mode="wait">
            {!selectedConvo ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="flex-1 flex flex-col items-center justify-center text-text-muted p-12 text-center"
              >
                <div className="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center mb-6 animate-spring">
                  <Bot size={32} className="text-text-light" />
                </div>
                <h3 className="text-[16px] font-bold text-text-primary mb-2">Omnichannel Inbox</h3>
                <p className="text-[12px] text-text-muted max-w-[280px] leading-relaxed">
                  Select a live interaction to monitor AI performance or provide personalized human assistance.
                </p>
                <div className="mt-8 flex gap-3">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-border rounded-lg shadow-xs text-[10px] font-bold text-text-secondary uppercase tracking-widest">
                    <Hash size={12} />
                    Ready
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                {/* Chat Header */}
                <div className="px-6 py-4 border-b-[0.5px] border-sb bg-white/80 backdrop-blur-md flex items-center justify-between shrink-0 z-10 shadow-sm">
                  <div className="flex items-center gap-4">
                     <div className="w-[42px] h-[42px] rounded-[12px] bg-text-primary text-shell flex items-center justify-center text-[14px] font-bold shadow-md">
                       {getInitials(selectedConvo.customer?.name)}
                     </div>
                     <div>
                       <h2 className="text-[14px] font-bold text-text-primary leading-tight mb-1">{selectedConvo.customer?.name || 'Anonymous User'}</h2>
                       <div className="flex items-center gap-2.5">
                         <div className="flex items-center gap-1.5">
                           <div className={cn(
                             "w-1.5 h-1.5 rounded-full animate-pulse",
                             isManualTakeover 
                               ? "bg-accent-amb-text shadow-[0_0_8px_rgba(245,158,11,0.4)]" 
                               : "bg-accent-green-text shadow-[0_0_8px_rgba(39,119,74,0.4)]"
                           )} />
                           <span className={cn(
                             "text-[10px] font-bold uppercase tracking-wider",
                             isManualTakeover ? "text-accent-amb-text" : "text-accent-green-text"
                           )}>
                             {isManualTakeover ? 'Human Handling' : 'AI Handling'}
                           </span>
                         </div>
                         <span className="text-[10px] text-text-light font-medium flex items-center gap-1 border-l pl-2 border-sb">
                           <Clock size={11} /> 
                           Connected via {selectedConvo.channel || 'Web'}
                         </span>
                       </div>
                     </div>
                  </div>
                  <div className="flex items-center gap-2">
                     <button 
                       onClick={() => {
                         const nextStatus = isManualTakeover ? 'active' : 'handed_off';
                         updateConversation({ id: selectedConvo.id, status: nextStatus }, {
                           onSuccess: () => setIsManualTakeover(!isManualTakeover)
                         });
                       }}
                       disabled={isUpdatingStatus}
                       className={cn(
                         "px-4 py-1.5 border-[0.5px] rounded-[8px] text-[11.5px] font-bold flex items-center gap-2 transition-all active:scale-[0.97] shadow-sm disabled:opacity-50",
                         isManualTakeover
                           ? "bg-white text-text-primary border-border hover:bg-main"
                           : "bg-accent-red-bg text-accent-red-text border-accent-red-text/20 hover:bg-accent-red-text hover:text-white"
                       )}
                     >
                       {isUpdatingStatus ? <Loader2 size={14} className="animate-spin" /> : isManualTakeover ? <UserCheck size={14} /> : <ShieldAlert size={14} />}
                       {isManualTakeover ? 'Return to AI' : 'Manual Takeover'}
                     </button>
                     <button className="p-2 text-text-light hover:text-text-primary hover:bg-main rounded-md transition-all">
                       <MoreVertical size={16} />
                     </button>
                  </div>
                </div>

                {/* Messages Area */}
                <MessagesArea 
                  conversationId={selectedConvo?.id}
                  isAITyping={isAITyping}
                  messagesEndRef={messagesEndRef}
                />

                {/* Chat Input */}
                <div className={cn(
                  "p-5 border-t-[0.5px] border-sb shadow-[0_-4px_12px_rgba(0,0,0,0.02)] shrink-0 transition-colors duration-300",
                  isManualTakeover ? "bg-accent-amb-bg/20" : "bg-white"
                )}>
                  <div className="relative group">
                    <input
                      type="text" 
                      placeholder={isManualTakeover ? "Type your message to the customer..." : "Take over chat to reply as human support..."}
                      disabled={!isManualTakeover}
                      value={manualMessage}
                      onChange={(e) => setManualMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleManualSend();
                        }
                      }}
                      className={cn(
                        "w-full border-[0.5px] rounded-[10px] pl-4 pr-12 py-3 text-[12.5px] focus:outline-none transition-all placeholder:text-text-light group-hover:bg-main",
                        isManualTakeover 
                          ? "bg-white border-accent-amb-text/30 text-text-primary focus:border-accent-amb-text shadow-sm" 
                          : "bg-main/50 border-border text-text-primary disabled:cursor-not-allowed"
                      )}
                    />
                    <button
                      disabled={!isManualTakeover || isSendingMessage || !manualMessage.trim()}
                      onClick={handleManualSend}
                      className={cn(
                        "absolute right-2 top-1/2 -translate-y-1/2 w-[34px] h-[34px] rounded-[8px] flex items-center justify-center transition-colors",
                        isManualTakeover
                          ? "bg-accent-amb-text text-white hover:bg-amber-600 shadow-sm cursor-pointer" 
                          : "bg-sb text-text-light cursor-not-allowed"
                      )}
                    >
                      <Send size={15} fill="currentColor" />
                    </button>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-3.5">
                    {isManualTakeover ? (
                      <>
                        <UserCheck size={12} className="text-accent-amb-text" />
                        <p className="text-[10px] text-accent-amb-text font-bold uppercase tracking-wider">
                          Human Takeover Mode Active
                        </p>
                      </>
                    ) : (
                      <>
                        <ShieldAlert size={12} className="text-text-light" />
                        <p className="text-[10px] text-text-light font-bold uppercase tracking-wider">
                          Read-only mode · <span onClick={() => setIsManualTakeover(true)} className="text-text-muted hover:text-text-primary cursor-pointer underline underline-offset-2">Request Takeover</span>
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
}

// =============================================================================
// MessagesArea — Fetches and renders real messages for a conversation
// =============================================================================
function MessagesArea({ conversationId, isAITyping, messagesEndRef }) {
  const { data, isLoading } = useConversationMessages(conversationId);

  const messages = data?.messages || [];

  useEffect(() => {
    messagesEndRef?.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messagesEndRef]);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin">
      <div className="flex flex-col gap-1 items-center pb-4 opacity-40">
        <span className="text-[10px] font-bold text-text-muted uppercase tracking-[0.2em] px-3 py-1 border rounded-full">
          Conversation Started
        </span>
      </div>

      {isLoading && (
        <div className="space-y-4 py-4">
          {[{ side: 'end', w: 'w-48' }, { side: 'start', w: 'w-64' }, { side: 'end', w: 'w-36' }, { side: 'start', w: 'w-56' }].map((item, i) => (
            <div key={i} className={`flex justify-${item.side}`}>
              <div className={`${item.w} h-10 bg-[#e8e5de] animate-pulse rounded-[14px]`} />
            </div>
          ))}
        </div>
      )}

      {!isLoading && messages.length === 0 && (
        <div className="flex items-center justify-center py-12 text-[12px] text-text-light font-medium">
          No messages yet.
        </div>
      )}

      {messages.map((msg) => (
        <div key={msg.id} className={cn("flex", msg.role === 'user' ? "justify-end pr-2" : "justify-start")}>
          {msg.role === 'user' ? (
            <div className="max-w-[70%] bg-text-primary text-shell rounded-[14px] rounded-tr-[2px] px-4 py-3 text-[12.5px] leading-relaxed shadow-md font-medium">
              {msg.content}
            </div>
          ) : (
            <div className="flex items-start gap-3.5 max-w-[75%]">
              <div className="w-7 h-7 rounded-[8px] bg-accent-purp-bg text-accent-purp-text flex items-center justify-center shrink-0 shadow-sm mt-1 ring-2 ring-white">
                <Bot size={15} />
              </div>
              <div className="bg-white border-[0.5px] border-border text-text-primary rounded-[14px] rounded-tl-[2px] px-4 py-3 text-[12.5px] leading-relaxed shadow-sm font-medium">
                {msg.content}
                {msg.confidence && (
                  <div className="mt-3 text-[11px] text-text-muted font-mono flex items-center gap-1.5 pt-2 border-t border-shell">
                    <Zap size={10} className="text-accent-amb-text" fill="currentColor" />
                    Confidence: {Math.round(msg.confidence * 100)}%
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ))}

      {isAITyping && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-start"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-7 h-7 rounded-[8px] bg-accent-purp-bg text-accent-purp-text flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white">
              <Bot size={15} />
            </div>
            <div className="bg-white border-[0.5px] border-border rounded-[14px] rounded-tl-[2px] px-4 py-3 shadow-sm h-[40px] flex items-center gap-1">
              <motion.div animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0 }} className="w-1.5 h-1.5 rounded-full bg-text-light" />
              <motion.div animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.15 }} className="w-1.5 h-1.5 rounded-full bg-text-light" />
              <motion.div animate={{ y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.3 }} className="w-1.5 h-1.5 rounded-full bg-text-light" />
            </div>
          </div>
        </motion.div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
