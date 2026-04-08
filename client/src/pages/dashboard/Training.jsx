import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api';
import { cn } from '../../lib/utils';
import { 
  Upload, 
  Link as LinkIcon, 
  FileText, 
  Trash2, 
  Cpu, 
  File, 
  Plus, 
  AlertCircle,
  Database,
  Cloud,
  ChevronRight,
  Search,
  Bot,
  Loader2,
  Zap,
  CheckCircle2
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useBots, useKnowledge, useUploadKnowledgeFile, useUploadKnowledgeURL, useUploadKnowledgeFAQ, useDeleteKnowledge, useCreateBot } from '../../hooks/useApi';

export default function Training() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('files');
  const [urlInput, setUrlInput] = useState('');
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');

  // Fetch bots to get the active bot ID
  const { data: bots = [], isLoading: botsLoading } = useBots();
  const activeBotId = bots[0]?.id; // Use first bot

  // Fetch knowledge base items for this bot
  const { data: knowledge = [], isLoading, isError } = useKnowledge(activeBotId);

  // Mutations
  const uploadFileMutation = useUploadKnowledgeFile();
  const uploadURLMutation = useUploadKnowledgeURL();
  const uploadFAQMutation = useUploadKnowledgeFAQ();
  const deleteMutation = useDeleteKnowledge();
  const createBotMutation = useCreateBot();

  const handleFileUpload = (file) => {
    if (!activeBotId) return toast.error('No bot found. Create a bot first.');
    uploadFileMutation.mutate({ botId: activeBotId, file });
  };

  const handleCreateDefaultBot = () => {
    createBotMutation.mutate({
      name: 'Primary Agent',
      persona_prompt: 'You are a professional and helpful AI sales assistant.',
    });
  };

  const handleAddUrl = (e) => {
    e.preventDefault();
    if (!urlInput || !activeBotId) return;
    uploadURLMutation.mutate({ botId: activeBotId, url: urlInput }, {
      onSuccess: () => setUrlInput(''),
    });
  };

  const handleAddFAQ = (e) => {
    e.preventDefault();
    if (!faqQuestion || !faqAnswer || !activeBotId) return;
    uploadFAQMutation.mutate({ botId: activeBotId, question: faqQuestion, answer: faqAnswer }, {
      onSuccess: () => { setFaqQuestion(''); setFaqAnswer(''); },
    });
  };

  const handleRemoveItem = (id) => {
    if (!id) return;
    deleteMutation.mutate(id);
  };

  const currentCount = isLoading || isError ? 0 : knowledge.length;

  const tabs = [
    { id: 'files', label: 'Documents', icon: FileText },
    { id: 'urls', label: 'Website Links', icon: LinkIcon },
    { id: 'faqs', label: 'Q&A Pairs', icon: Database },
  ];

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1">AI Training</h1>
          <p className="text-[13px] text-text-muted">
            Upload documents, links, and FAQs to educate your AI agent.
          </p>
        </div>
        <div className="flex gap-3">
           <motion.div 
             whileHover={{ scale: 1.02 }}
             className="px-4 py-1.5 bg-white border-[0.5px] border-border rounded-[10px] text-[12px] font-bold text-text-primary flex items-center gap-2 shadow-sm"
           >
             <div className="w-5 h-5 rounded-full bg-accent-purp-bg flex items-center justify-center">
               <Cpu size={12} className="text-accent-purp-text" />
             </div>
             <span className="font-fira tabular-nums">{currentCount}</span>
             <span className="text-text-muted font-medium">Sources Active</span>
           </motion.div>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-6 items-start">
        
        {/* Main Content Area */}
        <div className="bg-white border-[0.5px] border-border rounded-[14px] overflow-hidden flex flex-col shadow-sm relative">
           
           {!botsLoading && !activeBotId && (
              <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] z-50 flex items-center justify-center p-8">
                <div className="max-w-sm text-center bg-white border border-border p-8 rounded-2xl shadow-2xl">
                   <div className="w-16 h-16 bg-accent-purp-bg rounded-2xl flex items-center justify-center mx-auto mb-6">
                      <Bot size={32} className="text-accent-purp-text" />
                   </div>
                   <h2 className="text-[18px] font-bold text-text-primary mb-2">No AI Agent detected</h2>
                   <p className="text-[13px] text-text-muted mb-8 leading-relaxed">
                      To begin training, you first need to initialize an AI worker instance in this workspace.
                   </p>
                   <button 
                      onClick={handleCreateDefaultBot}
                      disabled={createBotMutation.isPending}
                      className="w-full py-3 bg-text-primary text-shell text-[14px] font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-all disabled:opacity-50 shadow-lg"
                   >
                      {createBotMutation.isPending ? (
                        <><Loader2 size={18} className="animate-spin" /> Provisioning...</>
                      ) : (
                        <><Plus size={18} /> Initialize Agent</>
                      )}
                   </button>
                </div>
              </div>
           )}

           {/* Navigation Tabs */}
           <div className="flex border-b-[0.5px] border-sb bg-main/20 px-4 pt-4 gap-1">
              {tabs.map((tab) => (
                <button 
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "px-4 py-2.5 text-[12.5px] font-bold transition-all relative flex items-center gap-2 rounded-t-[10px]",
                    activeTab === tab.id 
                      ? "text-text-primary bg-white border-x-[0.5px] border-t-[0.5px] border-border translate-y-[0.5px]" 
                      : "text-text-muted hover:text-text-primary hover:bg-white/50"
                  )}
                >
                  <tab.icon size={15} strokeWidth={activeTab === tab.id ? 2.5 : 2} />
                  {tab.label}
                  {activeTab === tab.id && (
                    <motion.div layoutId="tab-underline" className="absolute bottom-[-0.5px] left-0 right-0 h-[2px] bg-white z-10" />
                  )}
                </button>
              ))}
           </div>

           <div className="p-8">
              <AnimatePresence mode="wait">
                {activeTab === 'files' && (
                  <motion.div 
                    key="files"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="space-y-6"
                  >
                    <input 
                      type="file" 
                      id="file-upload" 
                      className="hidden" 
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(e.target.files[0]);
                          e.target.value = null; // reset
                        }
                      }}
                      accept=".pdf,.docx,.txt,.csv"
                    />
                    <label 
                      htmlFor="file-upload"
                      className={cn(
                        "border-[1px] border-dashed border-border rounded-[14px] p-12 flex flex-col items-center justify-center text-center bg-main/20 hover:bg-main/40 transition-all cursor-pointer group hover:border-text-muted active:scale-[0.99]",
                        uploadFileMutation.isPending && "opacity-50 pointer-events-none"
                      )}
                    >
                       <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center shadow-md mb-5 group-hover:scale-110 transition-transform duration-500">
                          <Upload size={24} className="text-text-primary" />
                       </div>
                       <h3 className="text-[15px] font-bold text-text-primary mb-2">
                         {uploadFileMutation.isPending ? 'Uploading...' : 'Initialize knowledge upload'}
                       </h3>
                       <p className="text-[12.5px] text-text-muted max-w-[320px] leading-relaxed font-medium">
                          Select PDF, DOCX, or CSV files to enrich your agent's context window. (Max 10MB)
                       </p>
                    </label>
                    
                    <div className="grid grid-cols-2 gap-4">
                       <div className="p-4 rounded-[12px] bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 flex items-center gap-3">
                          <Zap size={18} className="text-accent-purp-text" />
                          <div>
                            <p className="text-[12px] font-bold text-text-primary">Vector Processing</p>
                            <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold">Automatic Indexing</p>
                          </div>
                       </div>
                       <div className="p-4 rounded-[12px] bg-accent-green-bg/30 border-[0.5px] border-accent-green-text/10 flex items-center gap-3">
                          <CheckCircle2 size={18} className="text-accent-green-text" />
                          <div>
                            <p className="text-[12px] font-bold text-text-primary">Safety Verification</p>
                            <p className="text-[10px] text-text-muted uppercase tracking-wider font-bold">WCAG Compliance</p>
                          </div>
                       </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'urls' && (
                  <motion.div 
                    key="urls"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                  >
                    <div className="p-6 bg-main/30 rounded-[14px] border-[0.5px] border-border">
                      <h4 className="text-[13px] font-bold text-text-primary mb-4 flex items-center gap-2">
                        <LinkIcon size={16} />
                        Ingest via URL
                      </h4>
                      <form onSubmit={handleAddUrl} className="flex gap-3">
                         <div className="relative flex-1 group">
                            <LinkIcon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-light group-focus-within:text-text-primary transition-colors" />
                            <input 
                               type="url" 
                               required
                               value={urlInput}
                               onChange={(e) => setUrlInput(e.target.value)}
                               disabled={uploadURLMutation.isPending}
                               placeholder="https://docs.velora.app/quick-start"
                               className="w-full pl-10 pr-4 py-2.5 bg-white border-[0.5px] border-border rounded-[10px] text-[13px] focus:outline-none focus:border-text-primary focus:ring-1 focus:ring-text-primary/10 text-text-primary placeholder-text-light transition-all disabled:opacity-50"
                            />
                         </div>
                         <button 
                            type="submit"
                            disabled={uploadURLMutation.isPending}
                            className="px-6 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] hover:bg-[#2a2a2a] transition-all active:scale-[0.97] whitespace-nowrap disabled:opacity-50 shadow-sm"
                         >
                            {uploadURLMutation.isPending ? 'Scraping...' : 'Add Interface'}
                         </button>
                      </form>
                      <div className="mt-5 flex items-start gap-3 p-3 bg-white border-[0.5px] border-border rounded-[10px]">
                        <AlertCircle size={15} className="text-accent-amb-text shrink-0 mt-0.5" />
                        <p className="text-[11px] text-text-muted leading-relaxed font-medium">
                          Our agent visits the link and extracts context from visible text. Redirects and session-based content may not be fully ingested.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'faqs' && (
                   <motion.div 
                     key="faqs"
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     exit={{ opacity: 0, scale: 0.98 }}
                     className="space-y-4"
                   >
                      <form onSubmit={handleAddFAQ} className="space-y-4">
                        <div className="space-y-3">
                          <input 
                            type="text" 
                            required
                            placeholder="e.g., What are your support hours?"
                            value={faqQuestion}
                            onChange={(e) => setFaqQuestion(e.target.value)}
                            className="w-full px-4 py-2 bg-white border-[0.5px] border-border rounded-[10px] text-[13px] text-text-primary focus:outline-none focus:border-text-primary"
                          />
                          <textarea 
                            required
                            placeholder="e.g., Our support is available 24/7."
                            value={faqAnswer}
                            onChange={(e) => setFaqAnswer(e.target.value)}
                            className="w-full px-4 py-2 bg-white border-[0.5px] border-border rounded-[10px] text-[13px] text-text-primary focus:outline-none focus:border-text-primary h-24 resize-none"
                          />
                        </div>
                        <button 
                           type="submit"
                           disabled={uploadFAQMutation.isPending}
                           className="w-full py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-[10px] hover:bg-[#2a2a2a] transition-all disabled:opacity-50 shadow-sm flex items-center justify-center gap-2"
                        >
                          <Plus size={16} />
                          {uploadFAQMutation.isPending ? 'Adding FAQ...' : 'Create Semantic FAQ Pair'}
                        </button>
                      </form>
                   </motion.div>
                )}
              </AnimatePresence>
           </div>
        </div>

        {/* Sidebar: Synced Knowledge List */}
        <div className="bg-white border-[0.5px] border-border rounded-[14px] flex flex-col overflow-hidden h-fit shadow-sm max-h-[600px] sticky top-8">
           <div className="px-5 py-4 border-b-[0.5px] border-sb bg-main/30 flex items-center justify-between shrink-0">
             <div className="flex items-center gap-2.5">
               <div className="w-2.5 h-2.5 rounded-full bg-accent-green-text animate-pulse" />
               <h3 className="text-[13px] font-bold text-text-primary uppercase tracking-wider">
                  Live Context
               </h3>
             </div>
             <button className="p-1.5 text-text-muted hover:text-text-primary hover:bg-white rounded-md transition-all">
                <Search size={15} />
             </button>
           </div>
           
           <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-hide">
             {isLoading && (
               <div className="space-y-3 p-2">
                 {[...Array(5)].map((_, i) => (
                   <div key={i} className="h-[52px] bg-main/50 rounded-[10px] animate-pulse w-full"></div>
                 ))}
               </div>
             )}

             {!isLoading && (isError || knowledge.length === 0) && (
               <div className="py-12 flex flex-col items-center justify-center text-center px-4">
                 <div className="w-12 h-12 rounded-full border border-dashed border-border flex items-center justify-center mb-4">
                   <Cloud size={24} className="text-text-light opacity-40" />
                 </div>
                 <p className="text-[13px] font-bold text-text-secondary mb-1">Knowledge Empty</p>
                 <p className="text-[11px] text-text-muted leading-relaxed">
                   {isError ? 'Context synchronization failure. Please verify connection.' : 'Inject documents or site links to begin training the model.'}
                 </p>
               </div>
             )}

             {!isLoading && !isError && knowledge.map((item) => (
                <motion.div 
                  key={item.id} 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 3 }}
                  className="p-3 rounded-[10px] border-[0.5px] border-transparent hover:border-border hover:bg-main/40 transition-all group flex items-start justify-between bg-main/10"
                >
                   <div className="flex gap-3 items-start min-w-0 pr-2">
                     <div className="w-8 h-8 rounded-[8px] bg-white border-[0.5px] border-border flex items-center justify-center shrink-0 shadow-xs text-text-muted group-hover:text-text-primary transition-colors">
                        {item.type === 'file' ? <File size={15} /> : item.type === 'faq' ? <FileText size={15} /> : <LinkIcon size={15} />}
                     </div>
                     <div className="min-w-0 pt-0.5">
                       <p className="text-[12.5px] font-bold text-text-primary truncate">{item.title}</p>
                       <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-fira font-bold text-text-light uppercase tracking-tight">{item.size || 'SYNCED'}</span>
                          <span className="w-1 h-1 rounded-full bg-border" />
                          <span className="text-[10px] font-bold text-accent-purp-text uppercase">Indexed</span>
                       </div>
                     </div>
                   </div>
                    <button 
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={deleteMutation.isPending}
                      className="text-text-muted hover:text-accent-red-text transition-all opacity-0 group-hover:opacity-100 p-1.5 hover:bg-accent-red-bg rounded-md disabled:opacity-30"
                    >
                      {deleteMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </button>
                </motion.div>
             ))}
           </div>

           <div className="p-4 border-t-[0.5px] border-sb bg-main/20">
             <button className="w-full py-2 bg-white border-[0.5px] border-border rounded-[8px] text-[11px] font-bold text-text-secondary hover:text-text-primary transition-all flex items-center justify-center gap-2 shadow-sm">
               Semantic Search Test
               <ChevronRight size={14} />
             </button>
           </div>
        </div>
      </div>
    </div>
  );
}
