import React, { useState } from 'react';
import { 
  Zap, 
  Mail, 
  Send, 
  Clock, 
  CheckCircle2, 
  Plus, 
  Settings2, 
  Play, 
  Pause, 
  ArrowRight, 
  RotateCw, 
  Sliders,
  Webhook,
  Activity,
  FileCheck
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useBrandContext } from '../../contexts/BrandContext';
import { toast } from 'react-toastify';

interface BusinessAutomationViewProps {
  isDark?: boolean;
}

interface AutomationFlow {
  id: string;
  name: string;
  trigger: string;
  action: string;
  status: 'active' | 'paused';
  executions: number;
  lastRun: string;
}

export const BusinessAutomationView: React.FC<BusinessAutomationViewProps> = ({
  isDark = false
}) => {
  const { blueprint, profile } = useBrandContext();
  const businessName = blueprint?.businessName || profile?.businessName || 'NovaContent AI';

  const [flows, setFlows] = useState<AutomationFlow[]>(() => {
    const defaults: AutomationFlow[] = [
      {
        id: 'auto-1',
        name: 'Lead Magnet Instant Delivery',
        trigger: 'Landing Page Form Submission',
        action: 'Send Asset PDF + Tag Contact "Lead"',
        status: 'active',
        executions: 342,
        lastRun: '12 mins ago'
      },
      {
        id: 'auto-2',
        name: '5-Day Value Nurture Drip',
        trigger: 'Contact Tagged "Lead"',
        action: 'Execute 5-Day Automated Email Sequence',
        status: 'active',
        executions: 289,
        lastRun: '1 hour ago'
      },
      {
        id: 'auto-3',
        name: 'Webinar RSVP Reminder Sequence',
        trigger: 'Webinar Masterclass Registration',
        action: 'Send T-24h & T-1h Join Reminders',
        status: 'active',
        executions: 156,
        lastRun: '3 hours ago'
      },
      {
        id: 'auto-4',
        name: 'High-Score Lead CRM Push',
        trigger: 'ICP Fit Score > 90%',
        action: 'Push to CRM Deal Pipeline + Notify Founder',
        status: 'active',
        executions: 98,
        lastRun: 'Just now'
      },
      {
        id: 'auto-5',
        name: 'Abandoned Checkout Recovery',
        trigger: 'Stripe / Payment Attempt Failed',
        action: 'Send 10% Discount Follow-up Email',
        status: 'paused',
        executions: 45,
        lastRun: '2 days ago'
      }
    ];
    try {
      const savedFunnel = localStorage.getItem('novacontent_funnel_automations');
      const savedWebinar = localStorage.getItem('novacontent_webinar_automations');
      const funnelFlows = savedFunnel ? JSON.parse(savedFunnel) : [];
      const webinarFlows = savedWebinar ? JSON.parse(savedWebinar) : [];
      return [
        ...(Array.isArray(webinarFlows) ? webinarFlows : []),
        ...(Array.isArray(funnelFlows) ? funnelFlows : []),
        ...defaults
      ];
    } catch {}
    return defaults;
  });

  React.useEffect(() => {
    const funnelHandler = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setFlows((prev) => {
          const nonFunnel = prev.filter((f) => !f.name.startsWith('[Funnel:'));
          return [...e.detail, ...nonFunnel];
        });
      }
    };
    const webinarHandler = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setFlows((prev) => {
          const nonWebinar = prev.filter((f) => !f.name.startsWith('[Webinar:'));
          return [...e.detail, ...nonWebinar];
        });
      }
    };
    window.addEventListener('novacontent_automations_updated', funnelHandler);
    window.addEventListener('novacontent_webinar_automations_updated', webinarHandler);
    return () => {
      window.removeEventListener('novacontent_automations_updated', funnelHandler);
      window.removeEventListener('novacontent_webinar_automations_updated', webinarHandler);
    };
  }, []);

  const [isSimulating, setIsSimulating] = useState(false);

  const toggleStatus = (id: string) => {
    setFlows(prev => prev.map(flow => {
      if (flow.id !== id) return flow;
      const nextStatus = flow.status === 'active' ? 'paused' : 'active';
      toast.info(`Workflow "${flow.name}" is now ${nextStatus}.`);
      return { ...flow, status: nextStatus };
    }));
  };

  const handleTriggerTest = (flow: AutomationFlow) => {
    setIsSimulating(true);
    setTimeout(() => {
      setFlows(prev => prev.map(f => {
        if (f.id === flow.id) {
          return { ...f, executions: f.executions + 1, lastRun: 'Just now' };
        }
        return f;
      }));
      setIsSimulating(false);
      toast.success(`Successfully triggered "${flow.name}"!`);
    }, 800);
  };

  const totalExecutions = flows.reduce((sum, f) => sum + f.executions, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-left">
      {/* Top Header */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D] shadow-sm"
      )}>
        <div>
          <div className="flex items-center gap-2 mb-1.5 text-xs">
            <span className="text-[#FF9B35] font-bold uppercase tracking-wider text-[11px]">
              Workflow Orchestrator
            </span>
            <span className={isDark ? "text-zinc-600" : "text-[#777A80]"}>·</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={13} />
              {flows.filter(f => f.status === 'active').length} Active Triggers
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Business Automation
          </h1>
          <p className={cn("text-xs mt-1 max-w-2xl", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Autonomous customer acquisition, instant asset delivery, multi-step email drips, and CRM synchronization.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className={cn(
            "px-4 py-2 rounded-full border text-xs font-mono font-bold flex items-center gap-2 tabular-nums",
            isDark ? "bg-zinc-950 border-zinc-800 text-zinc-300" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
          )}>
            <Activity size={14} className="text-emerald-600" />
            <span>{totalExecutions.toLocaleString()} Runs Total</span>
          </div>
        </div>
      </div>

      {/* Automation Flows List */}
      <div className="space-y-4">
        {flows.map((flow) => (
          <div
            key={flow.id}
            className={cn(
              "p-6 rounded-3xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs",
              isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
            )}
          >
            <div className="flex items-start gap-4">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-bold",
                flow.status === 'active'
                  ? isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]"
                  : isDark ? "bg-zinc-800 text-zinc-500" : "bg-[#F2EFE9] text-[#777A80]"
              )}>
                <Zap size={22} />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold tracking-tight">{flow.name}</h3>
                  <span className={cn(
                    "text-[11px] font-mono uppercase font-bold",
                    flow.status === 'active' ? "text-emerald-600" : isDark ? "text-zinc-500" : "text-[#777A80]"
                  )}>
                    · {flow.status}
                  </span>
                </div>

                {/* Workflow Step Diagram */}
                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                  <span className={cn(
                    "px-2.5 py-1 rounded-xl border font-mono text-[11px]",
                    isDark ? "bg-zinc-950 border-zinc-800 text-zinc-300" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]"
                  )}>
                    When: {flow.trigger}
                  </span>
                  <ArrowRight size={13} className="text-[#FF9B35]" />
                  <span className={cn(
                    "px-2.5 py-1 rounded-xl border font-mono text-[11px] font-bold",
                    isDark ? "bg-[#FF9B35]/10 border-[#FF9B35]/30 text-[#FF9B35]" : "bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]"
                  )}>
                    Do: {flow.action}
                  </span>
                </div>
              </div>
            </div>

            {/* Stats and Action Controls */}
            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-xs font-mono font-bold tabular-nums">{flow.executions} runs</div>
                <div className={cn("text-[10px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Last: {flow.lastRun}</div>
              </div>

              <button
                onClick={() => handleTriggerTest(flow)}
                disabled={isSimulating}
                className={cn(
                  "px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                  isDark ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                )}
                title="Test trigger"
              >
                <Play size={13} />
                <span>Test Run</span>
              </button>

              <button
                onClick={() => toggleStatus(flow.id)}
                className={cn(
                  "p-2.5 rounded-full border text-xs font-bold transition-all cursor-pointer",
                  flow.status === 'active'
                    ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                )}
                title={flow.status === 'active' ? "Pause workflow" : "Activate workflow"}
              >
                {flow.status === 'active' ? <Pause size={13} /> : <Play size={13} />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Webhook & Integration Endpoint Info */}
      <div className={cn(
        "p-6 rounded-3xl border transition-colors shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div className="flex items-center gap-2 mb-3">
          <Webhook size={16} className="text-[#FF9B35]" />
          <h2 className="text-sm font-bold uppercase tracking-wider">Inbound Webhook Gateway</h2>
        </div>
        <p className={cn("text-xs mb-3", isDark ? "text-zinc-400" : "text-[#777A80]")}>
          Connect your custom landing page forms, Stripe webhooks, or Zapier/Make integrations directly to this workspace:
        </p>
        <div className={cn(
          "p-3.5 rounded-2xl border font-mono text-xs flex items-center justify-between gap-3",
          isDark ? "bg-zinc-950 border-zinc-800 text-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
        )}>
          <span className="truncate">https://api.novacontent.ai/v1/webhooks/{businessName.toLowerCase().replace(/\s+/g, '-')}-events</span>
          <span className="text-[11px] text-emerald-600 font-bold shrink-0">200 OK Active</span>
        </div>
      </div>
    </div>
  );
};
