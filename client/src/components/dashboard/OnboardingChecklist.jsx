// =============================================================================
// OnboardingChecklist.jsx
// In-dashboard activation tracker.
// Fetches real data to determine completion. Dismisses when all steps done.
// =============================================================================

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronRight, X, PlayCircle } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useApi } from "../../hooks/useApi";
import GuidedSetupModal from "./GuidedSetupModal";

const STEPS = [
  {
    id: "bot_created",
    title: "Create your first AI bot",
    desc: "Give your bot a name and persona.",
    href: "/dashboard/channels",
    cta: "Create Bot ->",
  },
  {
    id: "kb_uploaded",
    title: "Upload your knowledge base",
    desc: "Docs, URLs, or FAQs - the AI learns from your content.",
    href: "/dashboard/train",
    cta: "Add Content ->",
  },
  {
    id: "widget_customized",
    title: "Customize your chat widget",
    desc: "Set your brand color, greeting message, and avatar.",
    href: "/dashboard/channels",
    cta: "Customize ->",
  },
  {
    id: "widget_installed",
    title: "Install widget on your website",
    desc: "Copy the embed snippet and paste it into your site.",
    href: "/dashboard/channels",
    cta: "Get Snippet ->",
  },
  {
    id: "whatsapp_connected",
    title: "Connect WhatsApp",
    desc: "Link your WhatsApp Business account for AI sales automation.",
    href: "/dashboard/channels",
    cta: "Connect ->",
  },
];

export default function OnboardingChecklist() {
  const { workspace } = useAuthStore();
  const api = useApi();
  const navigate = useNavigate();
  const [steps, setSteps] = useState({});
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showGuidedSetup, setShowGuidedSetup] = useState(false);
  const [selfServeEnabled, setSelfServeEnabled] = useState(true);

  useEffect(() => {
    if (!workspace?.id) return;

    let isMounted = true;

    const fetchStatus = async () => {
      try {
        const ws = await api.get(`/api/workspaces/${workspace.id}`);
        const completed = ws.data?.data?.onboarding_steps_completed || {};
        const flags = ws.data?.data?.feature_flags || {};

        const bots = await api.get("/api/bots");
        const botCreated = (bots.data?.data?.length || 0) > 0;

        if (!isMounted) return;

        setSteps({
          ...completed,
          bot_created: botCreated || completed.bot_created,
        });
        setSelfServeEnabled(flags.self_serve_enabled !== false);

        if (ws.data?.data?.onboarding_completed) {
          setDismissed(true);
        }
      } catch {
        if (isMounted) {
          setSteps({});
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchStatus();

    return () => {
      isMounted = false;
    };
  }, [workspace?.id, api]);

  const completedCount = STEPS.filter((s) => steps[s.id]).length;
  const allDone = completedCount === STEPS.length;
  const progress = Math.round((completedCount / STEPS.length) * 100);

  useEffect(() => {
    if (!allDone || !workspace?.id) return;

    api
      .patch(`/api/workspaces/${workspace.id}`, { onboarding_completed: true })
      .catch(() => {});

    const timer = setTimeout(() => setDismissed(true), 3000);
    return () => clearTimeout(timer);
  }, [allDone, workspace?.id, api]);

  if (dismissed || loading) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10, height: 0 }}
        className="relative bg-surface border border-border rounded-2xl p-6 mb-6"
      >
        <button
          onClick={() => setDismissed(true)}
          className="absolute top-4 right-4 p-1 text-text-muted hover:text-text-primary transition-colors"
          aria-label="Dismiss checklist"
        >
          <X size={14} />
        </button>

        <div className="mb-5">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-[13px] font-bold text-text-primary uppercase tracking-widest">
              Get Started
            </h3>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => {
                  if (selfServeEnabled) {
                    setShowGuidedSetup(true);
                  }
                }}
                disabled={!selfServeEnabled}
                className={`text-[11px] font-bold flex items-center gap-1.5 ${
                  selfServeEnabled
                    ? 'text-blue-600 hover:underline'
                    : 'text-text-light cursor-not-allowed'
                }`}
              >
                <PlayCircle size={14} /> {selfServeEnabled ? 'Guided Walkthrough' : 'Concierge Managed'}
              </button>
              <span className="text-[11px] font-bold text-text-muted">
                {completedCount}/{STEPS.length} complete
              </span>
            </div>
          </div>
          <div className="h-1 bg-shell rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-text-primary rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>

        {selfServeEnabled ? (
          <GuidedSetupModal isOpen={showGuidedSetup} onClose={() => setShowGuidedSetup(false)} />
        ) : null}

        {!selfServeEnabled && (
          <div className="mb-3 rounded-xl border border-border bg-main/20 px-4 py-3">
            <p className="text-[12px] font-semibold text-text-primary">Concierge onboarding is enabled for this workspace.</p>
            <p className="mt-1 text-[11px] text-text-muted">
              Setup actions are managed by Velora operators. Reach out to your onboarding manager for progress updates.
            </p>
          </div>
        )}

        <div className="space-y-2">
          {STEPS.map((step) => {
            const done = Boolean(steps[step.id]);
            return (
              <motion.div
                key={step.id}
                layout
                className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${
                  done ? "opacity-50" : selfServeEnabled ? "hover:bg-shell cursor-pointer" : "opacity-75"
                }`}
                onClick={() => {
                  if (!done && selfServeEnabled) {
                    navigate(step.href);
                  }
                }}
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                    done ? "bg-text-primary border-text-primary" : "border-border"
                  }`}
                >
                  {done && <Check size={10} strokeWidth={3} className="text-shell" />}
                </div>

                <div className="flex-1 min-w-0">
                  <p className={`text-[13px] font-semibold ${done ? "line-through text-text-muted" : "text-text-primary"}`}>
                    {step.title}
                  </p>
                  {!done && <p className="text-[12px] text-text-muted mt-0.5">{step.desc}</p>}
                </div>

                {!done && (
                  <span className="text-[11px] font-semibold text-text-muted whitespace-nowrap flex items-center gap-1">
                    {selfServeEnabled ? step.cta : 'Concierge managed'} {selfServeEnabled ? <ChevronRight size={11} /> : null}
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>

        {allDone && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 p-3 bg-shell rounded-xl text-center text-[12px] font-semibold text-text-primary"
          >
            You are all set. Velora is live for your customers.
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
