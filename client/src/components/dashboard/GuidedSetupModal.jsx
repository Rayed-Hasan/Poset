import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  ArrowRight, 
  CheckCircle2, 
  Bot, 
  FileText, 
  MessageCircle, 
  Layout, 
  ChevronRight,
  PlayCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';

const SETUP_STEPS = [
  {
    title: "The Vision",
    icon: Bot,
    content: "Velora is your 24/7 AI sales workforce. In the next 5 minutes, we'll transform your knowledge into a high-converting messaging agent.",
    video: "What to upload and why"
  },
  {
    title: "AI Training",
    icon: FileText,
    content: "Upload your PDFs, website links, or FAQs. Our RAG engine extracts intent and facts to ensure your bot never hallucinate.",
    video: "How to fill the template quickly"
  },
  {
    title: "Omnichannel Connection",
    icon: MessageCircle,
    content: "Connect WhatsApp or Instagram. This is your bot's home. We'll guide you through Meta's setup step-by-step.",
    video: "Good vs bad examples"
  },
  {
    title: "Quality Control",
    icon: Layout,
    content: "Test your bot's personality and accuracy. Iterate until it speaks exactly like your best salesperson.",
    video: "How to test response quality"
  }
];

export default function GuidedSetupModal({ isOpen, onClose }) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const nextStep = () => {
    if (currentStep < SETUP_STEPS.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const step = SETUP_STEPS[currentStep];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white rounded-[24px] shadow-2xl w-full max-w-[560px] overflow-hidden relative"
        >
          <button 
            onClick={onClose}
            className="absolute top-6 right-6 p-1 text-text-light hover:text-text-primary z-10"
          >
            <X size={20} />
          </button>

          <div className="p-10">
            <div className="flex items-center gap-2 mb-8">
              {SETUP_STEPS.map((_, idx) => (
                <div 
                  key={idx}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-all duration-500",
                    idx <= currentStep ? "bg-text-primary" : "bg-main"
                  )}
                />
              ))}
            </div>

            <div className="mb-10">
              <div className="w-14 h-14 rounded-2xl bg-main flex items-center justify-center mb-6 text-text-primary">
                <step.icon size={28} />
              </div>
              <h2 className="text-[24px] font-bold text-text-primary mb-3">{step.title}</h2>
              <p className="text-[15px] text-text-muted leading-relaxed font-medium">
                {step.content}
              </p>
            </div>

            <div className="bg-main/30 rounded-[16px] p-5 mb-10 flex items-center justify-between group cursor-pointer hover:bg-main/50 transition-all border-[0.5px] border-border/50">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-text-primary shadow-sm group-hover:scale-110 transition-transform">
                  <PlayCircle size={20} />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-text-muted uppercase tracking-widest">Walkthrough Video</p>
                  <p className="text-[13px] font-bold text-text-primary">{step.video}</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-text-light" />
            </div>

            <div className="flex gap-4">
              <button
                onClick={onClose}
                className="flex-1 py-4 bg-white border-[0.5px] border-border text-text-primary text-[14px] font-bold rounded-xl"
              >
                Skip for now
              </button>
              <button
                onClick={nextStep}
                className="flex-1 py-4 bg-text-primary text-shell text-[14px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all"
              >
                {currentStep === SETUP_STEPS.length - 1 ? 'Get Started' : 'Next Step'}
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
          
          <div className="bg-main/20 px-10 py-4 flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-widest">Velora Concierge</span>
            <span className="text-[11px] font-bold text-text-primary hover:underline cursor-pointer">Upgrade for 1-on-1 setup →</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
