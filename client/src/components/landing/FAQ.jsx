import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

const FAQItem = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-[#d8cfbf] last:border-0 overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-6 flex items-center justify-between text-left group"
      >
        <span className="text-[17px] font-semibold text-[#161512] group-hover:text-[#000000] transition-colors">
          {question}
        </span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          className="text-[#756d5f] group-hover:text-[#161512] transition-colors"
        >
          <ChevronDown size={20} />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          >
            <div className="pb-6 text-[#5f584d] leading-[1.75] text-[15px]">
              {answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const FAQ = () => {
  const faqs = [
    {
      question: 'Do I need a WhatsApp Business API account?',
      answer: 'Yes — but we walk you through the Meta verification process during onboarding. Most businesses are approved within 48 hours.'
    },
    {
      question: 'Can Velora handle multiple languages?',
      answer: 'Yes. The AI responds in the same language your customer writes in — no configuration needed.'
    },
    {
      question: 'What happens when the AI doesn\'t know the answer?',
      answer: 'Velora escalates to your human agents automatically, passing the full conversation context so they can pick up exactly where the AI left off.'
    },
    {
      question: 'Is my customer data safe?',
      answer: 'All data is encrypted at rest (AES-256) and in transit (TLS 1.3). We never train our models on your customer conversations. Each business\'s data is fully isolated.'
    },
    {
      question: 'Can I try it without a credit card?',
      answer: 'Yes. Starter includes a 7-day free trial with full features and no credit card required. Growth and Scale start after checkout.'
    },
    {
      question: 'How is Velora different from Intercom or Zendesk?',
      answer: 'Those tools are built for enterprise budgets. Velora is built for small businesses that need WhatsApp-native automation, AI included, and predictable India-first pricing.'
    }
  ];

  return (
    <section id="faq" className="bg-[#f1eadf] py-28 px-6 relative">
      <div className="max-w-3xl mx-auto relative z-10">
        <div className="text-center mb-16">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-[#756d5f] font-semibold tracking-[0.16em] text-[11px] uppercase mb-4"
          >
            FAQ
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-[2rem] md:text-[2.8rem] font-semibold text-[#161512] mb-6 tracking-[-0.02em]"
          >
            Questions? We've got answers.
          </motion.h2>
        </div>

        <div className="bg-[#fffdf8] border border-[#d8cfbf] rounded-3xl p-8">
          {faqs.map((faq, idx) => (
            <FAQItem key={idx} {...faq} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default FAQ;
