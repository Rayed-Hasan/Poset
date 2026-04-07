import { motion } from 'framer-motion';
import { Workflow, Sparkles, Zap, Layout, Bot, ArrowRight, Share2, Layers, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function Automation() {
  return (
    <div className="animate-fade-in-up pb-12 h-[calc(100vh-140px)] flex flex-col">
      <div className="mb-8">
        <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1 font-inter">Automation Flows</h1>
        <p className="text-[13px] text-text-muted font-medium">
          Design visual logic for routing, tagging, and complex agent workflows.
        </p>
      </div>

      <div className="flex-1 bg-shell/30 rounded-[18px] overflow-hidden flex flex-col relative border-[0.5px] border-border shadow-sm">
        {/* Toolbar */}
        <div className="h-[52px] bg-white border-b-[0.5px] border-sb flex items-center justify-between px-5 py-2 z-10 shadow-sm shrink-0">
          <div className="flex items-center gap-3">
             <div className="p-1.5 bg-accent-purp-bg text-accent-purp-text rounded-[6px] border-[0.5px] border-accent-purp-text/20">
               <Workflow size={16} />
             </div>
             <div>
               <h3 className="text-[13px] font-bold text-text-primary leading-tight">High-Intent Lead Routing</h3>
               <p className="text-[10px] text-text-light font-medium flex items-center gap-1.5 mt-0.5">
                 <span className="w-1.5 h-1.5 rounded-full bg-accent-green-text" /> Active Flow
               </p>
             </div>
          </div>
          <div className="flex items-center gap-2">
             <button className="px-3 py-1.5 bg-white border-[0.5px] border-border rounded-[8px] text-[11px] font-bold text-text-secondary hover:bg-main transition-colors shadow-sm">Test Flow</button>
             <button className="px-3 py-1.5 bg-text-primary border-[0.5px] border-text-primary rounded-[8px] text-[11px] font-bold text-shell hover:bg-[#2a2a2a] transition-colors shadow-sm flex items-center gap-1.5">
               <Zap size={12} className="text-accent-amb-text" fill="currentColor" /> Publish Changes
             </button>
          </div>
        </div>

        {/* Canvas area */}
        <div className="flex-1 overflow-auto p-10 relative" style={{ 
          backgroundImage: 'radial-gradient(circle at 2px 2px, #ddd 1px, transparent 0)', 
          backgroundSize: '24px 24px',
        }}>
           
           <div className="flex flex-col items-center justify-start min-h-full pb-20 w-full relative">
              
              {/* Trigger Node */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}
                className="w-[280px] bg-white border-[0.5px] border-border rounded-[14px] p-4 shadow-sm relative group cursor-pointer hover:border-accent-purp-text/40 transition-colors z-10"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 rounded-[8px] bg-accent-purp-bg text-accent-purp-text flex items-center justify-center shrink-0">
                    <Bot size={16} />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-text-muted uppercase tracking-wider block mb-0.5">Trigger</span>
                    <h4 className="text-[13px] font-bold text-text-primary leading-tight">New Chat Session</h4>
                  </div>
                </div>
                <div className="text-[11px] text-text-muted bg-main/50 p-2 rounded-[8px] border-[0.5px] border-sb">When a user initiates AI chat via WhatsApp or Web Widget.</div>
                
                {/* Connecting Line Down */}
                <div className="absolute -bottom-[40px] left-1/2 -translate-x-1/2 w-[2px] h-[40px] bg-sb group-hover:bg-accent-purp-text/30 transition-colors z-0" />
              </motion.div>

              {/* Add Node Button Gap */}
              <div className="h-[40px] flex items-center justify-center relative z-20">
                <button className="w-5 h-5 rounded-full bg-white border-[0.5px] border-border flex items-center justify-center text-text-light hover:text-text-primary hover:border-text-muted transition-colors shadow-sm opacity-0 group-hover:opacity-100 hover:opacity-100">
                  <Plus size={12} />
                </button>
              </div>

              {/* Condition Node */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="w-[280px] bg-white border-[0.5px] border-accent-amb-text/30 rounded-[14px] p-4 shadow-sm relative group cursor-pointer hover:border-accent-amb-text transition-colors z-10 ring-4 ring-white"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 rounded-[8px] bg-accent-amb-bg text-accent-amb-text flex items-center justify-center shrink-0">
                    <Share2 size={16} />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-text-muted uppercase tracking-wider block mb-0.5">Condition Bridge</span>
                    <h4 className="text-[13px] font-bold text-text-primary leading-tight">Lead Score {'>='} 80</h4>
                  </div>
                </div>
                <div className="flex gap-2">
                   <div className="flex-1 bg-main p-2 rounded-[6px] border-[0.5px] border-border text-[11px] text-text-secondary text-center">True</div>
                   <div className="flex-1 bg-main p-2 rounded-[6px] border-[0.5px] border-border text-[11px] text-text-secondary text-center opacity-50">False</div>
                </div>

                {/* Connecting Line Down */}
                <div className="absolute -bottom-[40px] left-1/2 -translate-x-1/2 w-[2px] h-[40px] bg-sb group-hover:bg-accent-amb-text/30 transition-colors z-0" />
              </motion.div>

              <div className="h-[40px] flex items-center justify-center relative z-20" />

              {/* Action Node */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                className="w-[280px] bg-white border-[0.5px] border-border rounded-[14px] p-4 shadow-sm relative group cursor-pointer hover:border-text-muted transition-colors z-10"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 rounded-[8px] bg-main border-[0.5px] border-sb text-text-primary flex items-center justify-center shrink-0 shadow-sm">
                    <Zap size={16} fill="currentColor" />
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-text-muted uppercase tracking-wider block mb-0.5">Action</span>
                    <h4 className="text-[13px] font-bold text-text-primary leading-tight">Slack Alert</h4>
                  </div>
                </div>
                <div className="text-[11px] text-text-muted bg-main/50 p-2.5 rounded-[8px] border-[0.5px] border-sb font-mono">
                  POST https://hooks.slack.com/<br/>services/T000...
                </div>
                
                {/* Connecting Line Down */}
                <div className="absolute -bottom-[40px] left-1/2 -translate-x-1/2 w-[2px] h-[40px] bg-sb group-hover:bg-text-muted transition-colors z-0" />
              </motion.div>

              <div className="h-[40px] flex items-center justify-center relative z-20" />

              {/* End Node */}
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                className="w-[180px] bg-white border-[0.5px] border-border border-dashed rounded-[14px] py-3 shadow-xs relative group cursor-pointer hover:border-text-primary transition-colors z-10 flex items-center justify-center gap-2"
              >
                 <Plus size={14} className="text-text-muted group-hover:text-text-primary" />
                 <span className="text-[11.5px] font-bold text-text-muted group-hover:text-text-primary">Add Step</span>
              </motion.div>

           </div>
        </div>
      </div>
    </div>
  );
}
