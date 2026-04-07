import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageSquare, 
  X, 
  Send, 
  Sparkles, 
  Bot, 
  User,
  Copy,
  Check,
  Code
} from 'lucide-react';
import { cn } from '../../lib/utils';

export default function WidgetPreview() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText('<script src="https://cdn.velora.app/widget.js" data-id="YOUR_BOT_ID"></script>');
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  const sampleMessages = [
    { role: 'assistant', text: 'Hey there! 👋 I am the Velora Agent. How can I help you scale your sales today?' },
    { role: 'user', text: 'I want to know more about your pricing.' },
    { role: 'assistant', text: 'Great! We offer flexible plans starting at $0/mo for early-stage startups. Would you like a breakdown?' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 mt-10">
      {/* Configuration & Code Area */}
      <div className="space-y-6">
        <div className="bg-white border-[0.5px] border-border rounded-[18px] p-6 shadow-sm">
           <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-accent-purp-bg/50 rounded-xl flex items-center justify-center text-accent-purp-text shadow-sm border-[0.5px] border-accent-purp-text/10">
                 <Code size={20} />
              </div>
              <div>
                 <h3 className="text-[15px] font-bold text-text-primary mb-0.5">Embed Web Agent</h3>
                 <p className="text-[12px] text-text-muted font-medium">Copy the snippet below to activate Velora on your site.</p>
              </div>
           </div>

           <div className="relative group">
              <pre className="bg-main/40 border-[0.5px] border-border rounded-xl p-5 text-[12px] font-fira text-text-secondary overflow-x-auto">
                 <code>{`<script 
  src="https://cdn.velora.app/widget.js" 
  data-id="v-822-09x"
  data-theme="precision-light"
></script>`}</code>
              </pre>
              <button 
                onClick={copyCode}
                className="absolute top-3 right-3 p-2 bg-white border-[0.5px] border-border rounded-lg shadow-sm hover:bg-main transition-all group active:scale-95"
              >
                {hasCopied ? <Check size={14} className="text-accent-green-text" /> : <Copy size={14} className="text-text-muted group-hover:text-text-primary" />}
              </button>
           </div>

           <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="p-4 bg-shell rounded-xl border-[0.5px] border-border">
                 <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-2">Display Name</p>
                 <p className="text-[13px] font-bold text-text-primary">Velora Assistant</p>
              </div>
              <div className="p-4 bg-shell rounded-xl border-[0.5px] border-border">
                 <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-2">Default Theme</p>
                 <div className="flex items-center gap-2">
                   <div className="w-3 h-3 bg-accent-purp-bg rounded-full border border-border" />
                   <p className="text-[13px] font-bold text-text-primary">Precision Light</p>
                 </div>
              </div>
           </div>
        </div>

        <div className="p-6 bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 rounded-[18px] flex gap-3">
           <Sparkles size={18} className="text-accent-purp-text shrink-0 mt-0.5" />
           <p className="text-[12px] text-text-secondary leading-relaxed font-bold">
             Our widget is optimized for Core Web Vitals, maintaining a sub-50KB footprint for zero performance impact.
           </p>
        </div>
      </div>

      {/* Interactive Mobile Preview Pane */}
      <div className="bg-main border-[0.5px] border-border rounded-[32px] p-4 relative h-[600px] shadow-inner">
         <div className="bg-white w-full h-full rounded-[24px] overflow-hidden relative border-[0.5px] border-border/50">
            {/* Mock Website Content */}
            <div className="p-6 space-y-4 opacity-10">
               <div className="h-4 bg-text-primary/20 rounded w-1/3" />
               <div className="h-20 bg-text-primary/10 rounded w-full" />
               <div className="grid grid-cols-2 gap-2">
                  <div className="h-10 bg-text-primary/10 rounded" />
                  <div className="h-10 bg-text-primary/10 rounded" />
               </div>
               <div className="h-40 bg-text-primary/5 rounded w-full line-through" />
            </div>

            {/* Widget Portal Area */}
            <div className="absolute inset-x-0 bottom-0 p-4 flex flex-col items-end gap-4 pointer-events-none">
               {/* Chat Window */}
               <AnimatePresence>
                 {isOpen && (
                   <motion.div 
                     initial={{ opacity: 0, y: 20, scale: 0.95 }}
                     animate={{ opacity: 1, y: 0, scale: 1 }}
                     exit={{ opacity: 0, y: 20, scale: 0.95 }}
                     className="w-full max-w-[320px] bg-white rounded-2xl shadow-2xl border-[0.5px] border-border overflow-hidden pointer-events-auto origin-bottom-right"
                   >
                     {/* Header */}
                     <div className="bg-text-primary p-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                           <div className="w-8 h-8 bg-accent-purp-bg rounded-lg flex items-center justify-center text-accent-purp-text">
                              <Bot size={18} />
                           </div>
                           <div>
                              <p className="text-[12px] font-bold text-white leading-tight">Velora Assistant</p>
                              <div className="flex items-center gap-1">
                                 <span className="w-1 h-1 bg-accent-green-text rounded-full" />
                                 <p className="text-[9px] font-bold text-white/50 uppercase tracking-tighter">AI Online</p>
                              </div>
                           </div>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="text-white/40 hover:text-white transition-colors">
                           <X size={16} />
                        </button>
                     </div>

                     {/* Content */}
                     <div className="h-[280px] p-4 overflow-y-auto space-y-4 bg-shell">
                        {sampleMessages.map((msg, i) => (
                           <div key={i} className={cn("flex gap-2 max-w-[85%]", msg.role === 'user' ? "ml-auto flex-row-reverse" : "")}>
                              <div className={cn(
                                "w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-1 shadow-sm border-[0.5px] border-border",
                                msg.role === 'assistant' ? "bg-accent-purp-bg text-accent-purp-text" : "bg-white text-text-primary"
                              )}>
                                 {msg.role === 'assistant' ? <Bot size={12} /> : <User size={12} />}
                              </div>
                              <div className={cn(
                                "p-3 rounded-2xl text-[11px] font-medium leading-relaxed shadow-xs",
                                msg.role === 'assistant' ? "bg-white border-[0.5px] border-border text-text-primary rounded-tl-none" : "bg-text-primary text-white rounded-tr-none"
                              )}>
                                 {msg.text}
                              </div>
                           </div>
                        ))}
                     </div>

                     {/* Input */}
                     <div className="p-3 border-t-[0.5px] border-sb bg-white flex items-center gap-2">
                        <input 
                           type="text" 
                           placeholder="Type a message..." 
                           className="flex-1 bg-main px-3 py-2 rounded-xl text-[11px] font-medium focus:outline-none"
                        />
                        <button className="w-8 h-8 bg-text-primary text-white rounded-lg flex items-center justify-center">
                           <Send size={14} />
                        </button>
                     </div>
                   </motion.div>
                 )}
               </AnimatePresence>

               {/* Chat Bubble */}
               <motion.button 
                 whileHover={{ scale: 1.05 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={() => setIsOpen(!isOpen)}
                 className="w-14 h-14 bg-text-primary rounded-full flex items-center justify-center text-accent-purp-bg shadow-2xl pointer-events-auto relative z-50 overflow-hidden"
               >
                  <AnimatePresence mode="wait">
                    {isOpen ? (
                      <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                        <X size={24} className="text-white" />
                      </motion.div>
                    ) : (
                      <motion.div key="msg" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.2 }}>
                        <MessageSquare size={24} fill="currentColor" className="text-accent-purp-bg" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  {/* Decorative Radial Glow */}
                  {!isOpen && (
                    <motion.div 
                      animate={{ opacity: [0.1, 0.4, 0.1], scale: [1, 1.5, 1] }}
                      transition={{ duration: 3, repeat: Infinity }}
                      className="absolute inset-0 bg-accent-purp-bg rounded-full blur-[10px]"
                    />
                  )}
               </motion.button>
            </div>
         </div>

         {/* Device Shadow */}
         <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-2/3 h-6 bg-text-primary/10 blur-[20px] rounded-full pointer-events-none" />
      </div>
    </div>
  );
}
