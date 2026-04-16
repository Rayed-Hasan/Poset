import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Workflow, Zap, Plus, Trash2, Power, PowerOff,
  CheckCircle2, Clock, Activity, ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/utils';
import { 
  useAutomationRules,
  useCreateRule,
  useDeleteRule,
  useToggleRule,
  useAutomationLogs,
  useAutomationStats,
  useBots,
} from '../../hooks/useApi';

import AutomationBuilder from './AutomationBuilder';

const TRIGGERS = [
  { value: 'onLeadScoreIncreased', label: 'Lead Score Increased' },
  { value: 'onSalesStageUpdated', label: 'Sales Stage Updated' },
  { value: 'onNewMessage', label: 'New Message Received' },
];

const ACTION_TYPES = new Set(['slack', 'email', 'webhook']);
const OPERATORS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in']);

const DEFAULT_CONDITIONS_BY_TRIGGER = {
  onLeadScoreIncreased: { field: 'lead_score', operator: 'gte', value: 70 },
  onSalesStageUpdated: { field: 'sales_stage', operator: 'eq', value: 'qualified' },
  onNewMessage: { field: 'message', operator: 'contains', value: '' },
};

function normalizeCondition(condition, triggerType) {
  const fallback = DEFAULT_CONDITIONS_BY_TRIGGER[triggerType] || DEFAULT_CONDITIONS_BY_TRIGGER.onNewMessage;

  if (!condition || typeof condition !== 'object') {
    return fallback;
  }

  const field = typeof condition.field === 'string' && condition.field.trim() ? condition.field : fallback.field;
  const operator = OPERATORS.has(condition.operator) ? condition.operator : fallback.operator;

  let value = condition.value;
  if (value === undefined || value === null || value === '') {
    value = fallback.value;
  } else if (typeof value === 'string') {
    const maybeNumber = Number(value);
    value = Number.isNaN(maybeNumber) ? value : maybeNumber;
  }

  return { field, operator, value };
}

function buildRuleFromWorkflow(nodes, edges, botId) {
  const triggerNode = nodes.find((node) => node.data?.nodeRole === 'trigger');
  const triggerType = TRIGGERS.some((item) => item.value === triggerNode?.data?.triggerType)
    ? triggerNode.data.triggerType
    : 'onLeadScoreIncreased';

  const conditionNodes = nodes.filter((node) => node.data?.nodeRole === 'condition');
  const conditions = conditionNodes.length > 0
    ? conditionNodes.map((node) => normalizeCondition(node.data?.condition, triggerType))
    : [DEFAULT_CONDITIONS_BY_TRIGGER[triggerType]];

  const actionNode = nodes.find((node) => node.data?.nodeRole === 'action');
  const actionType = ACTION_TYPES.has(actionNode?.data?.actionType)
    ? actionNode.data.actionType
    : 'slack';

  const actionConfig =
    actionNode?.data?.actionConfig && typeof actionNode.data.actionConfig === 'object'
      ? actionNode.data.actionConfig
      : {};

  const triggerLabel = TRIGGERS.find((item) => item.value === triggerType)?.label || 'New Message Received';

  const workflowGraph = {
    version: 1,
    nodes: nodes.map((node) => ({
      id: node.id,
      data: {
        nodeRole: node.data?.nodeRole,
        ...(node.data?.triggerType ? { triggerType: node.data.triggerType } : {}),
        ...(node.data?.condition ? { condition: normalizeCondition(node.data.condition, triggerType) } : {}),
        ...(node.data?.actionType ? { actionType: node.data.actionType } : {}),
        ...(node.data?.actionConfig && typeof node.data.actionConfig === 'object'
          ? { actionConfig: node.data.actionConfig }
          : {}),
      },
    })),
    edges: (edges || []).map((edge) => ({
      source: edge.source,
      target: edge.target,
    })),
  };

  return {
    bot_id: botId,
    name: `Workflow: ${triggerLabel} -> ${actionType.toUpperCase()}`,
    trigger_type: triggerType,
    condition: {
      logic: 'and',
      conditions,
    },
    action_type: actionType,
    action_config: actionConfig,
    workflow_graph: workflowGraph,
    is_active: true,
  };
}

export default function Automation() {
  const [activeView, setActiveView] = useState('rules'); // rules | logs
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { data: bots = [] } = useBots();
  const { data: rulesData, isLoading: rulesLoading } = useAutomationRules();
  const { data: logsData, isLoading: logsLoading } = useAutomationLogs({ limit: 20 });
  const { data: stats } = useAutomationStats();
  const { mutate: createRule, isPending: isCreatingRule } = useCreateRule();
  const { mutate: deleteRule } = useDeleteRule();
  const { mutate: toggleRule } = useToggleRule();

  const rules = rulesData?.data || [];
  const logs = logsData?.data || [];

  const handleSaveWorkflow = (nodes, edges) => {
    const primaryBotId = bots[0]?.id;
    if (!primaryBotId) {
      toast.error('Create a bot first, then publish an automation workflow.');
      return;
    }

    const payload = buildRuleFromWorkflow(nodes, edges, primaryBotId);

    createRule(payload, {
      onSuccess: () => {
        setShowCreateModal(false);
      },
    });
  };

  const now = Date.now();
  const runsLast24h = stats?.runs_last_24h
    ?? stats?.recent_logs?.filter((log) => now - new Date(log.created_at).getTime() <= 24 * 60 * 60 * 1000)?.length
    ?? 0;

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
          { label: 'Active Rules', value: stats?.active_rules ?? stats?.rules?.active ?? '—', icon: Workflow, color: 'text-accent-green-text' },
          { label: 'Total Runs', value: stats?.total_runs ?? stats?.executions?.total ?? '—', icon: Activity, color: 'text-accent-purp-text' },
          { label: 'Success Rate', value: (stats?.success_rate ?? stats?.executions?.success_rate) != null ? `${stats?.success_rate ?? stats?.executions?.success_rate}%` : '—', icon: CheckCircle2, color: 'text-accent-green-text' },
          { label: 'Last 24h', value: runsLast24h, icon: Clock, color: 'text-accent-amb-text' },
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
                        {TRIGGERS.find(t => t.value === rule.trigger_type)?.label || rule.trigger_type}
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
                <p className="text-[12px] font-bold text-text-primary truncate">{log.rule_name || log.rules?.name || 'Rule'}</p>
                <p className="text-[10px] text-text-muted">{log.action_type} · {log.trigger_type || log.trigger}</p>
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

            {/* Visual Builder Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <AutomationBuilder 
            onCancel={() => setShowCreateModal(false)}
            onSave={handleSaveWorkflow}
            isSaving={isCreatingRule}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
