import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  OperationType,
  handleFirestoreError
} from '../firebase';
import { safeStorage } from '../utils/safeStorage';
import { generatePageHtml } from '../utils/pageArchitectHtmlGenerator';
import type { FunnelStep, SectionData } from '../types/pageArchitect';

export type DomainType = 'subdomain' | 'custom';
export type DomainVerificationStatus =
  | 'pending_dns'
  | 'dns_verified'
  | 'ssl_active'
  | 'active'
  | 'error';
export type TargetSiteType = 'page_architect' | 'campaign_landing' | 'funnel' | 'webinar';

export interface DomainPlatformConfig {
  subdomainBaseDomain: string;
  cnameTarget: string;
  aRecordIp: string;
  cloudflareEnabled: boolean;
  previewBasePath: string;
}

export interface PublishedSitePagePayload {
  id: string;
  path: string;
  title: string;
  html: string;
}

export interface PublishedSiteRecord {
  id: string;
  userId: string;
  projectId: string;
  businessName: string;
  subdomainSlug: string;
  subdomainHostname: string;
  customDomain?: string;
  targetType: TargetSiteType;
  funnelSlug?: string;
  pages?: PublishedSitePagePayload[];
  status: 'published' | 'unpublished';
  webhookUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteLeadRecord {
  id: string;
  siteId: string;
  subdomainSlug: string;
  userId: string;
  projectId: string;
  pagePath: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  note?: string;
  sourceHost?: string;
  createdAt: string;
}

export interface DomainDnsDiagnostics {
  checkedAt: string;
  resolverUsed: string;
  txtHost: string;
  expectedTxtValue: string;
  observedTxt: string[];
  txtMatched: boolean;
  cnameHost: string;
  expectedCnameTarget: string;
  observedCname: string[];
  observedA: string[];
  routingMatched: boolean;
  errors: string[];
}

export interface DomainBindingRecord {
  id: string;
  userId: string;
  projectId: string;
  siteId: string;
  hostname: string;
  type: DomainType;
  subdomainSlug?: string;
  targetType: TargetSiteType;
  verificationToken: string;
  txtHost: string;
  cnameTarget: string;
  aRecordIp: string;
  txtVerified: boolean;
  routingVerified: boolean;
  sslStatus: 'pending' | 'issuing' | 'active' | 'error';
  status: DomainVerificationStatus;
  cloudflareHostnameId?: string;
  cloudflareSslStatus?: string;
  lastCheckedAt?: string;
  errorMessage?: string;
  diagnostics?: DomainDnsDiagnostics;
  createdAt: string;
  updatedAt: string;
}

function sanitizeFirestoreId(raw: string, prefix = 'dom'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 110);
  return cleaned.length > 0 ? cleaned : `${prefix}_${Date.now()}`;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to publish subdomains or connect custom domains.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

function isPermissionDenied(err: unknown): boolean {
  const code = (err as any)?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'permission-denied' || msg.toLowerCase().includes('insufficient permissions');
}

function normalizeSubdomainSlug(raw: string): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || 'site';
}

async function syncSiteToFirestore(site: PublishedSiteRecord): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== site.userId) return;

  const safeId = sanitizeFirestoreId(site.id, 'site');
  const safeProjectId = sanitizeFirestoreId(site.projectId || 'proj_default', 'proj');
  const safeSlug = normalizeSubdomainSlug(site.subdomainSlug || 'site');
  const path = `published_sites/${safeId}`;
  const siteRef = doc(db, 'published_sites', safeId);

  const mutableFields = {
    businessName: String(site.businessName || 'NovaContentAI Site').slice(0, 160),
    subdomainSlug: safeSlug,
    subdomainHostname: String(site.subdomainHostname || `${safeSlug}.novacontent.site`).slice(0, 253),
    ...(site.customDomain ? { customDomain: String(site.customDomain).slice(0, 253) } : {}),
    targetType: site.targetType || 'page_architect',
    ...(site.funnelSlug ? { funnelSlug: String(site.funnelSlug).slice(0, 128) } : {}),
    pageCount: Math.max(1, Math.min(50, site.pages?.length || 1)),
    status: site.status === 'unpublished' ? 'unpublished' : 'published',
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(siteRef);
    if (!existingSnap.exists()) {
      await setDoc(siteRef, {
        id: safeId,
        userId: currentUser.uid,
        projectId: safeProjectId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const needsCreatedAt = !existingData?.createdAt;
      await updateDoc(siteRef, {
        ...mutableFields,
        ...(needsCreatedAt ? { createdAt: serverTimestamp() } : {}),
      });
    }
  } catch (err) {
    if (isPermissionDenied(err)) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {}
    }
  }
}

async function syncBindingToFirestore(binding: DomainBindingRecord): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== binding.userId) return;

  const safeId = sanitizeFirestoreId(binding.id, 'dom');
  const safeProjectId = sanitizeFirestoreId(binding.projectId || 'proj_default', 'proj');
  const safeSiteId = sanitizeFirestoreId(binding.siteId, 'site');
  const path = `domain_bindings/${safeId}`;
  const bindingRef = doc(db, 'domain_bindings', safeId);

  const mutableFields = {
    siteId: safeSiteId,
    hostname: String(binding.hostname).slice(0, 253),
    ...(binding.subdomainSlug ? { subdomainSlug: normalizeSubdomainSlug(binding.subdomainSlug) } : {}),
    targetType: binding.targetType || 'page_architect',
    verificationToken: String(binding.verificationToken || 'platform-managed').slice(0, 128),
    ...(binding.txtHost ? { txtHost: String(binding.txtHost).slice(0, 253) } : {}),
    ...(binding.cnameTarget ? { cnameTarget: String(binding.cnameTarget).slice(0, 253) } : {}),
    ...(binding.aRecordIp ? { aRecordIp: String(binding.aRecordIp).slice(0, 64) } : {}),
    txtVerified: Boolean(binding.txtVerified),
    routingVerified: Boolean(binding.routingVerified),
    sslStatus: binding.sslStatus,
    status: binding.status,
    ...(binding.lastCheckedAt ? { lastCheckedAt: String(binding.lastCheckedAt).slice(0, 64) } : {}),
    ...(binding.errorMessage ? { errorMessage: String(binding.errorMessage).slice(0, 500) } : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(bindingRef);
    if (!existingSnap.exists()) {
      await setDoc(bindingRef, {
        id: safeId,
        userId: currentUser.uid,
        projectId: safeProjectId,
        type: binding.type,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const needsCreatedAt = !existingData?.createdAt;
      await updateDoc(bindingRef, {
        ...mutableFields,
        ...(needsCreatedAt ? { createdAt: serverTimestamp() } : {}),
      });
    }
  } catch (err) {
    if (isPermissionDenied(err)) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {}
    }
  }
}

export async function fetchDomainPlatformConfig(): Promise<DomainPlatformConfig> {
  try {
    const res = await fetch('/api/domains/config');
    const data = await res.json();
    if (res.ok && data?.config) return data.config;
  } catch {}
  return {
    subdomainBaseDomain: 'novacontent.site',
    cnameTarget: 'sites.novacontent.site',
    aRecordIp: '',
    cloudflareEnabled: false,
    previewBasePath: '/site'
  };
}

export async function fetchMyDomainsAndSites(): Promise<{
  config: DomainPlatformConfig;
  sites: PublishedSiteRecord[];
  bindings: DomainBindingRecord[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/domains/my', { headers });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to load domains.');
  }
  return {
    config: data.config,
    sites: data.sites || [],
    bindings: data.bindings || []
  };
}

export async function publishSubdomainSite(params: {
  projectId: string;
  siteId?: string;
  businessName: string;
  subdomainSlug: string;
  targetType: TargetSiteType;
  funnelSlug?: string;
  webhookUrl?: string;
  pages: PublishedSitePagePayload[];
}): Promise<{
  site: PublishedSiteRecord;
  binding: DomainBindingRecord;
  livePreviewPath: string;
  livePreviewUrl: string;
  subdomainUrl: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/domains/publish-subdomain', {
    method: 'POST',
    headers,
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to publish subdomain.');
  }

  // Persist lightweight summary in safeStorage + Firestore
  try {
    safeStorage.setItem(
      `novacontent_domains_${auth.currentUser?.uid || 'default'}`,
      JSON.stringify({
        subdomainSlug: data.site.subdomainSlug,
        customDomain: data.site.customDomain || '',
        livePreviewPath: data.livePreviewPath,
        updatedAt: new Date().toISOString()
      })
    );
  } catch {}

  await Promise.allSettled([
    syncSiteToFirestore(data.site),
    syncBindingToFirestore(data.binding)
  ]);

  return {
    site: data.site,
    binding: data.binding,
    livePreviewPath: data.livePreviewPath,
    livePreviewUrl: data.livePreviewUrl,
    subdomainUrl: data.subdomainUrl
  };
}

export async function registerCustomDomainBinding(params: {
  projectId: string;
  siteId?: string;
  businessName?: string;
  subdomainSlug?: string;
  hostname: string;
  targetType?: TargetSiteType;
  pages?: PublishedSitePagePayload[];
}): Promise<{ binding: DomainBindingRecord; config: DomainPlatformConfig }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/domains/custom', {
    method: 'POST',
    headers,
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to register custom domain.');
  }

  await syncBindingToFirestore(data.binding);

  return {
    binding: data.binding,
    config: data.config
  };
}

export async function verifyCustomDomainBinding(
  bindingId: string
): Promise<DomainBindingRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/domains/custom/${encodeURIComponent(bindingId)}/verify`, {
    method: 'POST',
    headers
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'DNS verification failed.');
  }

  await syncBindingToFirestore(data.binding);
  return data.binding;
}

export async function removeCustomDomainBinding(bindingId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/domains/custom/${encodeURIComponent(bindingId)}`, {
    method: 'DELETE',
    headers
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to disconnect domain.');
  }

  try {
    await deleteDoc(doc(db, 'domain_bindings', sanitizeFirestoreId(bindingId, 'dom')));
  } catch {}
}

export async function fetchMySiteLeads(projectId?: string): Promise<SiteLeadRecord[]> {
  const headers = await getAuthHeaders();
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
  const res = await fetch(`/api/domains/my/leads${qs}`, {
    method: 'GET',
    headers
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed loading captured leads.');
  }
  return Array.isArray(data.leads) ? data.leads : [];
}

export async function deleteSiteLead(leadId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/domains/my/leads/${encodeURIComponent(leadId)}`, {
    method: 'DELETE',
    headers
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed removing captured lead.');
  }
}

export function compilePageArchitectPages(params: {
  funnelPages: FunnelStep[];
  pageSectionsMap: Record<string, SectionData[]>;
  fallbackSectionsResolver: (step: FunnelStep) => SectionData[];
  brandTitle: string;
}): PublishedSitePagePayload[] {
  const { funnelPages, pageSectionsMap, fallbackSectionsResolver, brandTitle } = params;
  return funnelPages.map((step, index) => {
    const sections =
      pageSectionsMap[step.id] && pageSectionsMap[step.id].length > 0
        ? pageSectionsMap[step.id]
        : fallbackSectionsResolver(step);
    const html =
      step.renderEngine === 'prompt_studio' && step.customHtml?.trim()
        ? step.customHtml
        : generatePageHtml(step, sections, brandTitle, funnelPages);
    const path =
      index === 0 || step.slug === '/'
        ? '/'
        : step.slug.startsWith('/')
        ? step.slug
        : `/${step.id}`;
    return {
      id: step.id,
      path,
      title: `${step.name} — ${brandTitle}`,
      html
    };
  });
}

export function compileCampaignLandingHtml(params: {
  businessName: string;
  headline: string;
  subtext: string;
  badge: string;
  ctaText: string;
  primaryColor: string;
  landingBgImage: string;
  readabilityDarkness: number;
}): string {
  const esc = (v: string) =>
    String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(params.primaryColor)
    ? params.primaryColor
    : '#5555E8';
  const safeOpacity = Math.min(95, Math.max(15, Number(params.readabilityDarkness) || 80)) / 100;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(params.headline)} | ${esc(params.businessName)}</title>
  <meta name="description" content="${esc(params.subtext)}" />
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Plus Jakarta Sans', sans-serif; background-color: #090D10; color: #FFFFFF; }
    h1, h2, h3 { font-family: 'Playfair Display', serif; }
  </style>
</head>
<body class="min-h-screen antialiased">
  <nav class="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur sticky top-0 z-40 px-6 py-4">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <div class="text-lg font-extrabold tracking-tight text-white">${esc(params.businessName)}</div>
      <a href="#register" style="background-color:${safeColor}" class="px-4 py-2 rounded-xl text-white text-xs font-bold shadow-lg hover:opacity-90 transition">${esc(params.ctaText)}</a>
    </div>
  </nav>

  <header class="relative px-6 py-28 sm:py-36 text-center bg-cover bg-center" style="background-image:url('${esc(params.landingBgImage)}');">
    <div class="absolute inset-0 bg-black" style="opacity:${safeOpacity};"></div>
    <div class="relative max-w-4xl mx-auto space-y-6">
      <div class="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-amber-300 text-xs font-bold uppercase tracking-wider">
        ${esc(params.badge)}
      </div>
      <h1 class="text-4xl sm:text-6xl font-black tracking-tight leading-tight">${esc(params.headline)}</h1>
      <p class="text-lg text-zinc-200 max-w-2xl mx-auto leading-relaxed">${esc(params.subtext)}</p>
      <div class="pt-4">
        <a href="#register" style="background-color:${safeColor}" class="inline-block px-8 py-4 rounded-xl text-white font-extrabold text-sm uppercase tracking-wider shadow-2xl hover:opacity-95 transition">${esc(params.ctaText)}</a>
      </div>
    </div>
  </header>

  <section id="register" class="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
    <h2 class="text-2xl sm:text-3xl font-bold">Ready to Get Started with ${esc(params.businessName)}?</h2>
    <p class="text-sm text-zinc-400">Hosted live with NovaContentAI Multi-Tenant Edge Hosting.</p>
  </section>
</body>
</html>`;
}
