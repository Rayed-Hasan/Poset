import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MessageCircle, 
  Plus, 
  Zap, 
  ArrowRight,
  ShieldCheck,
  Globe,
  Loader2,
  X,
  Send,
  Unplug,
  CheckCircle2,
  ExternalLink,
  PlayCircle,
  BookOpen,
  HelpCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import WidgetPreview from '../../components/dashboard/WidgetPreview';
import { api } from '../../lib/api';
import { 
  useWorkspace,
  useIntegrations,
  useConnectWhatsApp,
  useDisconnectWhatsApp,
  useConnectInstagram,
  useDisconnectInstagram,
  useConnectSlack,
  useDisconnectSlack,
  useTestSlack,
  useTestWhatsApp,
  useTestInstagram,
  useBots,
} from '../../hooks/useApi';

// Slack icon inline SVG
function SlackIcon({ size = 20, className }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>
    </svg>
  );
}

function InstagramIcon({ size = 20, className }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
      <path d="M16 2H8C4.686 2 2 4.686 2 8v8c0 3.314 2.686 6 6 6h8c3.314 0 6-2.686 6-6V8c0-3.314-2.686-6-6-6zm4 14c0 2.206-1.794 4-4 4H8c-2.206 0-4-1.794-4-4V8c0-2.206 1.794-4 4-4h8c2.206 0 4 1.794 4 4v8z" />
      <path d="M12 7a5 5 0 1 0 5 5 5.006 5.006 0 0 0-5-5zm0 8a3 3 0 1 1 3-3 3.004 3.004 0 0 1-3 3z" />
      <circle cx="17.5" cy="6.5" r="1.5" />
    </svg>
  );
}

function WizardProgress({ step, labels }) {
  const totalSteps = labels.length;
  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">Step {step} of {totalSteps}</p>
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-light">{labels[step - 1]}</p>
      </div>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
      >
        {labels.map((_, index) => (
          <div
            key={index + 1}
            className={cn(
              'h-1.5 rounded-full border-[0.5px] transition-colors',
              step >= index + 1
                ? 'border-text-primary bg-text-primary'
                : 'border-border bg-main/50'
            )}
          />
        ))}
      </div>
    </div>
  );
}

const DEFAULT_HEALTH_WINDOW_HOURS = 24;

function getHealthWindowHours() {
  const rawValue = Number(import.meta.env.VITE_CHANNEL_HEALTH_WINDOW_HOURS);
  if (!Number.isFinite(rawValue)) return DEFAULT_HEALTH_WINDOW_HOURS;
  if (rawValue <= 0 || rawValue > 24 * 7) return DEFAULT_HEALTH_WINDOW_HOURS;
  return rawValue;
}

const HEALTHY_WINDOW_MS = getHealthWindowHours() * 60 * 60 * 1000;

function isChannelHealthy(status, lastTestedAt) {
  if (status !== 'connected' || !lastTestedAt) return false;
  const testedAt = Date.parse(lastTestedAt);
  if (Number.isNaN(testedAt)) return false;
  return Date.now() - testedAt <= HEALTHY_WINDOW_MS;
}

function formatLastVerified(lastTestedAt) {
  if (!lastTestedAt) return 'Never';
  const date = new Date(lastTestedAt);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ChannelsPage() {
  const navigate = useNavigate();
  const { data: workspace } = useWorkspace();
  const { data: integrations = [], isLoading } = useIntegrations();
  const { data: bots = [] } = useBots();
  const { mutate: connectWA, isPending: isConnectingWA } = useConnectWhatsApp();
  const { mutate: disconnectWA } = useDisconnectWhatsApp();
  const { mutate: connectIG, isPending: isConnectingIG } = useConnectInstagram();
  const { mutate: disconnectIG } = useDisconnectInstagram();
  const { mutate: connectSlack, isPending: isConnectingSlack } = useConnectSlack();
  const { mutate: disconnectSlack } = useDisconnectSlack();
  const { mutate: testSlack, isPending: isTestingSlack } = useTestSlack();
  const { mutate: testWhatsApp, isPending: isTestingWA } = useTestWhatsApp();
  const { mutate: testInstagram, isPending: isTestingIG } = useTestInstagram();

  const [showWAModal, setShowWAModal] = useState(false);
  const [showIGModal, setShowIGModal] = useState(false);
  const [showSlackModal, setShowSlackModal] = useState(false);
  const [showMigrationPanel, setShowMigrationPanel] = useState(false);
  const [isImportingTemplates, setIsImportingTemplates] = useState(false);
  const [waStep, setWAStep] = useState(1);
  const [igStep, setIGStep] = useState(1);
  const [slackStep, setSlackStep] = useState(1);
  const [waHelpOpen, setWAHelpOpen] = useState(false);
  const [igHelpOpen, setIGHelpOpen] = useState(false);
  const [waForm, setWAForm] = useState({ bot_id: '', meta_phone_number_id: '', meta_access_token: '' });
  const [igForm, setIGForm] = useState({ bot_id: '', instagram_business_account_id: '', instagram_page_id: '', instagram_access_token: '' });
  const [waTestRecipient, setWATestRecipient] = useState('');
  const [igTestRecipient, setIGTestRecipient] = useState('');
  const [waConnectedIntegrationId, setWAConnectedIntegrationId] = useState(null);
  const [igConnectedIntegrationId, setIGConnectedIntegrationId] = useState(null);
  const [slackForm, setSlackForm] = useState({ webhook_url: '', channel_name: '' });
  const [templateImportForm, setTemplateImportForm] = useState({
    waba_id: '',
    access_token: '',
    bot_id: '',
  });

  const openWAModal = () => {
    setWAStep(1);
    setWAHelpOpen(false);
    setWATestRecipient('');
    setWAConnectedIntegrationId(null);
    setShowWAModal(true);
  };

  const closeWAModal = () => {
    setShowWAModal(false);
    setWAStep(1);
    setWAHelpOpen(false);
    setWATestRecipient('');
    setWAConnectedIntegrationId(null);
    setWAForm({ bot_id: '', meta_phone_number_id: '', meta_access_token: '' });
  };

  const openIGModal = () => {
    setIGStep(1);
    setIGHelpOpen(false);
    setIGTestRecipient('');
    setIGConnectedIntegrationId(null);
    setShowIGModal(true);
  };

  const closeIGModal = () => {
    setShowIGModal(false);
    setIGStep(1);
    setIGHelpOpen(false);
    setIGTestRecipient('');
    setIGConnectedIntegrationId(null);
    setIGForm({ bot_id: '', instagram_business_account_id: '', instagram_page_id: '', instagram_access_token: '' });
  };

  const openSlackModal = () => {
    setSlackStep(1);
    setShowSlackModal(true);
  };

  const closeSlackModal = () => {
    setShowSlackModal(false);
    setSlackStep(1);
  };

  const API_BASE = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, '');
  const widgetScriptUrl = `${API_BASE}/widget/velora-widget.min.js`;
  const supportResources = {
    videoTutorial: import.meta.env.VITE_CHANNELS_VIDEO_URL || '/faq',
    whatsappGuide: import.meta.env.VITE_WHATSAPP_SETUP_GUIDE_URL || '/migrate/interakt',
    instagramGuide: import.meta.env.VITE_INSTAGRAM_SETUP_GUIDE_URL || '/migrate/zoko',
    support: import.meta.env.VITE_SUPPORT_CONTACT_URL || 'mailto:velora4services@gmail.com',
  };
  const snippetBot = bots[0];
  const embedSnippet = snippetBot
    ? `<script src="${widgetScriptUrl}" data-api-base="${API_BASE}" data-bot-key="${snippetBot.api_key}" data-color="#0A0A0A"></script>`
    : `<script src="${widgetScriptUrl}" data-api-base="${API_BASE}" data-bot-key="YOUR_BOT_KEY" data-color="#0A0A0A"></script>`;

  // Derive integration status from real data
  const waIntegration = integrations.find(i => i.channel === 'whatsapp' && i.status === 'connected');
  const igIntegration = integrations.find(i => (i.channel === 'instagram' || i.type === 'instagram') && i.status === 'connected');
  const slackIntegration = integrations.find(i => i.type === 'slack' && i.status === 'connected');

  const channels = [
    { 
      name: 'WhatsApp Business', 
      icon: MessageCircle,
      integration: waIntegration,
      status: waIntegration ? 'connected' : 'disconnected', 
      id: waIntegration?.meta_phone_number_id || '—', 
      platform: 'Meta Cloud API',
      color: 'text-accent-green-text',
      bg: 'bg-accent-green-bg/50',
      onConnect: openWAModal,
      onDisconnect: () => waIntegration && disconnectWA(waIntegration.id),
      lastTested: waIntegration?.last_tested_at || waIntegration?.connected_at || waIntegration?.created_at,
    },
    {
      name: 'Instagram Messaging',
      icon: InstagramIcon,
      integration: igIntegration,
      status: igIntegration ? 'connected' : 'disconnected',
      id: igIntegration?.config?.instagram_business_account_id || '—',
      platform: 'Meta Graph API',
      color: 'text-[#cf3a7d]',
      bg: 'bg-[#f8e8ef]/70',
      onConnect: openIGModal,
      onDisconnect: () => igIntegration && disconnectIG(igIntegration.id),
      lastTested: igIntegration?.last_tested_at || igIntegration?.connected_at || igIntegration?.created_at,
    },
    { 
      name: 'Slack Notifications', 
      icon: SlackIcon,
      integration: slackIntegration,
      status: slackIntegration ? 'connected' : 'disconnected', 
      id: slackIntegration?.config?.channel_name || '—', 
      platform: 'Incoming Webhooks',
      color: 'text-accent-purp-text',
      bg: 'bg-accent-purp-bg/50',
      onConnect: openSlackModal,
      onDisconnect: () => slackIntegration && disconnectSlack(slackIntegration.id),
      lastTested: slackIntegration?.last_tested_at || slackIntegration?.connected_at || slackIntegration?.created_at,
    },
  ];

  const waStepReady =
    waStep === 1
      ? Boolean(waForm.bot_id)
      : waStep === 2
      ? Boolean(waForm.meta_phone_number_id && waForm.meta_access_token)
      : true;

  const igStepReady =
    igStep === 1
      ? Boolean(igForm.bot_id)
      : igStep === 2
      ? Boolean(igForm.instagram_business_account_id && igForm.instagram_access_token)
      : true;

  const slackStepReady =
    slackStep === 1 ? Boolean(slackForm.webhook_url) : slackStep === 2 ? true : true;

  const handleWAConnect = () => {
    if (!waForm.bot_id || !waForm.meta_phone_number_id || !waForm.meta_access_token) return;
    connectWA(waForm, {
      onSuccess: (data) => {
        setWAConnectedIntegrationId(data.id);
        setWAStep(4);
      },
    });
  };

  const handleWANext = () => {
    if (!waStepReady) return;
    if (waStep < 3) {
      setWAStep((prev) => prev + 1);
      return;
    }
    handleWAConnect();
  };

  const handleWATest = () => {
    const integrationId = waConnectedIntegrationId || waIntegration?.id;
    if (!waTestRecipient || !integrationId) return;
    testWhatsApp({ 
      recipient_phone: waTestRecipient, 
      integration_id: integrationId 
    }, {
      onSuccess: () => {
        // Option to finish
      }
    });
  };

  const handleIGConnect = () => {
    if (!igForm.bot_id || !igForm.instagram_business_account_id || !igForm.instagram_access_token) return;
    connectIG(igForm, {
      onSuccess: (data) => {
        setIGConnectedIntegrationId(data.id);
        setIGStep(4);
      },
    });
  };

  const handleIGNext = () => {
    if (!igStepReady) return;
    if (igStep < 3) {
      setIGStep((prev) => prev + 1);
      return;
    }
    handleIGConnect();
  };

  const handleIGTest = () => {
    const integrationId = igConnectedIntegrationId || igIntegration?.id;
    if (!igTestRecipient || !integrationId) return;
    testInstagram({ 
      recipient_id: igTestRecipient, 
      integration_id: integrationId 
    });
  };

  const handleSlackConnect = () => {
    if (!slackForm.webhook_url) return;
    connectSlack(slackForm, {
      onSuccess: () => {
        closeSlackModal();
        setSlackForm({ webhook_url: '', channel_name: '' });
      },
    });
  };

  const handleSlackNext = () => {
    if (!slackStepReady) return;
    if (slackStep < 3) {
      setSlackStep((prev) => prev + 1);
      return;
    }
    handleSlackConnect();
  };

  const isMigrationWorkspace = Boolean(workspace?.signup_source?.includes('migration'));

  const handleImportTemplates = async () => {
    if (!templateImportForm.waba_id.trim() || !templateImportForm.access_token.trim()) {
      toast.error('WABA ID and Access Token are required to import templates.');
      return;
    }

    setIsImportingTemplates(true);

    try {
      const { data } = await api.post('/api/integrations/import-templates', {
        waba_id: templateImportForm.waba_id.trim(),
        access_token: templateImportForm.access_token.trim(),
        bot_id: templateImportForm.bot_id || undefined,
      });

      const imported = data?.imported ?? 0;
      const skipped = data?.skipped ?? 0;
      const failed = data?.failed ?? 0;

      toast.success(`Template import queued. Imported: ${imported}, Skipped: ${skipped}, Failed: ${failed}`);
      if (imported > 0) {
        setTemplateImportForm((prev) => ({ ...prev, access_token: '' }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Template import failed. Check your WABA credentials and try again.');
    } finally {
      setIsImportingTemplates(false);
    }
  };

  const openSupportResource = (url) => {
    if (!url) return;

    if (/^(https?:\/\/|mailto:)/i.test(url)) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    navigate(url);
  };

  return (
    <div className="animate-fade-in-up pb-20">
      <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
           <h1 className="text-[24px] font-bold text-text-primary tracking-[-0.6px] mb-1 font-inter">Omnichannel Nodes</h1>
           <p className="text-[13.5px] text-text-muted font-medium">Manage your active ingestion channels and connection infrastructure.</p>
        </div>
      </div>

      {!isMigrationWorkspace && (
        <div className="mb-6 rounded-[16px] border-[0.5px] border-dashed border-border bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-[12px] font-bold text-text-primary">Coming from Interakt or Zoko?</p>
              <p className="mt-1 text-[12px] text-text-muted font-medium">
                Import approved WhatsApp templates into your knowledge base and go live faster.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => navigate('/migrate/interakt')}
                className="rounded-lg border-[0.5px] border-border bg-main/20 px-3 py-1.5 text-[11px] font-bold text-text-secondary hover:text-text-primary"
              >
                Interakt Guide
              </button>
              <button
                onClick={() => navigate('/migrate/zoko')}
                className="rounded-lg border-[0.5px] border-border bg-main/20 px-3 py-1.5 text-[11px] font-bold text-text-secondary hover:text-text-primary"
              >
                Zoko Guide
              </button>
              <button
                onClick={() => setShowMigrationPanel((prev) => !prev)}
                className="rounded-lg border-[0.5px] border-border bg-white px-3 py-1.5 text-[11px] font-bold text-text-primary"
              >
                {showMigrationPanel ? 'Hide Importer' : 'Start Migration Guide →'}
              </button>
            </div>
          </div>

          {showMigrationPanel && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t-[0.5px] border-border pt-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">WABA ID</label>
                <input
                  type="text"
                  value={templateImportForm.waba_id}
                  onChange={(e) => setTemplateImportForm((prev) => ({ ...prev, waba_id: e.target.value }))}
                  placeholder="e.g. 108877665544332"
                  className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Access Token</label>
                <input
                  type="password"
                  value={templateImportForm.access_token}
                  onChange={(e) => setTemplateImportForm((prev) => ({ ...prev, access_token: e.target.value }))}
                  placeholder="EAA..."
                  className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Target Bot (optional)</label>
                <select
                  value={templateImportForm.bot_id}
                  onChange={(e) => setTemplateImportForm((prev) => ({ ...prev, bot_id: e.target.value }))}
                  className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary"
                >
                  <option value="">Auto-select from connected WhatsApp integration</option>
                  {bots.map((bot) => (
                    <option key={bot.id} value={bot.id}>{bot.name}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 flex items-center justify-between">
                <p className="text-[11px] text-text-muted font-medium">
                  Only approved templates are imported and queued for embedding.
                </p>
                <button
                  onClick={handleImportTemplates}
                  disabled={isImportingTemplates}
                  className="rounded-lg bg-text-primary px-4 py-2 text-[12px] font-bold text-shell disabled:opacity-60"
                >
                  {isImportingTemplates ? 'Importing...' : 'Import Templates'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Connection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-16">
        {isLoading ? (
          [...Array(2)].map((_, i) => (
            <div key={i} className="bg-white border-[0.5px] border-border rounded-[18px] p-6 shadow-sm animate-pulse h-[200px]" />
          ))
        ) : channels.map((ch, i) => {
          const healthy = isChannelHealthy(ch.status, ch.lastTested);

          return (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="group bg-white border-[0.5px] border-border rounded-[18px] p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden"
          >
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
                      <div className="flex items-center gap-1.5">
                         {healthy ? (
                           <>
                             <div className="w-1.5 h-1.5 rounded-full bg-accent-green-text animate-pulse" />
                             <span className="text-[10px] font-bold text-accent-green-text uppercase tracking-tighter">
                               Healthy
                             </span>
                           </>
                         ) : (
                           <>
                             <Zap size={10} className="text-text-light opacity-60" />
                             <span className="text-[10px] font-bold text-text-muted uppercase tracking-tighter">
                               Offline
                             </span>
                           </>
                         )}
                      </div>
                      <div className="text-[9px] text-text-light font-medium">
                        Last verified {formatLastVerified(ch.lastTested)}
                      </div>
                   </div>
                   {ch.status === 'connected' ? (
                     <div className="flex items-center gap-2">
                       {ch.name === 'Slack Notifications' && (
                         <button 
                           onClick={() => testSlack()}
                           disabled={isTestingSlack}
                           className="text-[11px] font-bold text-accent-purp-text hover:text-accent-purp-text/80 flex items-center gap-1 transition-colors"
                         >
                           {isTestingSlack ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                           Test
                         </button>
                       )}
                       <button 
                         onClick={ch.onDisconnect}
                         className="text-[11px] font-bold text-accent-red-text hover:text-accent-red-text/80 flex items-center gap-1 transition-colors"
                       >
                         <Unplug size={12} />
                         Disconnect
                       </button>
                     </div>
                   ) : (
                     <button 
                       onClick={ch.onConnect}
                       className="text-[11px] font-bold text-text-secondary hover:text-text-primary flex items-center gap-1 transition-colors"
                     >
                       Connect
                       <ArrowRight size={12} />
                     </button>
                   )}
                </div>
             </div>
          </motion.div>
              );
              })}

        <div className="bg-main/30 border-[0.5px] border-dashed border-border rounded-[18px] p-6 flex flex-col items-center justify-center text-center group cursor-pointer hover:bg-main/50 transition-all min-h-[190px]">
           <div className="w-12 h-12 rounded-full bg-white border-[0.5px] border-border flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-xs">
              <Plus size={20} className="text-text-light" />
           </div>
           <p className="text-[13px] font-bold text-text-primary mb-1">More Channels</p>
           <p className="text-[11px] text-text-muted font-medium">Email and SMS nodes coming next.</p>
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
        <WidgetPreview embedSnippet={embedSnippet} />
      </div>

      {/* Resources & Support Section */}
      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 bg-white border-[0.5px] border-border rounded-[20px] shadow-sm">
          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <PlayCircle size={20} />
          </div>
          <h3 className="text-[15px] font-bold text-text-primary mb-2">Video Walkthrough</h3>
          <p className="text-[12px] text-text-muted mb-4 leading-relaxed">Watch our 5-minute setup guide to get your first bot live on WhatsApp.</p>
          <button
            onClick={() => openSupportResource(supportResources.videoTutorial)}
            className="text-[11px] font-bold text-blue-600 flex items-center gap-1.5 hover:underline"
          >
            Watch Tutorial <ExternalLink size={12} />
          </button>
        </div>

        <div className="p-6 bg-white border-[0.5px] border-border rounded-[20px] shadow-sm">
          <div className="w-10 h-10 rounded-full bg-accent-green-bg text-accent-green-text flex items-center justify-center mb-4">
            <BookOpen size={20} />
          </div>
          <h3 className="text-[15px] font-bold text-text-primary mb-2">Quickstart Guides</h3>
          <p className="text-[12px] text-text-muted mb-4 leading-relaxed">Step-by-step documentation for Meta Business Manager configuration.</p>
          <div className="space-y-2">
            <button
              onClick={() => openSupportResource(supportResources.whatsappGuide)}
              className="text-[11px] font-bold text-text-primary flex items-center gap-1.5 hover:underline"
            >
              WhatsApp Setup Guide <ArrowRight size={12} />
            </button>
            <button
              onClick={() => openSupportResource(supportResources.instagramGuide)}
              className="text-[11px] font-bold text-text-primary flex items-center gap-1.5 hover:underline"
            >
              Instagram DM Setup <ArrowRight size={12} />
            </button>
          </div>
        </div>

        <div className="p-6 bg-white border-[0.5px] border-border rounded-[20px] shadow-sm">
          <div className="w-10 h-10 rounded-full bg-accent-purp-bg text-accent-purp-text flex items-center justify-center mb-4">
            <HelpCircle size={20} />
          </div>
          <h3 className="text-[15px] font-bold text-text-primary mb-2">Need Help?</h3>
          <p className="text-[12px] text-text-muted mb-4 leading-relaxed">Facing token errors or webhook issues? Our team is here to help.</p>
          <button
            onClick={() => openSupportResource(supportResources.support)}
            className="px-4 py-2 bg-main border-[0.5px] border-border rounded-lg text-[11px] font-bold text-text-primary hover:bg-main/50 transition-colors"
          >
            Contact Support
          </button>
        </div>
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
      </div>

      {/* WhatsApp Connect Modal */}
      <AnimatePresence>
        {showWAModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={closeWAModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-[20px] shadow-2xl w-full max-w-[520px] p-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button onClick={closeWAModal} className="absolute top-4 right-4 p-1 text-text-light hover:text-text-primary"><X size={18} /></button>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-[10px] bg-accent-green-bg text-accent-green-text flex items-center justify-center"><MessageCircle size={20} /></div>
                <h2 className="text-[18px] font-bold text-text-primary">Connect WhatsApp</h2>
              </div>

              <WizardProgress step={waStep} labels={['Assign Bot', 'Credentials', 'Review', 'Test Connection']} />

              {waStep === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Assign to Bot</label>
                    <select
                      value={waForm.bot_id}
                      onChange={(e) => setWAForm({ ...waForm, bot_id: e.target.value })}
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    >
                      <option value="">Select a bot...</option>
                      {bots.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <p className="text-[11px] text-text-muted font-medium">Choose the bot that should reply to incoming WhatsApp messages.</p>
                </div>
              )}

              {waStep === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Phone Number ID</label>
                    <button 
                      onClick={() => setWAHelpOpen(!waHelpOpen)}
                      className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <HelpCircle size={12} /> Where to find?
                    </button>
                  </div>
                  
                  {waHelpOpen && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      className="bg-blue-50/50 border-[0.5px] border-blue-100 rounded-[12px] p-4 space-y-3"
                    >
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] font-bold flex-shrink-0">1</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">Go to <b>Meta Business Suite</b> → <b>Tools</b> → <b>WhatsApp Manager</b>.</p>
                      </div>
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] font-bold flex-shrink-0">2</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">Under <b>Phone Numbers</b>, copy the <b>Phone Number ID</b> (not the WABA ID).</p>
                      </div>
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] font-bold flex-shrink-0">3</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">Generate a <b>System User Access Token</b> in Business Settings with <code>whatsapp_business_messaging</code> permissions.</p>
                      </div>
                    </motion.div>
                  )}

                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={waForm.meta_phone_number_id}
                      onChange={(e) => setWAForm({ ...waForm, meta_phone_number_id: e.target.value })}
                      placeholder="e.g. 102938475610293"
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Meta Access Token</label>
                    <input
                      type="password"
                      value={waForm.meta_access_token}
                      onChange={(e) => setWAForm({ ...waForm, meta_access_token: e.target.value })}
                      placeholder="EAA..."
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                </div>
              )}

              {waStep === 3 && (
                <div className="space-y-3 rounded-[12px] border-[0.5px] border-border bg-main/20 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Review</p>
                  <p className="text-[13px] font-bold text-text-primary">Bot: {bots.find((bot) => bot.id === waForm.bot_id)?.name || 'Not selected'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Phone Number ID: {waForm.meta_phone_number_id || 'Missing'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Token: {waForm.meta_access_token ? 'Provided' : 'Missing'}</p>
                </div>
              )}

              {waStep === 4 && (
                <div className="space-y-4">
                  <div className="p-4 bg-accent-green-bg/20 border-[0.5px] border-accent-green-text/20 rounded-[12px] flex items-center gap-3">
                    <CheckCircle2 size={20} className="text-accent-green-text" />
                    <div>
                      <p className="text-[13px] font-bold text-text-primary">Credentials Validated!</p>
                      <p className="text-[11px] text-text-muted">Your WhatsApp account is now connected to Velora.</p>
                    </div>
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Send Test Message</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={waTestRecipient}
                        onChange={(e) => setWATestRecipient(e.target.value)}
                        placeholder="Recipient phone (e.g. 919876543210)"
                        className="flex-1 bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                      />
                      <button 
                        onClick={handleWATest}
                        disabled={!waTestRecipient || isTestingWA || !(waConnectedIntegrationId || waIntegration?.id)}
                        className="px-4 bg-text-primary text-shell rounded-[10px] text-[12px] font-bold flex items-center gap-2 disabled:opacity-50"
                      >
                        {isTestingWA ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        Send
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => (waStep === 1 ? closeWAModal() : waStep === 4 ? closeWAModal() : setWAStep((prev) => prev - 1))}
                  className="flex-1 py-3 bg-white border-[0.5px] border-border text-text-primary text-[13px] font-bold rounded-xl"
                >
                  {waStep === 1 ? 'Cancel' : waStep === 4 ? 'Finish' : 'Back'}
                </button>
                {waStep < 4 && (
                  <motion.button
                    whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                    onClick={handleWANext}
                    disabled={!waStepReady || isConnectingWA}
                    className="flex-1 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    {waStep < 3 ? (
                      <>Continue <ArrowRight size={16} /></>
                    ) : isConnectingWA ? (
                      <><Loader2 size={16} className="animate-spin" /> Connecting...</>
                    ) : (
                      <><CheckCircle2 size={16} /> Connect WhatsApp</>
                    )}
                  </motion.button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instagram Connect Modal */}
      <AnimatePresence>
        {showIGModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={closeIGModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-[20px] shadow-2xl w-full max-w-[520px] p-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button onClick={closeIGModal} className="absolute top-4 right-4 p-1 text-text-light hover:text-text-primary"><X size={18} /></button>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-[10px] bg-[#f8e8ef] text-[#cf3a7d] flex items-center justify-center"><InstagramIcon size={20} /></div>
                <h2 className="text-[18px] font-bold text-text-primary">Connect Instagram</h2>
              </div>

              <WizardProgress step={igStep} labels={['Assign Bot', 'Credentials', 'Review', 'Test Connection']} />

              {igStep === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Assign to Bot</label>
                    <select
                      value={igForm.bot_id}
                      onChange={(e) => setIGForm({ ...igForm, bot_id: e.target.value })}
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    >
                      <option value="">Select a bot...</option>
                      {bots.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <p className="text-[11px] text-text-muted font-medium">This bot will respond to Instagram DMs for the connected account.</p>
                </div>
              )}

              {igStep === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Instagram Business Account ID</label>
                    <button 
                      onClick={() => setIGHelpOpen(!igHelpOpen)}
                      className="text-[10px] font-bold text-[#cf3a7d] hover:underline flex items-center gap-1"
                    >
                      <HelpCircle size={12} /> Setup steps
                    </button>
                  </div>

                  {igHelpOpen && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      className="bg-[#f8e8ef]/50 border-[0.5px] border-[#f8e8ef] rounded-[12px] p-4 space-y-3"
                    >
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-[#f8e8ef] text-[#cf3a7d] flex items-center justify-center text-[10px] font-bold flex-shrink-0">1</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">Ensure your Instagram is a <b>Business Account</b> and linked to a <b>Facebook Page</b>.</p>
                      </div>
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-[#f8e8ef] text-[#cf3a7d] flex items-center justify-center text-[10px] font-bold flex-shrink-0">2</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">In <b>Meta Events Manager</b> or <b>Graph Explorer</b>, find your <b>Instagram Business Account ID</b>.</p>
                      </div>
                      <div className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-[#f8e8ef] text-[#cf3a7d] flex items-center justify-center text-[10px] font-bold flex-shrink-0">3</div>
                        <p className="text-[11px] text-text-primary leading-relaxed">Use a token with <code>instagram_basic</code> and <code>instagram_manage_messages</code> permissions.</p>
                      </div>
                    </motion.div>
                  )}

                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={igForm.instagram_business_account_id}
                      onChange={(e) => setIGForm({ ...igForm, instagram_business_account_id: e.target.value })}
                      placeholder="e.g. 17841400000000000"
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Facebook Page ID (optional)</label>
                    <input
                      type="text"
                      value={igForm.instagram_page_id}
                      onChange={(e) => setIGForm({ ...igForm, instagram_page_id: e.target.value })}
                      placeholder="Used for advanced webhook mapping"
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Instagram Access Token</label>
                    <input
                      type="password"
                      value={igForm.instagram_access_token}
                      onChange={(e) => setIGForm({ ...igForm, instagram_access_token: e.target.value })}
                      placeholder="EAAG..."
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                </div>
              )}

              {igStep === 3 && (
                <div className="space-y-3 rounded-[12px] border-[0.5px] border-border bg-main/20 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Review</p>
                  <p className="text-[13px] font-bold text-text-primary">Bot: {bots.find((bot) => bot.id === igForm.bot_id)?.name || 'Not selected'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Business Account ID: {igForm.instagram_business_account_id || 'Missing'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Page ID: {igForm.instagram_page_id || 'Not set'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Token: {igForm.instagram_access_token ? 'Provided' : 'Missing'}</p>
                </div>
              )}

              {igStep === 4 && (
                <div className="space-y-4">
                  <div className="p-4 bg-accent-green-bg/20 border-[0.5px] border-accent-green-text/20 rounded-[12px] flex items-center gap-3">
                    <CheckCircle2 size={20} className="text-accent-green-text" />
                    <div>
                      <p className="text-[13px] font-bold text-text-primary">Credentials Validated!</p>
                      <p className="text-[11px] text-text-muted">Your Instagram account is now connected to Velora.</p>
                    </div>
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Send Test Message</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={igTestRecipient}
                        onChange={(e) => setIGTestRecipient(e.target.value)}
                        placeholder="Recipient Instagram ID (PSID)"
                        className="flex-1 bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                      />
                      <button 
                        onClick={handleIGTest}
                        disabled={!igTestRecipient || isTestingIG || !(igConnectedIntegrationId || igIntegration?.id)}
                        className="px-4 bg-text-primary text-shell rounded-[10px] text-[12px] font-bold flex items-center gap-2 disabled:opacity-50"
                      >
                        {isTestingIG ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        Send
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => (igStep === 1 ? closeIGModal() : igStep === 4 ? closeIGModal() : setIGStep((prev) => prev - 1))}
                  className="flex-1 py-3 bg-white border-[0.5px] border-border text-text-primary text-[13px] font-bold rounded-xl"
                >
                  {igStep === 1 ? 'Cancel' : igStep === 4 ? 'Finish' : 'Back'}
                </button>
                {igStep < 4 && (
                  <motion.button
                    whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                    onClick={handleIGNext}
                    disabled={!igStepReady || isConnectingIG}
                    className="flex-1 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    {igStep < 3 ? (
                      <>Continue <ArrowRight size={16} /></>
                    ) : isConnectingIG ? (
                      <><Loader2 size={16} className="animate-spin" /> Connecting...</>
                    ) : (
                      <><CheckCircle2 size={16} /> Connect Instagram</>
                    )}
                  </motion.button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slack Connect Modal */}
      <AnimatePresence>
        {showSlackModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={closeSlackModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-[20px] shadow-2xl w-full max-w-[520px] p-8 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button onClick={closeSlackModal} className="absolute top-4 right-4 p-1 text-text-light hover:text-text-primary"><X size={18} /></button>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-[10px] bg-accent-purp-bg text-accent-purp-text flex items-center justify-center"><SlackIcon size={20} /></div>
                <h2 className="text-[18px] font-bold text-text-primary">Connect Slack</h2>
              </div>

              <WizardProgress step={slackStep} labels={['Webhook', 'Settings', 'Review']} />

              {slackStep === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Incoming Webhook URL</label>
                    <input
                      type="url"
                      value={slackForm.webhook_url}
                      onChange={(e) => setSlackForm({ ...slackForm, webhook_url: e.target.value })}
                      placeholder="https://hooks.slack.com/services/T00.../B00.../xxx"
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                </div>
              )}

              {slackStep === 2 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Channel Name (optional)</label>
                    <input
                      type="text"
                      value={slackForm.channel_name}
                      onChange={(e) => setSlackForm({ ...slackForm, channel_name: e.target.value })}
                      placeholder="#sales-alerts"
                      className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all"
                    />
                  </div>
                  <p className="text-[11px] text-text-muted font-medium">Set a display channel name to make this integration easier to identify.</p>
                </div>
              )}

              {slackStep === 3 && (
                <div className="space-y-3 rounded-[12px] border-[0.5px] border-border bg-main/20 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Review</p>
                  <p className="text-[12px] text-text-secondary font-medium">Webhook URL: {slackForm.webhook_url ? 'Provided' : 'Missing'}</p>
                  <p className="text-[12px] text-text-secondary font-medium">Channel Name: {slackForm.channel_name || 'Not set'}</p>
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => (slackStep === 1 ? closeSlackModal() : setSlackStep((prev) => prev - 1))}
                  className="flex-1 py-3 bg-white border-[0.5px] border-border text-text-primary text-[13px] font-bold rounded-xl"
                >
                  {slackStep === 1 ? 'Cancel' : 'Back'}
                </button>
                <motion.button
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                  onClick={handleSlackNext}
                  disabled={!slackStepReady || isConnectingSlack}
                  className="flex-1 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                >
                  {slackStep < 3 ? (
                    <>Continue <ArrowRight size={16} /></>
                  ) : isConnectingSlack ? (
                    <><Loader2 size={16} className="animate-spin" /> Connecting...</>
                  ) : (
                    <><CheckCircle2 size={16} /> Connect Slack</>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
