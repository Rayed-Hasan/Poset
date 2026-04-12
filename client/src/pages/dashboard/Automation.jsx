import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Workflow, Zap, Bot, Plus, Trash2, Power, PowerOff, 
  Loader2, X, CheckCircle2, AlertCircle, Clock, 
  Activity, Hash, ArrowRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { 
  useAutomationRules, useCreateRule, useDeleteRule, 
  useToggleRule, useAutomationLogs, useAutomationStats 
} from '../../hooks/useApi';

const TRIGGERS = [
  { value: 'onLeadScoreIncreased', label: 'Lead Score Increased' },
  { value: 'onSalesStageUpdated', label: 'Sales Stage Updated' },
  { value: 'onNewMessage', label: 'New Message Received' },
];

const ACTION_TYPES = [
  { value: 'slack', label: 'Slack Alert' },
  { value: 'email', label: 'Email Notification' },
  { value: 'webhook', label: 'Webhook POST' },
];

const OPERATORS = [
  { value: 'eq', label: '= equals' },
  { value: 'neq', label: '≠ not equal' },
  { value: 'gt', label: '> greater than' },
  { value: 'gte', label: '≥ greater or equal' },
  { value: 'lt', label: '< less than' },
  { value: 'lte', label: '≤ less or equal' },
  { value: 'contains', label: 'contains' },
];

export default function Automation() {
  const [activeView, setActiveView] = useState('rules'); // rules | logs
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { data: rulesData, isLoading: rulesLoading } = useAutomationRules();
  const { data: logsData, isLoading: logsLoading } = useAutomationLogs({ limit: 20 });
  const { data: stats } = useAutomationStats();
  const { mutate: deleteRule } = useDeleteRule();
  const { mutate: toggleRule } = useToggleRule();

  const rules = rulesData?.data || [];
  const logs = logsData?.data || [];

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary tracking-[-.5px] mb-1 font-inter">Automation Engine</h1>
          <p className="text-[13px] text-text-muted font-medium">
            Create If-This-Then-That rules to automate lead alerts and notifications.
          </p>
        </div>
        <motion.button 
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={() => setShowCreateModal(true)}
          className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg"
        >
          <Plus size={16} strokeWidth={2.5} />
          New Rule
        </motion.button>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Active Rules', value: stats?.active_rules ?? '—', icon: Workflow, color: 'text-accent-green-text' },
          { label: 'Total Runs', value: stats?.total_runs ?? '—', icon: Activity, color: 'text-accent-purp-text' },
          { label: 'Success Rate', value: stats?.success_rate != null ? `${stats.success_rate}%` : '—', icon: CheckCircle2, color: 'text-accent-green-text' },
          { label: 'Last 24h', value: stats?.runs_last_24h ?? '—', icon: Clock, color: 'text-accent-amb-text' },
        ].map((s, i) => (
          <div key={i} className="bg-white border-[0.5px] border-border rounded-[14px] p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <s.icon size={14} className={s.color} />
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">{s.label}</span>
            </div>
            <p className="text-[22px] font-bold text-text-primary font-mono">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1 mb-6 bg-main/50 rounded-[10px] p-1 w-fit">
        {['rules', 'logs'].map(tab => (
          <button key={tab} onClick={() => setActiveView(tab)} className={cn(
            "px-4 py-2 rounded-[8px] text-[12px] font-bold transition-all capitalize",
            activeView === tab ? "bg-white text-text-primary shadow-sm" : "text-text-muted hover:text-text-primary"
          )}>
            {tab === 'rules' ? `Rules (${rules.length})` : `Execution Logs (${logs.length})`}
          </button>
        ))}
      </div>

      {/* Rules List */}
      {activeView === 'rules' && (
        <div className="space-y-3">
          {rulesLoading ? (
            [...Array(3)].map((_, i) => (
              <div key={i} className="bg-white border-[0.5px] border-border rounded-[14px] p-5 animate-pulse h-[100px]" />
            ))
          ) : rules.length === 0 ? (
            <div className="bg-white border-[0.5px] border-border rounded-[18px] p-12 text-center">
              <div className="w-16 h-16 bg-main rounded-full flex items-center justify-center mx-auto mb-4 border-[0.5px] border-border">
                <Workflow size={28} className="text-text-light opacity-30" />
              </div>
              <h3 className="text-[16px] font-bold text-text-primary mb-2">No automation rules yet</h3>
              <p className="text-[13px] text-text-muted max-w-[320px] mx-auto mb-6">Create your first rule to automatically notify your team when high-intent leads appear.</p>
              <button onClick={() => setShowCreateModal(true)} className="px-5 py-2.5 bg-text-primary text-shell text-[13px] font-bold rounded-xl inline-flex items-center gap-2">
                <Plus size={16} /> Create First Rule
              </button>
            </div>
          ) : rules.map((rule) => (
            <motion.div 
              key={rule.id}
              initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
              className="bg-white border-[0.5px] border-border rounded-[14px] p-5 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className={cn("w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0",
                    rule.is_active ? "bg-accent-green-bg text-accent-green-text" : "bg-main text-text-light"
                  )}>
                    <Zap size={18} fill={rule.is_active ? "currentColor" : "none"} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-bold text-text-primary truncate">{rule.name}</h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[10px] font-bold text-text-muted bg-main px-2 py-0.5 rounded-full uppercase tracking-wider">
                        {TRIGGERS.find(t => t.value === rule.trigger)?.label || rule.trigger}
                      </span>
                      <ArrowRight size={10} className="text-text-light" />
                      <span className="text-[10px] font-bold text-accent-purp-text bg-accent-purp-bg/50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        {rule.action_type}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => toggleRule(rule.id)}
                    className={cn("p-2 rounded-[8px] border-[0.5px] transition-all", 
                      rule.is_active ? "border-accent-green-text/20 text-accent-green-text hover:bg-accent-green-bg/30" : "border-border text-text-muted hover:bg-main"
                    )}
                    title={rule.is_active ? 'Pause rule' : 'Activate rule'}
                  >
                    {rule.is_active ? <Power size={14} /> : <PowerOff size={14} />}
                  </button>
                  <button 
                    onClick={() => { if (confirm('Delete this rule?')) deleteRule(rule.id); }}
                    className="p-2 rounded-[8px] border-[0.5px] border-accent-red-text/20 text-accent-red-text hover:bg-accent-red-bg/30 transition-all"
                    title="Delete rule"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Logs View */}
      {activeView === 'logs' && (
        <div className="space-y-2">
          {logsLoading ? (
            [...Array(5)].map((_, i) => (
              <div key={i} className="bg-white border-[0.5px] border-border rounded-[10px] p-4 animate-pulse h-[60px]" />
            ))
          ) : logs.length === 0 ? (
            <div className="bg-white border-[0.5px] border-border rounded-[14px] p-12 text-center">
              <Activity size={28} className="text-text-light mx-auto mb-3" />
              <p className="text-[13px] text-text-muted font-medium">No automation logs yet. Logs appear when rules are triggered.</p>
            </div>
          ) : logs.map((log) => (
            <div key={log.id} className="bg-white border-[0.5px] border-border rounded-[10px] px-5 py-3 flex items-center gap-4">
              <div className={cn("w-2 h-2 rounded-full shrink-0",
                log.status === 'success' ? "bg-accent-green-text" : log.status === 'failed' ? "bg-accent-red-text" : "bg-accent-amb-text"
              )} />
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-bold text-text-primary truncate">{log.rule_name || 'Rule'}</p>
                <p className="text-[10px] text-text-muted">{log.action_type} · {log.trigger}</p>
              </div>
              <div className={cn("px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider",
                log.status === 'success' ? "bg-accent-green-bg text-accent-green-text" : 
                log.status === 'failed' ? "bg-accent-red-bg text-accent-red-text" : "bg-accent-amb-bg text-accent-amb-text"
              )}>
                {log.status}
              </div>
              <span className="text-[10px] text-text-light font-mono shrink-0">
                {new Date(log.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Create Rule Modal */}
      <AnimatePresence>
        {showCreateModal && <CreateRuleModal onClose={() => setShowCreateModal(false)} />}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// CreateRuleModal — Form to create a new automation rule
// =============================================================================
function CreateRuleModal({ onClose }) {
  const { mutate: createRule, isPending } = useCreateRule();
  const [form, setForm] = useState({
    name: '',
    trigger: 'onLeadScoreIncreased',
    conditions: [{ field: 'score', operator: 'gte', value: '80' }],
    action_type: 'slack',
    action_config: {},
  });

  const updateField = (key, val) => setForm(prev => ({ ...prev, [key]: val }));
  const updateCondition = (idx, key, val) => {
    const next = [...form.conditions];
    next[idx] = { ...next[idx], [key]: val };
    setForm(prev => ({ ...prev, conditions: next }));
  };

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    
    // Coerce numeric values
    const conditions = form.conditions.map(c => ({
      ...c,
      value: isNaN(c.value) ? c.value : Number(c.value),
    }));

    createRule({ ...form, conditions }, {
      onSuccess: () => onClose(),
    });
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[20px] shadow-2xl w-full max-w-[540px] p-8 relative max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 p-1 text-text-light hover:text-text-primary"><X size={18} /></button>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-[10px] bg-accent-purp-bg text-accent-purp-text flex items-center justify-center"><Workflow size={20} /></div>
          <h2 className="text-[18px] font-bold text-text-primary">New Automation Rule</h2>
        </div>

        <div className="space-y-5">
          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Rule Name</label>
            <input type="text" value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="e.g. High-Intent Lead Alert" className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all" />
          </div>

          {/* Trigger */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">When This Happens (Trigger)</label>
            <select value={form.trigger} onChange={e => updateField('trigger', e.target.value)} className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all">
              {TRIGGERS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Conditions */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">If These Conditions Match</label>
            {form.conditions.map((c, idx) => (
              <div key={idx} className="flex gap-2">
                <input type="text" value={c.field} onChange={e => updateCondition(idx, 'field', e.target.value)} placeholder="field" className="flex-1 bg-main/20 border-[0.5px] border-border rounded-[8px] px-3 py-2 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary" />
                <select value={c.operator} onChange={e => updateCondition(idx, 'operator', e.target.value)} className="bg-main/20 border-[0.5px] border-border rounded-[8px] px-3 py-2 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary">
                  {OPERATORS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <input type="text" value={c.value} onChange={e => updateCondition(idx, 'value', e.target.value)} placeholder="value" className="w-24 bg-main/20 border-[0.5px] border-border rounded-[8px] px-3 py-2 text-[12px] font-bold text-text-primary focus:outline-none focus:border-text-primary" />
              </div>
            ))}
          </div>

          {/* Action Type */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest ml-1">Then Do This (Action)</label>
            <select value={form.action_type} onChange={e => updateField('action_type', e.target.value)} className="w-full bg-main/20 border-[0.5px] border-border rounded-[10px] px-4 py-2.5 text-[13px] font-bold text-text-primary focus:outline-none focus:border-text-primary transition-all">
              {ACTION_TYPES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </div>
        </div>

        <motion.button 
          whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
          onClick={handleSubmit} disabled={isPending || !form.name.trim()}
          className="w-full mt-8 py-3 bg-text-primary text-shell text-[13px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
        >
          {isPending ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : <><Zap size={16} /> Create Rule</>}
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
