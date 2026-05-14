import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../lib/api';
import { parseCheckoutIntent } from '../../lib/checkoutIntent';
import toast from 'react-hot-toast';
import { 
  Building2, 
  Sparkles, 
  Bot, 
  ArrowRight, 
  CheckCircle2,
  Globe,
  Zap,
  Layout,
  MessageSquare,
  Loader2
} from 'lucide-react';
import { cn } from '../../lib/utils';

export default function CreateWorkspace() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    personality: 'professional',
    goal: 'leads'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [migrationCredentials, setMigrationCredentials] = useState({
    meta_phone_number_id: '',
    meta_access_token: '',
    meta_business_account_id: '',
  });
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setWorkspace, loadWorkspaces, provisionLocalWorkspace } = useAuthStore();

  const hasCheckoutIntent =
    searchParams.has('plan') || searchParams.has('billing') || searchParams.has('autostart');
  const checkoutIntent = parseCheckoutIntent(searchParams);
  const signupSource = searchParams.get('source') || 'direct';
  const isMigration = signupSource.includes('migration');
  const isPostPayment = searchParams.get('post_payment') === '1';

  const routeAfterWorkspaceCreated = (supportsCheckout = true) => {
    // If this is post-payment from quick setup, go to dashboard
    if (isPostPayment) {
      navigate('/dashboard');
      return;
    }

    if (supportsCheckout && hasCheckoutIntent && checkoutIntent.autostart) {
      const billingParams = new URLSearchParams({
        upgrade: checkoutIntent.plan,
        billing: checkoutIntent.billing,
        autostart: '1',
      });

      navigate(`/dashboard/billing?${billingParams.toString()}`);
      return;
    }

    navigate('/dashboard');
  };

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      // Final step — create workspace + bot via API
      setIsSubmitting(true);
      setError('');
      try {
        const wsName = formData.name.trim() || 'My Workspace';
        const slug = wsName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString(36);

        const { data: wsResponse } = await api.post('/api/workspaces', {
          name: wsName,
          slug,
          primary_channel: isMigration ? 'whatsapp' : 'widget',
          signup_source: signupSource,
        });

        const workspace = wsResponse?.data;
        if (workspace) {
          setWorkspace(workspace);
          localStorage.setItem('workspaceId', workspace.id);
          let createdBotId = null;
          let migrationConnectWarning = '';

          // Create a default bot
          try {
            const personaMap = {
              professional: 'You are a professional and courteous AI sales assistant. Be executive and solution-focused.',
              friendly: 'You are a warm and friendly AI assistant. Be conversational and empathetic.',
              bold: 'You are a bold and direct AI sales agent. Be goal-oriented and confident.',
              global: 'You are an adaptive multilingual AI assistant. Match the customer\'s language and tone.',
            };

            const { data: botResponse } = await api.post('/api/bots', {
              name: `${wsName} Agent`,
              persona_prompt: personaMap[formData.personality] || personaMap.professional,
            });

            createdBotId = botResponse?.data?.id || null;

            const hasMigrationCredentials = Boolean(
              migrationCredentials.meta_phone_number_id.trim() && migrationCredentials.meta_access_token.trim()
            );

            if (isMigration && hasMigrationCredentials && createdBotId) {
              try {
                await api.post('/api/integrations/whatsapp/connect', {
                  bot_id: createdBotId,
                  meta_phone_number_id: migrationCredentials.meta_phone_number_id.trim(),
                  meta_access_token: migrationCredentials.meta_access_token.trim(),
                  meta_business_account_id: migrationCredentials.meta_business_account_id.trim() || undefined,
                });
              } catch (connectErr) {
                migrationConnectWarning =
                  connectErr?.response?.data?.error ||
                  'Workspace created, but WhatsApp connection could not be completed. Finish setup in Channels.';
              }
            }
          } catch (botErr) {
            console.warn('[Onboarding] Bot creation failed (non-fatal):', botErr);
            if (isMigration && migrationCredentials.meta_phone_number_id.trim() && migrationCredentials.meta_access_token.trim()) {
              migrationConnectWarning = 'Workspace created, but WhatsApp connection is pending because bot provisioning failed. Connect it from Channels.';
            }
          }

          if (migrationConnectWarning) {
            toast.error(migrationConnectWarning);
          }

          await loadWorkspaces();
        }

        routeAfterWorkspaceCreated(true);
      } catch (err) {
        console.error('[Onboarding] Error:', err);

        const status = err?.response?.status;
        const shouldFallbackToLocal = !err?.response || [401, 403, 404, 500, 502, 503].includes(status);

        if (shouldFallbackToLocal) {
          const wsName = formData.name.trim() || 'My Workspace';
          provisionLocalWorkspace(wsName, { onlyIfMissing: false });
          routeAfterWorkspaceCreated(false);
          return;
        }

        setError(err.response?.data?.error || 'Failed to create workspace.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const steps = [
    { id: 1, title: 'Identity', desc: 'Define your workspace' },
    { id: 2, title: 'Intelligence', desc: 'Define your agent' },
    { id: 3, title: 'Ready', desc: 'Launch console' }
  ];

  return (
    <div className="min-h-screen bg-shell flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorative Mesh */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,#f0f0f0,transparent)] pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-accent-purp-bg via-text-primary to-accent-green-bg opacity-30" />

      <div className="w-full max-w-[560px] relative z-10">
        {/* Progress Bar */}
        <div className="flex justify-between mb-12 relative px-4">
           <div className="absolute top-1/2 left-0 w-full h-[1px] bg-border -translate-y-1/2 z-0" />
           {steps.map((s) => (
             <div key={s.id} className="relative z-10 flex flex-col items-center">
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-all border shadow-sm",
                  step >= s.id ? "bg-text-primary text-white border-text-primary scale-110" : "bg-white text-text-light border-border"
                )}>
                  {step > s.id ? <CheckCircle2 size={16} /> : s.id}
                </div>
                <div className="absolute -bottom-7 whitespace-nowrap text-center">
                  <p className={cn("text-[10px] font-bold uppercase tracking-widest", step === s.id ? "text-text-primary" : "text-text-light")}>
                    {s.title}
                  </p>
                </div>
             </div>
           ))}
        </div>

        <div className="bg-white border-[0.5px] border-border rounded-[24px] shadow-2xl p-8 lg:p-12 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center">
                   <div className="w-16 h-16 bg-main rounded-[20px] flex items-center justify-center mx-auto mb-6 shadow-xs border-[0.5px] border-border">
                      <Building2 size={32} className="text-text-primary" />
                   </div>
                   <h2 className="text-[26px] font-bold text-text-primary tracking-tight mb-2">Workspace Identity</h2>
                   <p className="text-[14px] text-text-muted font-medium">What should we call your intelligence center?</p>
                </div>

                <div className="space-y-5">
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Workspace Name</label>
                      <input 
                        type="text" 
                        autoFocus
                        placeholder="e.g. Acme Sales Group"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-main/30 border-[0.5px] border-border rounded-xl px-5 py-3.5 text-[15px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-sm"
                      />
                   </div>
                   {isMigration ? (
                     <div className="space-y-4">
                       <div className="p-4 bg-accent-green-bg/30 border-[0.5px] border-accent-green-text/10 rounded-xl flex gap-3">
                         <CheckCircle2 size={18} className="text-accent-green-text shrink-0 mt-0.5" />
                         <p className="text-[11.5px] text-text-secondary leading-relaxed font-bold">
                           We detected you&apos;re migrating from {signupSource.replace('_migration', '')}. Add your existing Meta credentials below and we&apos;ll connect WhatsApp during setup.
                         </p>
                       </div>

                       <div className="space-y-3">
                         <div className="space-y-1.5">
                           <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Phone Number ID</label>
                           <input
                             type="text"
                             value={migrationCredentials.meta_phone_number_id}
                             onChange={(e) => setMigrationCredentials((prev) => ({ ...prev, meta_phone_number_id: e.target.value }))}
                             placeholder="e.g. 102938475610293"
                             className="w-full bg-main/30 border-[0.5px] border-border rounded-xl px-5 py-3 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-sm"
                           />
                         </div>
                         <div className="space-y-1.5">
                           <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Access Token</label>
                           <input
                             type="password"
                             value={migrationCredentials.meta_access_token}
                             onChange={(e) => setMigrationCredentials((prev) => ({ ...prev, meta_access_token: e.target.value }))}
                             placeholder="EAA..."
                             className="w-full bg-main/30 border-[0.5px] border-border rounded-xl px-5 py-3 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-sm"
                           />
                         </div>
                         <div className="space-y-1.5">
                           <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Business Account ID (optional)</label>
                           <input
                             type="text"
                             value={migrationCredentials.meta_business_account_id}
                             onChange={(e) => setMigrationCredentials((prev) => ({ ...prev, meta_business_account_id: e.target.value }))}
                             placeholder="Used for template migration and reconciliation"
                             className="w-full bg-main/30 border-[0.5px] border-border rounded-xl px-5 py-3 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary focus:bg-white transition-all shadow-sm"
                           />
                         </div>
                       </div>

                       <p className="text-[11px] text-text-muted font-medium">
                         Don&apos;t have credentials right now? Continue setup and connect WhatsApp later from Channels.
                       </p>
                     </div>
                   ) : (
                     <div className="p-4 bg-accent-purp-bg/30 border-[0.5px] border-accent-purp-text/10 rounded-xl flex gap-3">
                       <Sparkles size={18} className="text-accent-purp-text shrink-0 mt-0.5" />
                       <p className="text-[11.5px] text-text-secondary leading-relaxed font-bold italic">
                         Start with your website chat widget. Add WhatsApp and Instagram later from the Channels page.
                       </p>
                     </div>
                   )}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="text-center">
                   <div className="w-16 h-16 bg-main rounded-[20px] flex items-center justify-center mx-auto mb-6 shadow-xs border-[0.5px] border-border">
                      <Bot size={32} className="text-accent-purp-text" />
                   </div>
                   <h2 className="text-[26px] font-bold text-text-primary tracking-tight mb-2">Agent Persona</h2>
                   <p className="text-[14px] text-text-muted font-medium">How should your primary agent interact?</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {[
                    { id: 'professional', label: 'Professional', icon: Layout, desc: 'Courteous, executive tone' },
                    { id: 'friendly', label: 'Friendly', icon: MessageSquare, desc: 'Warm, conversational' },
                    { id: 'bold', label: 'Bold', icon: Zap, desc: 'Direct, goal-oriented' },
                    { id: 'global', label: 'Global', icon: Globe, desc: 'Multi-lingual adaptive' }
                  ].map((p) => (
                    <button 
                      key={p.id}
                      onClick={() => setFormData({...formData, personality: p.id})}
                      className={cn(
                        "p-4 rounded-xl border-[0.5px] text-left transition-all group",
                        formData.personality === p.id 
                          ? "bg-text-primary border-text-primary shadow-lg" 
                          : "bg-white border-border hover:border-text-primary/30"
                      )}
                    >
                      <p.icon size={20} className={cn("mb-3", formData.personality === p.id ? "text-white" : "text-text-light group-hover:text-text-primary")} />
                      <p className={cn("text-[13px] font-bold mb-1", formData.personality === p.id ? "text-white" : "text-text-primary")}>{p.label}</p>
                      <p className={cn("text-[10px] font-medium leading-tight", formData.personality === p.id ? "text-white/60" : "text-text-muted")}>{p.desc}</p>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-4"
              >
                <div className="w-20 h-20 bg-accent-green-bg/50 rounded-full flex items-center justify-center mx-auto mb-8 animate-pulse shadow-xl">
                   <CheckCircle2 size={40} className="text-accent-green-text" />
                </div>
                <h2 className="text-[28px] font-bold text-text-primary tracking-tight mb-3">All systems operational</h2>
                <p className="text-[14px] text-text-muted font-medium leading-relaxed max-w-[320px] mx-auto mb-10">
                  Your workspace **{formData.name || 'Velora Instance'}** has been provisioned with a **{formData.personality}** agent core.
                </p>
                
                <div className="space-y-3">
                   <div className="flex items-center gap-3 p-4 bg-main/40 rounded-xl border-[0.5px] border-border text-left">
                      <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center border-[0.5px] border-border text-text-primary shadow-sm">
                        <Layout size={16} />
                      </div>
                      <div>
                        <p className="text-[12px] font-bold text-text-primary">Admin Console</p>
                        <p className="text-[10px] text-text-muted font-bold uppercase tracking-tighter">Ready for deployment</p>
                      </div>
                   </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-12">
            {error && (
               <div className="mb-4 p-4 text-center bg-accent-red-bg border border-accent-red-text/20 rounded-xl text-accent-red-text text-[12px] font-bold">
                 {error}
               </div>
            )}
            <motion.button 
              whileHover={{ scale: isSubmitting ? 1 : 1.02 }}
              whileTap={{ scale: isSubmitting ? 1 : 0.98 }}
              onClick={handleNext}
              disabled={isSubmitting}
              className="w-full py-4 bg-text-primary text-shell text-[14px] font-bold rounded-xl flex items-center justify-center gap-3 shadow-xl transition-all disabled:opacity-50"
            >
              {isSubmitting ? (
                 <><Loader2 size={18} className="animate-spin" /> Creating...</>
              ) : step === 1 ? 'Configure Intelligence' : step === 2 ? 'Finalize Setup' : 'Enter Dashboard'}
              {!isSubmitting && <ArrowRight size={18} />}
            </motion.button>
            {step === 1 && (
               <p className="text-[11px] text-text-light text-center mt-6 font-medium">
                 You can change these variables later in your Workspace Settings.
               </p>
            )}
          </div>
        </div>
      </div>

      <div className="absolute top-8 right-8 flex items-center gap-4 text-[11px] font-bold text-text-light uppercase tracking-widest hidden md:flex">
         <span className="flex items-center gap-1.5"><Globe size={14} /> Production Instance</span>
         <span className="w-[1px] h-3 bg-border" />
         <span>Build 1.2.0-Alpha</span>
      </div>
    </div>
  );
}
