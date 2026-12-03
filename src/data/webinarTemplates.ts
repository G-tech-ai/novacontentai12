import {
  WebinarAutomationRule,
  WebinarBundle,
  WebinarEmailStep,
  WebinarFollowUpGroup,
  WebinarFunnel,
  WebinarPresentation,
  WebinarPresentationSection,
  WebinarTemplate
} from '../types/webinar';

export const WEBINAR_TEMPLATES: WebinarTemplate[] = [
  {
    id: 'free_educational',
    name: 'Free Educational Webinar',
    category: 'Education & Authority',
    badge: 'TEACH & CONVERT',
    format: 'live',
    description: 'High-trust workshop teaching a repeatable 3-step framework with a soft transition into your paid offer.',
    durationMinutes: 60,
    suggestedCta: 'Reserve My Free Seat',
    offerDestination: 'consultation_booking',
    defaultOfferPrice: 497
  },
  {
    id: 'saas_demo',
    name: 'SaaS Product Demo Webinar',
    category: 'Software & B2B SaaS',
    badge: 'LIVE PRODUCT WALKTHROUGH',
    format: 'live',
    description: 'Workflow-focused live product walkthrough showing real ROI, live Q&A, and trial/subscription activation.',
    durationMinutes: 45,
    suggestedCta: 'Watch Live Demo',
    offerDestination: 'subscription',
    defaultOfferPrice: 99
  },
  {
    id: 'product_launch',
    name: 'Product Launch Webinar',
    category: 'Launch & Reveal',
    badge: 'FLAGSHIP LAUNCH',
    format: 'live',
    description: 'Unveil a new release or flagship service tier with founding-member bonuses and limited-window pricing.',
    durationMinutes: 60,
    suggestedCta: 'Claim Launch Access',
    offerDestination: 'product_sales',
    defaultOfferPrice: 297
  },
  {
    id: 'online_course',
    name: 'Online Course Webinar',
    category: 'Training & Curriculum',
    badge: 'COHORT ENROLLMENT',
    format: 'live',
    description: 'Curriculum-driven masterclass designed to enroll students into an interactive online course or academy.',
    durationMinutes: 75,
    suggestedCta: 'Join the Masterclass',
    offerDestination: 'checkout',
    defaultOfferPrice: 497
  },
  {
    id: 'coaching_consulting',
    name: 'Coaching & Consulting Webinar',
    category: 'Advisory & High-Ticket',
    badge: 'STRATEGY CALL PIPELINE',
    format: 'live',
    description: 'Authority briefing that qualifies founders and executives before inviting them to book a strategy session.',
    durationMinutes: 50,
    suggestedCta: 'Book My Briefing Spot',
    offerDestination: 'consultation_booking',
    defaultOfferPrice: 1500
  },
  {
    id: 'business_growth',
    name: 'Business Growth Webinar',
    category: 'Growth & Revenue Systems',
    badge: 'SCALE BLUEPRINT',
    format: 'live',
    description: 'Executive growth clinic covering acquisition bottlenecks, conversion math, and scalable systems.',
    durationMinutes: 60,
    suggestedCta: 'Save My Seat',
    offerDestination: 'service_enquiry',
    defaultOfferPrice: 997
  },
  {
    id: 'lead_generation',
    name: 'Lead Generation Webinar',
    category: 'Pipeline & Demand Gen',
    badge: 'OPT-IN ENGINE',
    format: 'automated',
    description: 'Capture qualified B2B/consumer registrations with clear learning deliverables and automated CRM nurturing.',
    durationMinutes: 45,
    suggestedCta: 'Unlock Training Access',
    offerDestination: 'service_enquiry',
    defaultOfferPrice: 497
  },
  {
    id: 'sales_presentation',
    name: 'Sales Presentation Webinar',
    category: 'Direct Conversion',
    badge: 'OFFER PITCH',
    format: 'live',
    description: 'Direct-response presentation structured around buyer objections, transformation proof, and pricing breakdown.',
    durationMinutes: 60,
    suggestedCta: 'Register for Briefing',
    offerDestination: 'pricing',
    defaultOfferPrice: 997
  },
  {
    id: 'automated_evergreen',
    name: 'Automated Evergreen Webinar',
    category: 'Evergreen Automation',
    badge: 'PRE-RECORDED SCHEDULED',
    format: 'evergreen',
    description: 'Pre-recorded training funnel running on recurring schedules with automated reminders and replay access.',
    durationMinutes: 45,
    suggestedCta: 'Watch Scheduled Replay',
    offerDestination: 'checkout',
    defaultOfferPrice: 297
  },
  {
    id: 'on_demand',
    name: 'On-Demand Webinar',
    category: 'Instant Watch Funnel',
    badge: 'INSTANT PRE-RECORDED',
    format: 'on_demand',
    description: 'Instant watch-now pre-recorded training gate that unlocks your video presentation right after registration.',
    durationMinutes: 35,
    suggestedCta: 'Watch On-Demand Now',
    offerDestination: 'product_sales',
    defaultOfferPrice: 197
  }
];

export function slugifyWebinarTitle(input: string): string {
  return (input || 'webinar')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'webinar';
}

export function buildDefaultPresentationSections(params: {
  title: string;
  businessName: string;
  presenterName: string;
  audience: string;
  painPoint: string;
  coreOffer: string;
  outcomes: string[];
}): WebinarPresentationSection[] {
  const { title, businessName, presenterName, audience, painPoint, coreOffer, outcomes } = params;
  return [
    {
      id: 'sec_1_intro',
      sectionType: 'introduction',
      label: '1. Introduction',
      title: `Session Hook: ${title}`,
      slideHeadline: `Welcome to ${title}`,
      bulletPoints: [
        `Built specifically for ${audience}`,
        `What you will walk away with in this session`,
        `Why stay until the end: implementation checklist & live Q&A`
      ],
      teachingScript: `Good day everyone and thank you for investing time with ${businessName}. Today we are breaking down a practical, step-by-step system designed for ${audience}.`,
      presenterNotes: 'Keep energy warm and direct. Confirm audio/video clarity in chat and acknowledge attendees joining on time.',
      durationMin: 3
    },
    {
      id: 'sec_2_welcome',
      sectionType: 'welcome',
      label: '2. Welcome Message',
      title: 'Agenda & Housekeeping',
      slideHeadline: 'How Today’s Training Works',
      bulletPoints: [
        '45 minutes of focused implementation training',
        'Real workflow walkthrough—no fluff or filler',
        'Dedicated live Q&A and next-step options at the end'
      ],
      teachingScript: `Grab a notebook because everything we share today is actionable immediately inside your business.`,
      presenterNotes: 'Mention how chat questions will be handled during the Q&A block.',
      durationMin: 2
    },
    {
      id: 'sec_3_presenter',
      sectionType: 'presenter_intro',
      label: '3. Presenter Introduction',
      title: `Meet ${presenterName}`,
      slideHeadline: `About ${presenterName} & ${businessName}`,
      bulletPoints: [
        `Role & focus at ${businessName}`,
        `Core focus: helping ${audience} overcome ${painPoint}`,
        'Why we built this repeatable framework'
      ],
      teachingScript: `Before we dive into the steps, here is the context behind why our team at ${businessName} focuses so heavily on solving ${painPoint}.`,
      presenterNotes: 'Share only accurate, factual background about your experience and team.',
      durationMin: 4
    },
    {
      id: 'sec_4_problem',
      sectionType: 'audience_problem',
      label: '4. Audience Problem',
      title: `Why ${painPoint} Keeps Slowing Teams Down`,
      slideHeadline: 'The Real Bottleneck Holding Back Results',
      bulletPoints: [
        `Symptom vs. root cause of ${painPoint}`,
        'Why disconnected tools and ad-hoc tactics fail',
        'The hidden cost of delaying structured execution'
      ],
      teachingScript: `Most ${audience} are working hard, yet ${painPoint} creates friction at every stage. Here is why traditional approaches miss the mark.`,
      presenterNotes: 'Invite chat agreement by asking attendees which friction point hits closest to home.',
      durationMin: 6
    },
    {
      id: 'sec_5_main',
      sectionType: 'main_content',
      label: '5. Main Educational Content',
      title: 'The Core Architecture Overview',
      slideHeadline: 'The Complete 3-Pillar Framework',
      bulletPoints: outcomes.length ? outcomes : [
        'Pillar 1: Audience clarity & positioning',
        'Pillar 2: Structured conversion workflow',
        'Pillar 3: Automated follow-up & measurement'
      ],
      teachingScript: `Now let’s zoom out and examine the three interconnected pillars that replace guesswork with predictable outcomes.`,
      presenterNotes: 'Walk slowly through the visual flow of all 3 pillars before diving into tactics.',
      durationMin: 8
    },
    {
      id: 'sec_6_steps',
      sectionType: 'step_by_step',
      label: '6. Step-by-Step Teaching',
      title: 'Step-by-Step Implementation Breakdown',
      slideHeadline: 'How to Execute Steps 1 → 3 This Week',
      bulletPoints: [
        'Step 1: Audit your current conversion leak in 15 minutes',
        'Step 2: Configure your core asset and opt-in flow',
        'Step 3: Connect follow-up nurturing and real tracking'
      ],
      teachingScript: `Let’s walk step by step through each component so you can replicate this blueprint directly in your workflow.`,
      presenterNotes: 'Screen-share or walk through a concrete checklist on slide.',
      durationMin: 12
    },
    {
      id: 'sec_7_examples',
      sectionType: 'practical_examples',
      label: '7. Practical Examples',
      title: 'Practical Scenario Walkthrough',
      slideHeadline: 'Seeing the Workflow in Action',
      bulletPoints: [
        `Practical scenario tailored for ${audience}`,
        'Before-and-after process comparison',
        'Common mistakes to avoid during rollout'
      ],
      teachingScript: `Here is how this looks when applied in practice—notice how tightening the sequence removes manual bottlenecks.`,
      presenterNotes: 'Stick strictly to realistic operational workflows.',
      durationMin: 6
    },
    {
      id: 'sec_8_cases',
      sectionType: 'case_studies',
      label: '8. Case Studies (When Supplied)',
      title: 'Verified Examples & Lessons Learned',
      slideHeadline: 'Real Implementation Notes (Add Your Verified Case Studies)',
      bulletPoints: [
        '[Add verified client example #1 here if available]',
        '[Add specific operational change & timeframe here]',
        'Key lesson any business owner can replicate'
      ],
      teachingScript: `Insert your verified customer stories or internal benchmarks here—avoid exaggerated claims so prospects trust your recommendations.`,
      presenterNotes: 'Replace bracketed placeholders with real, verifiable customer examples before presenting live.',
      durationMin: 5
    },
    {
      id: 'sec_9_takeaways',
      sectionType: 'key_takeaways',
      label: '9. Key Takeaways',
      title: 'Action Summary Before Q&A',
      slideHeadline: 'Your 3 Priorities Starting Today',
      bulletPoints: [
        'Clarify one core promise for one specific audience',
        'Capture and tag every registrant cleanly inside CRM',
        'Measure real registrations, attendance, and conversions'
      ],
      teachingScript: `If you only remember three points from today’s training, focus on these three priorities first.`,
      presenterNotes: 'Summarize cleanly and pause before answering questions.',
      durationMin: 3
    },
    {
      id: 'sec_10_qa',
      sectionType: 'qa',
      label: '10. Question & Answer',
      title: 'Live Audience Q&A',
      slideHeadline: 'Your Questions Answered Live',
      bulletPoints: [
        'Implementation questions for your team size',
        'Tooling, timeline, and priority questions',
        'Specific edge cases from registrants'
      ],
      teachingScript: `Let’s open up Q&A now and tackle the questions submitted during registration and in chat.`,
      presenterNotes: 'Answer 2–3 key questions thoroughly to transition naturally into next steps.',
      durationMin: 6
    },
    {
      id: 'sec_11_offer_intro',
      sectionType: 'product_intro',
      label: '11. Product / Service Introduction',
      title: `Introducing ${coreOffer}`,
      slideHeadline: `For Teams Who Want Help Implementing Faster`,
      bulletPoints: [
        `How ${coreOffer} accelerates execution of everything covered today`,
        `Who it is built for (${audience})`,
        'What is included vs. DIY execution'
      ],
      teachingScript: `For those of you asking how to put this entire system in place faster with our support, here is how ${coreOffer} works.`,
      presenterNotes: 'Keep tone consultative, clear, and transparent.',
      durationMin: 3
    },
    {
      id: 'sec_12_sales_offer',
      sectionType: 'sales_offer',
      label: '12. Final Sales Offer',
      title: `Next Step: ${coreOffer}`,
      slideHeadline: 'Your Next Step Invitation',
      bulletPoints: [
        `Core Deliverable: ${coreOffer}`,
        'Transparent pricing & scope breakdown',
        'Direct next-step CTA button shared below / in chat'
      ],
      teachingScript: `If this aligns with your goals right now, click the CTA link shared on the confirmation/replay page to take the next step.`,
      presenterNotes: 'Clearly state terms, deliverables, and what happens right after clicking.',
      durationMin: 3
    },
    {
      id: 'sec_13_closing',
      sectionType: 'closing',
      label: '13. Closing Remarks',
      title: 'Thank You & Post-Webinar Resources',
      slideHeadline: 'Thank You for Attending!',
      bulletPoints: [
        'Watch your inbox for session follow-up & resources',
        'Final reminder of the next-step CTA',
        'How to reach our team with follow-up questions'
      ],
      teachingScript: `Thank you again for joining ${businessName} today. We appreciate your time and look forward to seeing your results.`,
      presenterNotes: 'End promptly on schedule and trigger post-webinar Group A/B follow-up inside Campaign Builder.',
      durationMin: 2
    }
  ];
}

export function buildWebinarBundleFromTemplate(params: {
  template: WebinarTemplate;
  userId: string;
  businessName: string;
  industry: string;
  targetAudience: string;
  coreOffer: string;
  painPoint: string;
  primaryColor?: string;
  secondaryColor?: string;
  customTitle?: string;
  presenterName?: string;
}): WebinarBundle {
  const uid = params.userId || 'workspace_owner';
  const bName = params.businessName?.trim() || 'Your Business';
  const industry = params.industry?.trim() || 'Digital Services';
  const audience = params.targetAudience?.trim() || 'Business Owners & Growth Leaders';
  const offer = params.coreOffer?.trim() || `${bName} Flagship Program`;
  const pain = params.painPoint?.trim() || 'Inconsistent lead generation and fragmented conversion systems';
  const presenter = params.presenterName?.trim() || `${bName} Lead Strategist`;
  const primary = params.primaryColor || '#5555E8';
  const secondary = params.secondaryColor || '#1E293B';

  const now = new Date();
  const scheduledDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  scheduledDate.setHours(14, 0, 0, 0);
  const scheduledIso = scheduledDate.toISOString();
  const nowIso = now.toISOString();

  const webinarId = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const rawTitle =
    params.customTitle?.trim() ||
    `${params.template.name}: Practical ${industry} Blueprint for ${bName}`;
  const slug = `${slugifyWebinarTitle(bName)}-${slugifyWebinarTitle(params.template.id)}-${Math.random().toString(36).slice(2, 5)}`;

  const isPreRecorded =
    params.template.format === 'evergreen' ||
    params.template.format === 'on_demand' ||
    params.template.format === 'automated';

  const learningOutcomes = [
    `How ${audience} systematically resolve ${pain}`,
    `The step-by-step ${industry} conversion blueprint used by ${bName}`,
    `Practical rollout checklist & next-step roadmap tailored for ${offer}`
  ];

  const reminderEmails: WebinarEmailStep[] = [
    {
      id: 'rem_1',
      key: 'immediate',
      label: 'Email 1: Immediately After Registration',
      timingLabel: 'Instant (T+0 min)',
      offsetMinutesBefore: 0,
      subject: `Confirmed: Your seat for "${rawTitle}"`,
      senderName: bName,
      body: `Hi {{first_name}},\n\nYou are officially registered for "${rawTitle}" hosted by ${presenter} at ${bName}.\n\nDate & Time: {{webinar_datetime}} ({{timezone}})\nDuration: ${params.template.durationMinutes} minutes\n\nAccess & Calendar Details:\n• Confirmation Page: {{confirmation_url}}\n• Join Link: {{join_url}}\n\nWe will send brief reminders before we start so you don't miss the live breakdown.\n\nUnsubscribe anytime: {{unsubscribe_url}}`,
      ctaText: 'View Confirmation & Add to Calendar',
      enabled: true
    },
    {
      id: 'rem_2',
      key: '24h_before',
      label: 'Email 2: 24 Hours Before Webinar',
      timingLabel: '24 Hours Before Start',
      offsetMinutesBefore: 1440,
      subject: `Tomorrow: "${rawTitle}" — key takeaways inside`,
      senderName: bName,
      body: `Hi {{first_name}},\n\nA quick reminder that "${rawTitle}" begins in 24 hours ({{webinar_datetime}} {{timezone}}).\n\nHere is what we will cover together:\n- ${learningOutcomes.join('\n- ')}\n\nKeep your join link handy: {{join_url}}\n\nSee you tomorrow,\n${presenter} (${bName})\n\nUnsubscribe: {{unsubscribe_url}}`,
      ctaText: 'Save Join Link & Calendar Event',
      enabled: true
    },
    {
      id: 'rem_3',
      key: '1h_before',
      label: 'Email 3: 1 Hour Before Webinar',
      timingLabel: '1 Hour Before Start',
      offsetMinutesBefore: 60,
      subject: `Starting in 1 hour: Join instructions for ${bName}`,
      senderName: bName,
      body: `Hi {{first_name}},\n\nWe kick off "${rawTitle}" in just 1 hour!\n\nMake sure you have a quiet spot ready and test your link below a few minutes early:\n{{join_url}}\n\nLooking forward to seeing you live,\n${presenter}\n\nUnsubscribe: {{unsubscribe_url}}`,
      ctaText: 'Open Webinar Waiting Room',
      enabled: true
    },
    {
      id: 'rem_4',
      key: '15m_before',
      label: 'Email 4: 15 Minutes Before',
      timingLabel: '15 Minutes Before Start',
      offsetMinutesBefore: 15,
      subject: `15 minutes left: "${rawTitle}"`,
      senderName: bName,
      body: `Hi {{first_name}},\n\nDoors open in 15 minutes. Click directly below to join:\n{{join_url}}\n\nSee you inside,\n${bName}`,
      ctaText: 'Join Webinar Now',
      enabled: true
    },
    {
      id: 'rem_5',
      key: 'starting_now',
      label: 'Email 5: Webinar Starting Now',
      timingLabel: 'At Scheduled Start Time',
      offsetMinutesBefore: 0,
      subject: `We are LIVE: Join "${rawTitle}" now`,
      senderName: bName,
      body: `Hi {{first_name}},\n\n"${rawTitle}" is starting right now!\n\nClick here to enter the room immediately:\n{{join_url}}\n\nSee you inside,\n${presenter}`,
      ctaText: 'Enter Live Session Now',
      enabled: true
    }
  ];

  const followUpGroups: WebinarFollowUpGroup[] = [
    {
      id: 'fg_a',
      groupKey: 'group_a_attended',
      title: 'Group A: Attended the Webinar',
      segmentDescription: 'Sent to verified attendees (attendanceStatus = attended)',
      delayHoursAfterEnd: 2,
      subject: `Thank you for attending "${rawTitle}" + Replay & Resources`,
      body: `Hi {{first_name}},\n\nThank you for joining us live for "${rawTitle}"!\n\nReplay & Resources: {{replay_url}}\n\nFor anyone ready to implement with our direct support, here are the details for ${offer}:\n{{offer_url}}\n\nReply directly with any questions.\n${presenter} (${bName})\n\nUnsubscribe: {{unsubscribe_url}}`,
      ctaText: 'Access Replay & Next Step',
      stopSalesSequence: false,
      enabled: true
    },
    {
      id: 'fg_b',
      groupKey: 'group_b_no_show',
      title: 'Group B: Registered But Did Not Attend (No-Shows)',
      segmentDescription: 'Sent to registrants marked did_not_attend after the session',
      delayHoursAfterEnd: 3,
      subject: `We missed you today — catch the key takeaways & recording`,
      body: `Hi {{first_name}},\n\nWe missed seeing you live at "${rawTitle}" today.\n\nIf a conflict came up, you can catch the full training replay & summary here:\n{{replay_url}}\n\nIf you would like to explore ${offer} directly, visit:\n{{offer_url}}\n\nBest,\n${presenter} (${bName})\n\nUnsubscribe: {{unsubscribe_url}}`,
      ctaText: 'Watch Recording Replay',
      stopSalesSequence: false,
      enabled: true
    },
    {
      id: 'fg_c',
      groupKey: 'group_c_attended_not_converted',
      title: 'Group C: Attended But Did Not Convert',
      segmentDescription: 'Sent to attendees who have not converted after 24 hours',
      delayHoursAfterEnd: 24,
      subject: `Quick answers to common questions on ${offer}`,
      body: `Hi {{first_name}},\n\nFollowing up after yesterday’s training—most teams ask how to get started quickly with ${offer}.\n\nYou can revisit the replay & FAQ or book a brief walkthrough here:\n{{offer_url}}\n\nHappy to answer any specifics,\n${presenter}\n\nUnsubscribe: {{unsubscribe_url}}`,
      ctaText: 'Review Offer & FAQ',
      stopSalesSequence: false,
      enabled: true
    },
    {
      id: 'fg_d',
      groupKey: 'group_d_converted',
      title: 'Group D: Converted Customers (Onboarding & Suppress Promo)',
      segmentDescription: 'Stops promotional sales drips and sends welcome onboarding',
      delayHoursAfterEnd: 1,
      subject: `Welcome aboard! Next steps for ${offer}`,
      body: `Hi {{first_name}},\n\nWelcome to ${bName}! Thank you for taking action with ${offer}.\n\nPromotional webinar reminders have been stopped automatically for your account. Your onboarding portal & next steps are linked below:\n{{offer_url}}\n\nWe are excited to work with you,\n${presenter} (${bName})`,
      ctaText: 'View Onboarding Steps',
      stopSalesSequence: true,
      enabled: true
    }
  ];

  const automations: WebinarAutomationRule[] = [
    {
      id: 'wa_reg_crm',
      name: 'New Registration -> Save & Sync CRM Contact',
      trigger: 'new_registration',
      action: 'add_crm_contact',
      actionDetail: 'Create/update deduplicated CRM deal + tag "Webinar Registrant"',
      enabled: true,
      executionsCount: 0
    },
    {
      id: 'wa_confirm_email',
      name: 'Registration Confirmed -> Send Immediate Confirmation Email',
      trigger: 'registration_confirmed',
      action: 'send_confirmation_email',
      actionDetail: 'Dispatch Email 1 via configured SMTP/Resend/Gmail provider',
      enabled: true,
      executionsCount: 0
    },
    {
      id: 'wa_reminders',
      name: 'Reminders Due (24h / 1h / 15m / Live) -> Dispatch Reminders',
      trigger: 'reminder_due',
      action: 'send_reminder_email',
      actionDetail: 'Send scheduled pre-webinar reminder with join link to non-unsubscribed registrants',
      enabled: true,
      executionsCount: 0
    },
    {
      id: 'wa_attendance',
      name: 'Attendance Recorded -> Auto-Segment & Tag CRM',
      trigger: 'attendance_recorded',
      action: 'add_contact_tag',
      actionDetail: 'Apply "Webinar Attendee" or "Webinar No-show" & update CRM stage',
      enabled: true,
      executionsCount: 0
    },
    {
      id: 'wa_followup',
      name: 'Webinar Completed -> Trigger Group A/B/C/D Follow-Up',
      trigger: 'webinar_completed',
      action: 'send_followup_email',
      actionDetail: 'Route attendees to Group A, no-shows to Group B, converted customers to Group D onboarding',
      enabled: true,
      executionsCount: 0
    },
    {
      id: 'wa_converted',
      name: 'Lead Converted -> Stop Promo Drips & Mark Customer',
      trigger: 'lead_converted',
      action: 'update_lead_status',
      actionDetail: 'Tag "Webinar Customer", move CRM deal to Closed Won, stop promotional follow-ups',
      enabled: true,
      executionsCount: 0
    }
  ];

  const sections = buildDefaultPresentationSections({
    title: rawTitle,
    businessName: bName,
    presenterName: presenter,
    audience,
    painPoint: pain,
    coreOffer: offer,
    outcomes: learningOutcomes
  });

  const presentation: WebinarPresentation = {
    id: `pres_${webinarId}`,
    webinarId,
    userId: uid,
    title: `${rawTitle} — Presentation Deck`,
    sections,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const webinar: WebinarFunnel = {
    id: webinarId,
    userId: uid,
    templateId: params.template.id,
    title: rawTitle,
    slug,
    description: params.template.description,
    category: params.template.category,
    targetAudience: audience,
    presenterName: presenter,
    status: 'draft',
    format: params.template.format,
    scheduledAt: scheduledIso,
    timezone: 'America/New_York',
    durationMinutes: params.template.durationMinutes,
    businessName: bName,
    brandColors: {
      primary,
      secondary,
      accent: '#10B981',
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Inter'
    },
    platformConfig: {
      platform: 'zoom',
      meetingId: '',
      accessUrl: '',
      passcode: '',
      hostName: presenter,
      hostEmail: '',
      joinInstructions: 'Click the join link 5 minutes before the scheduled start time. Audio & slides stream directly inside your webinar room.'
    },
    strategy: {
      businessPrompt: `Business: ${bName} (${industry}). Audience: ${audience}. Core Offer: ${offer}.`,
      webinarTitle: rawTitle,
      webinarSubtitle: `Practical session for ${audience} looking to solve ${pain}`,
      webinarObjective: `Educate ${audience} on overcoming ${pain} and convert engaged attendees into ${offer}.`,
      idealAudience: audience,
      painPoints: [
        pain,
        `Disconnected ${industry} execution costing time and qualified leads`,
        `Lack of a measurable system connecting marketing to revenue`
      ],
      mainPromise: `Leave with a clear, actionable ${industry} framework tailored by ${bName}.`,
      learningOutcomes,
      agenda: [
        { time: '00–10 min', topic: 'Root Cause Breakdown', description: `Why ${pain} persists for ${audience}` },
        { time: '10–35 min', topic: 'Core Step-by-Step Framework', description: 'Live teaching walkthrough & practical examples' },
        { time: '35–50 min', topic: 'Q&A + Next Step Invitation', description: `Live questions and introducing ${offer}` }
      ],
      presentationOutline: sections.map((s) => `${s.label}: ${s.title}`),
      recommendedDurationMinutes: params.template.durationMinutes,
      marketingStrategy: `Drive targeted traffic from social, search, and your email list using UTMs, capture registrations with custom qualification fields, and run automated T-24h/T-1h/T-15m/Live reminders.`,
      registrationPageCopy: `Join ${bName} for a focused ${params.template.durationMinutes}-minute session showing ${audience} how to overcome ${pain}.`,
      promotionalHeadlines: [
        `Free Training for ${audience}: Solve ${pain}`,
        `Inside ${bName}’s ${params.template.durationMinutes}-Minute ${industry} Blueprint`,
        `Stop Guessing on ${industry} Growth — Live Breakdown`
      ],
      socialPromoPosts: [
        `We are hosting a ${params.template.format === 'live' ? 'live' : 'featured'} session for ${audience}: "${rawTitle}". Reserve your spot via the link in bio.`,
        `Tired of ${pain}? Join ${presenter} from ${bName} for an actionable ${params.template.durationMinutes}-minute walkthrough.`
      ],
      emailInvitationCopy: `Subject: Invitation: ${rawTitle}\n\nHi {{first_name}},\n\nIf you are focused on ${industry} growth this quarter, join us for "${rawTitle}".\n\nReserve your spot here: {{registration_url}}`,
      recommendedSalesOffer: `${offer} ($${params.template.defaultOfferPrice})`,
      approved: false
    },
    registrationPage: {
      badgeText: params.template.badge,
      heroTitle: rawTitle,
      heroHeadline: rawTitle,
      heroDescription: `A focused ${params.template.durationMinutes}-minute training for ${audience} hosted by ${presenter} (${bName}).`,
      heroCtaText: params.template.suggestedCta,
      learnSectionTitle: "What You'll Learn Inside This Session",
      learningOutcomes,
      problemsAddressed: [
        pain,
        'Unclear campaign ROI without end-to-end attribution',
        'Manual follow-up gaps causing registered leads to go cold'
      ],
      presenterName: presenter,
      presenterTitle: `Lead Strategist, ${bName}`,
      presenterBio: `${presenter} leads growth systems at ${bName}, helping ${audience} turn acquisition into measurable revenue.`,
      presenterExpertise: [industry, 'Conversion Strategy', 'Lifecycle Automation'],
      faqItems: [
        {
          question: 'How long is the webinar session?',
          answer: `The core presentation is ${params.template.durationMinutes} minutes, including structured Q&A.`
        },
        {
          question: 'Is this session live or pre-recorded?',
          answer: isPreRecorded
            ? `This session is a pre-recorded ${params.template.format === 'on_demand' ? 'on-demand' : 'automated evergreen'} presentation so you can access it cleanly.`
            : 'This is a scheduled live webinar hosted on our connected external webinar platform.'
        },
        {
          question: 'How do I receive the joining link?',
          answer: 'Immediately after registering, you will be redirected to the confirmation page with calendar & joining details (and sent a confirmation email when the host email provider is connected).'
        }
      ],
      socialProofEnabled: false,
      socialProofNote: 'Only add genuine, verified customer quotes or credentials that you supply directly.',
      socialProofItems: [],
      privacyNote: 'Your registration details are encrypted and used only for webinar reminders and requested resources.',
      finalCtaHeadline: 'Ready to Save Your Spot?',
      finalCtaButtonText: params.template.suggestedCta,
      visibleSections: {
        whatYouWillLearn: true,
        details: true,
        presenter: true,
        faq: true,
        socialProof: false,
        finalCta: true
      }
    },
    registrationForm: {
      title: 'Reserve Your Seat',
      subtitle: isPreRecorded
        ? 'Complete registration below to unlock instant replay / scheduled viewing access.'
        : 'Enter your details below for calendar details and joining instructions.',
      submitButtonText: params.template.suggestedCta,
      requireConsent: true,
      consentLabel: `Yes, send me joining instructions, reminders, and resources from ${bName}.`,
      fields: [
        { id: 'wf_name', name: 'firstName', label: 'Full Name', type: 'text', placeholder: 'Alex Morgan', required: true },
        { id: 'wf_email', name: 'email', label: 'Email Address', type: 'email', placeholder: 'alex@company.com', required: true },
        { id: 'wf_phone', name: 'phone', label: 'Phone Number (Optional)', type: 'tel', placeholder: '+1 (555) 234-5678', required: false },
        { id: 'wf_company', name: 'company', label: 'Company Name (Optional)', type: 'text', placeholder: 'Company / Brand', required: false }
      ]
    },
    confirmationPage: {
      successHeadline: 'Your Registration is Confirmed!',
      successSubheadline: `Save your calendar invite and joining link below so you don’t miss "${rawTitle}".`,
      joinButtonText: 'Join Webinar Room',
      joinInstructions: 'We recommend joining 5 minutes early. Click Add to Calendar below to save the time in your local timezone.',
      calendarNote: 'Compatible with Google Calendar, Apple Calendar (.ics), and Outlook.',
      showCountdown: !isPreRecorded,
      showSocialShare: true,
      additionalResourcesTitle: 'Before the Session Starts',
      additionalResources: [
        {
          title: `${bName} Session Prep Notes`,
          url: '',
          description: 'Bring one active campaign or conversion goal you want feedback on during Q&A.'
        }
      ]
    },
    replayPage: {
      enabled: isPreRecorded,
      isPreRecordedNotice: 'On-Demand / Pre-Recorded Webinar Replay — watch at your convenience and review the featured offer below.',
      recordingUrl: '',
      replayHeadline: `${rawTitle} — Full Session Replay`,
      replayDescription: `Watch the complete training presentation from ${bName} and review the implementation offer below.`,
      requireRegistrationForReplay: false,
      evergreenMode: params.template.format === 'evergreen',
      replayCtaText: `Claim ${offer}`
    },
    salesOffer: {
      destinationType: params.template.offerDestination,
      offerHeadline: `Ready to Implement With ${bName}?`,
      offerDescription: `Upgrade to ${offer} for guided execution, templates, and direct strategic support tailored for ${audience}.`,
      productOrServiceName: offer,
      priceDisplay: `$${params.template.defaultOfferPrice}`,
      numericPrice: params.template.defaultOfferPrice,
      currency: 'USD',
      bonuses: [
        'Session implementation checklist & playbook',
        'Priority onboarding review with our team'
      ],
      ctaText: `Get Started with ${offer}`,
      offerUrl: '',
      availabilityNote: 'Special webinar attendee next-step option',
      showOnConfirmation: true,
      showOnReplay: true
    },
    reminderEmails,
    followUpGroups,
    automations,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return {
    webinar,
    presentation,
    registrations: [],
    conversions: [],
    analyticsEvents: [],
    analyticsSummary: {
      uniqueVisitors: 0,
      formStarts: 0,
      totalRegistrations: 0,
      confirmedRegistrations: 0,
      verifiedAttendees: null,
      noShowCount: null,
      attendanceDataRecorded: false,
      attendanceRate: null,
      noShowRate: null,
      registrationConversionRate: null,
      salesConversionRate: null,
      averageWatchDurationMin: null,
      replayViews: 0,
      emailsSent: 0,
      ctaClicks: 0,
      leadsGenerated: 0,
      qualifiedLeads: 0,
      confirmedSales: 0,
      revenueGenerated: 0,
      sourceBreakdown: []
    }
  };
}
