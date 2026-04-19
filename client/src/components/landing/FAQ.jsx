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
      question: 'Do I need a WhatsApp Business API account to use Velora?',
      answer:
        'Yes — but we walk you through every step. Most businesses get approved within 48 hours, and we handle the technical setup guidance for you. If you get stuck, reach out and our team will help.',
    },
    {
      question: 'What about Instagram? Do I need a business account?',
      answer:
        "Yes. You'll need an Instagram Business Account connected to a Facebook Page. If you already run ads or have a business profile, you're likely already set. Setup takes under 10 minutes.",
    },
    {
      question: "Will my customers know they're talking to an AI?",
      answer:
        "Only if you want them to. You configure your AI persona — its name, its tone, and how it introduces itself. You can set it up as \"Aria from [Your Business]\" or any name and voice that fits your brand. You're always in control.",
    },
    {
      question: "What happens when the AI doesn't know the answer?",
      answer:
        'Velora escalates the conversation to your team automatically — with the full chat history attached. Your agent never has to ask "can you repeat your issue?" They pick up exactly where the AI left off.',
    },
    {
      question: 'Can Velora handle multiple languages?',
      answer:
        'Yes. The AI detects the language your customer is writing in and responds in the same language — no manual configuration needed. This works across 90+ languages including Arabic, Spanish, French, Portuguese, and many more.',
    },
    {
      question: 'Is my customer data secure?',
      answer:
        "All data is encrypted at rest (AES-256) and in transit (TLS 1.3). Your customer conversations are never used to train AI models without your explicit consent. Each business's data is completely isolated — no cross-account visibility, ever.",
    },
    {
      question: 'How is Velora different from Intercom or Freshdesk?',
      answer:
        "Those tools are built for enterprise ops teams with large budgets and months of setup time. Velora is built to be up and running in minutes — with WhatsApp and Instagram built in from day one, not as expensive add-ons. Our entry plan starts at ₹1,299/month. Intercom starts at ₹6,200+.",
    },
    {
      question: 'Can I try Velora before paying?',
      answer:
        'Yes — on the Starter plan. Starter includes a 7-day free trial with full access and no credit card required. You get the real product, not a limited demo. Growth and Scale plans start after checkout, but you can cancel any monthly plan before the next billing cycle.',
    },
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
