import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  Lock, 
  Server, 
  EyeOff, 
  FileCheck2, 
  ArrowRight, 
  Linkedin, 
  ExternalLink,
  CheckCircle2,
  Briefcase,
  Users,
  Building,
  Mail
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function AboutUs() {
  const [activeTab, setActiveTab] = useState<'overview' | 'security' | 'careers'>('overview');

  const team = [
    {
      name: 'Daniel Olaleye',
      initials: 'DO',
      image: '/assets/aistudio/WhatsApp_Image_2026-10-27_at_3.08.15_AM_8399fff1.jpeg',
      role: 'Co-Founder & CEO',
      bio: 'Product strategist and former growth lead. Previously scaled B2B content operations across SaaS startups. Focused on product design, direct-response frameworks, and customer architecture.',
      linkedin: 'https://linkedin.com'
    },
    {
      name: 'Gbenga James',
      initials: 'GJ',
      image: '/assets/aistudio/WhatsApp_Image_2026-10-27_at_3.07.20_AM_f036ea47.jpeg',
      role: 'Co-Founder & CTO',
      bio: 'Systems engineer specializing in high-throughput backend infrastructure, distributed state engines, and secure LLM pipelines. Previously built data pipelines and enterprise cloud software.',
      linkedin: 'https://linkedin.com'
    }
  ];

  const values = [
    {
      title: 'Clarity Over Hype',
      description: 'We prioritize measurable utility and predictable outcomes over buzzwords, synthetic vanity metrics, and artificial complexity.'
    },
    {
      title: 'Direct-Response Precision',
      description: 'Generative tools are only as effective as the underlying marketing rigor. Every workflow is anchored in tested persuasion and conversion models.'
    },
    {
      title: 'Data Sovereignty & Privacy',
      description: 'Customer brand books, target audience data, and campaign outputs belong solely to the customer. We never train public models on your assets.'
    },
    {
      title: 'Frictionless Campaign Velocity',
      description: 'Modern teams should not juggle six disconnected tools to launch a campaign. We build cohesive, end-to-end workspaces that compress launch times.'
    }
  ];

  const securityPractices = [
    {
      icon: EyeOff,
      title: 'Zero Training on Customer Data',
      description: 'Your inputs, brand personas, and outputs are strictly isolated. We do not use customer data to train foundational or public AI models.'
    },
    {
      icon: Lock,
      title: 'End-to-End Encryption',
      description: 'All workspace data is encrypted using AES-256 at rest and TLS 1.3 in transit with automated key rotation across all storage clusters.'
    },
    {
      icon: Server,
      title: 'Tenant Partitioning & Isolation',
      description: 'Multi-tenant boundaries are strictly enforced at the database layer with isolated workspace contexts and role-based data filtering.'
    },
    {
      icon: FileCheck2,
      title: 'SOC 2 & GDPR Alignment',
      description: 'Designed around SOC 2 Type II controls and fully compliant with GDPR/CCPA requirements, including data processing agreements (DPAs).'
    }
  ];

  const openRoles = [
    {
      title: 'Senior Full-Stack Engineer (React / TypeScript / Node)',
      team: 'Engineering',
      location: 'Remote (US / EU / Global)',
      type: 'Full-time',
      description: 'Build fast, dense desktop-grade canvas tools, real-time export pipelines, and collaborative workspace components.'
    },
    {
      title: 'Product Marketing Manager',
      team: 'Growth & Marketing',
      location: 'Remote (US / EU)',
      type: 'Full-time',
      description: 'Lead B2B product launches, develop technical product guides, and partner with growth teams and agencies.'
    },
    {
      title: 'Solutions Architect & Enterprise Onboarding',
      team: 'Customer Engineering',
      location: 'Remote',
      type: 'Full-time',
      description: 'Work directly with enterprise marketing teams and agency partners to configure custom API pipelines, SSO, and workflows.'
    }
  ];

  return (
    <div className="pt-24 pb-24 bg-[#F8F7F4] text-[#17191D] min-h-screen font-sans selection:bg-[#FF9B35]/20 selection:text-[#17191D] antialiased">
      {/* Header Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 text-center">
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-[#FAD8B8] bg-[#FFF5EC] text-xs font-semibold text-[#C8640A] shadow-[0_1px_3px_rgba(0,0,0,0.03)] mb-6">
          <Building size={13} className="text-[#FF9B35]" />
          <span className="font-bold tracking-tight">About NovaContentAI</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black tracking-[-0.035em] text-[#17191D] mb-4">
          A unified system for <span className="text-nc-gradient">high-velocity marketing teams.</span>
        </h1>
        <p className="text-base sm:text-lg text-[#52545A] max-w-2xl mx-auto font-normal leading-relaxed">
          We built NovaContentAI to give lean marketing teams, founders, and agencies a reliable workspace to plan, draft, and launch end-to-end campaigns without agency overhead or disconnected point solutions.
        </p>

        {/* Navigation Tabs */}
        <div className="mt-8 flex items-center justify-center gap-1.5 p-1.5 bg-[#F2EFE9] border border-[#E8E4DC] rounded-full max-w-md mx-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={cn(
              "flex-1 py-2 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer",
              activeTab === 'overview' 
                ? "bg-[#17191D] text-white shadow-xs" 
                : "text-[#52545A] hover:text-[#17191D]"
            )}
          >
            Company & Mission
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={cn(
              "flex-1 py-2 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer",
              activeTab === 'security' 
                ? "bg-[#17191D] text-white shadow-xs" 
                : "text-[#52545A] hover:text-[#17191D]"
            )}
          >
            Security & Privacy
          </button>
          <button
            onClick={() => setActiveTab('careers')}
            className={cn(
              "flex-1 py-2 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer tabular-nums",
              activeTab === 'careers' 
                ? "bg-[#17191D] text-white shadow-xs" 
                : "text-[#52545A] hover:text-[#17191D]"
            )}
          >
            Careers ({openRoles.length})
          </button>
        </div>
      </section>

      {/* Main Content Areas */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {activeTab === 'overview' && (
          <div className="space-y-16">
            {/* Narrative / Mission Section */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center rounded-3xl bg-white border border-[#E8E4DC] p-8 sm:p-12 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="space-y-4">
                <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-wider text-[#C8640A] bg-[#FFF5EC] px-3 py-1 rounded-full border border-[#FAD8B8]">
                  Why We Built NovaContentAI
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#17191D] tracking-tight">
                  Replacing fragmented prompt wrappers with structured campaign systems.
                </h2>
                <p className="text-xs sm:text-sm text-[#52545A] leading-relaxed">
                  Most marketing teams were forced to stitch together separate tools for copywriting, banner creation, funnel wireframing, and lead list scraping. The result was hours spent copying and pasting between browser tabs with zero brand consistency.
                </p>
                <p className="text-xs sm:text-sm text-[#52545A] leading-relaxed">
                  NovaContentAI consolidates strategy, direct-response copywriting, creative generation, and lead discovery into a single deterministic pipeline. Our goal is simple: enable a 2-person marketing team to execute with the speed and thoroughness of a 10-person agency.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] shadow-2xs">
                  <div className="text-3xl font-bold text-[#17191D] tracking-tight tabular-nums">85%</div>
                  <div className="text-xs text-[#52545A] mt-1 font-medium">Reduction in campaign launch time</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] shadow-2xs">
                  <div className="text-3xl font-bold text-[#17191D] tracking-tight tabular-nums">5,000+</div>
                  <div className="text-xs text-[#52545A] mt-1 font-medium">Active workspaces launched</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] shadow-2xs">
                  <div className="text-3xl font-bold text-[#17191D] tracking-tight tabular-nums">99.9%</div>
                  <div className="text-xs text-[#52545A] mt-1 font-medium">Platform service uptime</div>
                </div>
                <div className="p-5 rounded-2xl bg-[#FFF5EC] border border-[#FAD8B8] shadow-2xs">
                  <div className="text-3xl font-bold text-nc-gradient tracking-tight tabular-nums">0%</div>
                  <div className="text-xs text-[#52545A] mt-1 font-medium">Customer data used for training</div>
                </div>
              </div>
            </section>

            {/* Principles / Values Grid */}
            <section className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#17191D] tracking-tight mb-1">Our Product Principles</h2>
                <p className="text-xs sm:text-sm text-[#52545A]">The standards that guide our engineering, product design, and customer commitments.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {values.map((v, i) => (
                  <div key={i} className="p-6 rounded-3xl bg-white border border-[#E8E4DC] space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    <h3 className="text-sm font-bold text-[#17191D]">{v.title}</h3>
                    <p className="text-xs text-[#52545A] leading-relaxed">{v.description}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Leadership Grid */}
            <section className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-[#17191D] tracking-tight mb-1">Leadership & Core Team</h2>
                <p className="text-xs sm:text-sm text-[#52545A]">Practitioners with backgrounds in software engineering, growth systems, and interface design.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl">
                {team.map((member, i) => (
                  <div key={i} className="rounded-3xl bg-white border border-[#E8E4DC] p-5 space-y-3 flex flex-col justify-between shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    <div>
                      <div className="w-full aspect-square rounded-2xl overflow-hidden bg-[#F2EFE9] mb-4 border border-[#E8E4DC]">
                        <img
                          src={member.image}
                          alt={member.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <h3 className="text-base font-bold text-[#17191D]">{member.name}</h3>
                      <p className="text-xs text-[#C8640A] font-bold mt-0.5">{member.role}</p>
                      <p className="text-xs text-[#52545A] leading-relaxed mt-2 font-normal">
                        {member.bio}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E8E4DC]">
                      <a
                        href={member.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#52545A] hover:text-[#17191D] inline-flex items-center gap-1.5 transition-colors font-medium"
                      >
                        <Linkedin size={12} className="text-[#0a66c2]" />
                        <span>LinkedIn profile</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-12">
            <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#E8E4DC] space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-[#FFF5EC] text-[#C8640A] border border-[#FAD8B8]">
                <ShieldCheck size={14} className="text-[#FF9B35]" />
                <span>Enterprise Data Privacy & Security Commitments</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#17191D] tracking-tight">Built for enterprise compliance & data governance.</h2>
              <p className="text-xs sm:text-sm text-[#52545A] max-w-3xl leading-relaxed">
                Security and data ownership are foundational to our architecture. We implement strict multi-tenant boundary separation, role-based access control, automated vulnerability auditing, and zero customer data training policies.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {securityPractices.map((sec, i) => {
                const Icon = sec.icon;
                return (
                  <div key={i} className="p-6 rounded-3xl bg-white border border-[#E8E4DC] space-y-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF5EC] border border-[#FAD8B8] flex items-center justify-center text-[#FF9B35]">
                      <Icon size={18} />
                    </div>
                    <h3 className="text-sm font-bold text-[#17191D]">{sec.title}</h3>
                    <p className="text-xs text-[#52545A] leading-relaxed">{sec.description}</p>
                  </div>
                );
              })}
            </div>

            <div className="p-6 sm:p-8 rounded-3xl bg-[#17191D] text-white border border-[#2A2D35] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
              <div>
                <h4 className="text-sm font-bold text-white">Need a Data Processing Agreement (DPA) or Security Whitepaper?</h4>
                <p className="text-xs text-zinc-400 mt-0.5">Our security team can provide SOC 2 documentation and custom compliance reviews.</p>
              </div>
              <Link
                to="/contact"
                className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shrink-0"
              >
                Request Security Packet
              </Link>
            </div>
          </div>
        )}

        {activeTab === 'careers' && (
          <div className="space-y-10">
            <div className="p-8 rounded-3xl bg-white border border-[#E8E4DC] space-y-2 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#17191D] tracking-tight">Join our engineering & product team.</h2>
              <p className="text-xs sm:text-sm text-[#52545A] max-w-2xl leading-relaxed">
                We are a distributed, high-autonomy team of product engineers, systems architects, and designers focused on building reliable software for creators and marketing teams.
              </p>
            </div>

            <div className="space-y-4">
              {openRoles.map((role, idx) => (
                <div key={idx} className="p-6 rounded-3xl bg-white border border-[#E8E4DC] hover:border-[#FAD8B8] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#17191D]">{role.title}</h3>
                      <span className="text-[11px] font-semibold text-[#C8640A]">· {role.type}</span>
                    </div>
                    <p className="text-xs text-[#52545A] leading-relaxed max-w-2xl">{role.description}</p>
                    <div className="flex items-center gap-2 text-[11px] text-[#777A80] pt-1 font-mono">
                      <span>{role.team}</span>
                      <span aria-hidden="true">·</span>
                      <span>{role.location}</span>
                    </div>
                  </div>

                  <div>
                    <Link
                      to="/contact"
                      className="px-5 py-2.5 rounded-full bg-[#17191D] hover:bg-[#2a2d35] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                    >
                      <span>Apply</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
