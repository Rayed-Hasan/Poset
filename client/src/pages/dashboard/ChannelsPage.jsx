import { useState } from 'react';
import { 
  MessageSquare, 
  MessageCircle, 
  Plus, 
  Zap, 
  CheckCircle2, 
  ArrowRight,
  ShieldCheck,
  Globe
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';
import WidgetPreview from '../../components/dashboard/WidgetPreview';

export default function ChannelsPage() {
  const channels = [
    { 
      name: 'WhatsApp Business', 
      icon: MessageCircle, 
      status: 'connected', 
      id: 'ws_4922', 
      platform: 'Meta Business',
      latency: '24ms',
      color: 'text-accent-green-text',
      bg: 'bg-accent-green-bg/50'
    },
    { 
      name: 'Instagram Direct', 
      icon: MessageSquare, 
      status: 'pending', 
      id: 'ig_0291', 
      platform: 'Messenger API',
      latency: '--',
      color: 'text-accent-purp-text',
      bg: 'bg-accent-purp-bg/50'
    },
  ];

  return (
    <div className="animate-fade-in-up pb-20">
      <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
           <h1 className="text-[24px] font-bold text-text-primary tracking-[-0.6px] mb-1 font-inter">Omnichannel Nodes</h1>
           <p className="text-[13.5px] text-text-muted font-medium">Manage your active ingestion channels and connection infrastructure.</p>
        </div>
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg"
        >
          <Plus size={16} strokeWidth={2.5} />
          Append Channel
        </motion.button>
      </div>

      {/* Connection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-16">
        {channels.map((ch, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="group bg-white border-[0.5px] border-border rounded-[18px] p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden"
          >
             <ch.icon className="absolute -right-4 -bottom-4 w-24 h-24 text-main opacity-50 z-0 group-hover:scale-110 transition-transform" />
             
             <div className="relative z-10">
                <div className="flex justify-between items-start mb-6">
                   <div className={cn("w-12 h-12 rounded-[14px] flex items-center justify-center shadow-sm border-[0.5px] border-border bg-white", ch.color)}>
                      <ch.icon size={24} strokeWidth={2.2} />
                   </div>
                   <div className={cn("px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border-[0.5px]", 
                      ch.status === 'connected' ? "bg-accent-green-bg/30 text-accent-green-text border-accent-green-text/10" : "bg-main text-text-secondary border-border"
                   )}>
                      {ch.status}
                   </div>
                </div>

                <div className="mb-6">
                   <h3 className="text-[15px] font-bold text-text-primary mb-1">{ch.name}</h3>
                   <p className="text-[11px] text-text-muted font-bold uppercase tracking-tighter">{ch.id} · {ch.platform}</p>
                </div>

                <div className="pt-4 border-t-[0.5px] border-sb flex justify-between items-center">
                   <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 opacity-60">
                         <Zap size={10} className="text-text-light" />
                         <span className="text-[10px] font-bold text-text-muted uppercase tracking-tighter">{ch.latency}</span>
                      </div>
                   </div>
                   <button className="text-[11px] font-bold text-text-secondary hover:text-text-primary flex items-center gap-1 transition-colors">
                      Configure
                      <ArrowRight size={12} />
                   </button>
                </div>
             </div>
          </motion.div>
        ))}

        <div className="bg-main/30 border-[0.5px] border-dashed border-border rounded-[18px] p-6 flex flex-col items-center justify-center text-center group cursor-pointer hover:bg-main/50 transition-all min-h-[190px]">
           <div className="w-12 h-12 rounded-full bg-white border-[0.5px] border-border flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-xs">
              <Plus size={20} className="text-text-light" />
           </div>
           <p className="text-[13px] font-bold text-text-primary mb-1">New Integration</p>
           <p className="text-[11px] text-text-muted font-medium">Connect Slack, Discord, or Email.</p>
        </div>
      </div>

      {/* Widget Section */}
      <div className="mb-10">
         <div className="inline-flex items-center gap-2.5 px-3 py-1 bg-accent-purp-bg/50 border-[0.5px] border-accent-purp-text/10 rounded-full mb-4">
            <Globe size={14} className="text-accent-purp-text" />
            <span className="text-[10px] font-bold text-accent-purp-text uppercase tracking-widest">Web Ingestion Node</span>
         </div>
         <h2 className="text-[22px] font-bold text-text-primary tracking-tight mb-2">Deploy Web-Chat Widget</h2>
         <p className="text-[13.5px] text-text-muted font-medium mb-8">Embed your agent's front-line interface on any corporate domain to capture leads 24/7.</p>
         
         {/* Interactive Preview Component */}
         <WidgetPreview />
      </div>

      {/* Security Footer */}
      <div className="mt-16 p-8 bg-white border-[0.5px] border-border rounded-[24px] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-8 border-accent-green-text/20 overflow-hidden relative">
         <div className="absolute top-0 right-0 w-48 h-48 bg-accent-green-bg/20 rounded-full blur-[80px] -mr-24 -mt-24 pointer-events-none" />
         <div className="relative z-10 max-w-[560px]">
            <div className="flex items-center gap-2 mb-3">
               <ShieldCheck size={20} className="text-accent-green-text" />
               <span className="text-[10px] font-bold text-accent-green-text uppercase tracking-[0.15em]">Security Protocol Active</span>
            </div>
            <h3 className="text-[18px] font-bold text-text-primary mb-2">Automated Threat Mitigation</h3>
            <p className="text-[13px] text-text-muted leading-relaxed font-medium">
              Every channel connection utilizes isolated sandboxing. All customer data ingested through Velora is encrypted at rest using AES-256 and subject to strict RLS (Row Level Security) policies.
            </p>
         </div>
         <button className="relative z-10 px-6 py-3 bg-white border-[0.5px] border-border text-text-primary text-[13.5px] font-bold rounded-xl hover:bg-main transition-all shrink-0">
            View Trust Center
         </button>
      </div>
    </div>
  );
}
