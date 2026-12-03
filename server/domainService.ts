import fs from "fs";
import path from "path";
import crypto from "crypto";
import dns from "dns/promises";
import type FirebaseFirestore from "firebase-admin/firestore";

export type DomainType = "subdomain" | "custom";
export type DomainVerificationStatus =
  | "pending_dns"
  | "dns_verified"
  | "ssl_active"
  | "active"
  | "error";
export type TargetSiteType = "page_architect" | "campaign_landing" | "funnel" | "webinar";

export interface PublishedSitePage {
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
  webhookUrl?: string;
  pages: PublishedSitePage[];
  status: "published" | "unpublished";
  createdAt: string;
  updatedAt: string;
}

export interface PublishedSiteLead {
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
  sslStatus: "pending" | "issuing" | "active" | "error";
  status: DomainVerificationStatus;
  cloudflareHostnameId?: string;
  cloudflareSslStatus?: string;
  lastCheckedAt?: string;
  errorMessage?: string;
  diagnostics?: DomainDnsDiagnostics;
  createdAt: string;
  updatedAt: string;
}

interface DomainStoreFile {
  sites: Record<string, PublishedSiteRecord>;
  bindings: Record<string, DomainBindingRecord>;
  leads: PublishedSiteLead[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "domains_store.json");

const RESERVED_SUBDOMAINS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "mail",
  "smtp",
  "imap",
  "pop",
  "sites",
  "cname",
  "cdn",
  "static",
  "assets",
  "staging",
  "dev",
  "prod",
  "dashboard",
  "auth",
  "login",
  "signup",
  "novacontent",
  "novacontentai",
  "support",
  "help",
  "billing",
  "docs",
  "blog",
  "status",
  "ns1",
  "ns2"
]);

let storeCache: DomainStoreFile | null = null;
let storeMtimeMs = 0;

export function getDomainPlatformConfig() {
  const subdomainBaseDomain = (process.env.SUBDOMAIN_BASE_DOMAIN || "novacontent.site")
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, "");
  const cnameTarget = (
    process.env.CUSTOM_DOMAIN_CNAME_TARGET || `sites.${subdomainBaseDomain}`
  )
    .trim()
    .toLowerCase()
    .replace(/\.+$/, "");
  const aRecordIp = (process.env.CUSTOM_DOMAIN_A_RECORD_IP || "").trim();
  const cloudflareEnabled = Boolean(
    process.env.CLOUDFLARE_API_TOKEN?.trim() && process.env.CLOUDFLARE_ZONE_ID?.trim()
  );

  return {
    subdomainBaseDomain,
    cnameTarget,
    aRecordIp,
    cloudflareEnabled,
    previewBasePath: "/site"
  };
}

function ensureStore(): DomainStoreFile {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const stat = fs.statSync(STORE_PATH);
      if (storeCache && stat.mtimeMs === storeMtimeMs) {
        return storeCache;
      }
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        storeCache = {
          sites: parsed.sites || {},
          bindings: parsed.bindings || {},
          leads: Array.isArray(parsed.leads) ? parsed.leads : []
        };
        storeMtimeMs = stat.mtimeMs;
        return storeCache;
      }
    }
  } catch (err) {
    console.warn("[DOMAIN STORE] Failed loading domains_store.json, initializing clean store:", err);
  }
  if (!storeCache) {
    storeCache = { sites: {}, bindings: {}, leads: [] };
  }
  return storeCache;
}

function persistStore(): void {
  const store = ensureStore();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
    storeMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
  } catch (err) {
    console.warn("[DOMAIN STORE] Failed writing domains_store.json:", err);
  }
}

export function sanitizeId(raw: string, prefix = "dom"): string {
  const cleaned = String(raw || "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 110);
  return cleaned.length > 0 ? cleaned : `${prefix}_${Date.now()}`;
}

export function validateAndNormalizeSubdomainSlug(raw: string): {
  valid: boolean;
  slug: string;
  error?: string;
} {
  const slug = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (slug.length < 3 || slug.length > 63) {
    return {
      valid: false,
      slug,
      error: "Subdomain must be between 3 and 63 characters (letters, numbers, and hyphens)."
    };
  }
  if (!/^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])$/.test(slug)) {
    return {
      valid: false,
      slug,
      error: "Subdomain must start and end with a letter or number."
    };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    return {
      valid: false,
      slug,
      error: `The subdomain "${slug}" is reserved by the platform.`
    };
  }
  return { valid: true, slug };
}

export function validateAndNormalizeCustomHostname(raw: string): {
  valid: boolean;
  hostname: string;
  isApex: boolean;
  error?: string;
} {
  let host = String(raw || "").trim().toLowerCase();
  host = host.replace(/^https?:\/\//i, "");
  host = host.split("/")[0].split("?")[0].split("#")[0];
  host = host.split(":")[0].replace(/\.+$/, "");

  if (!host || host.length > 253) {
    return { valid: false, hostname: host, isApex: false, error: "Please enter a valid domain name." };
  }

  // Block IPs, localhost, internal TLDs
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    return { valid: false, hostname: host, isApex: false, error: "IP addresses cannot be used as a custom domain." };
  }
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    return { valid: false, hostname: host, isApex: false, error: "Internal or local hostnames are not allowed." };
  }

  const cfg = getDomainPlatformConfig();
  if (
    host === cfg.subdomainBaseDomain ||
    host.endsWith(`.${cfg.subdomainBaseDomain}`) ||
    host.endsWith(".novacontentai.app") ||
    host.endsWith(".run.app")
  ) {
    return {
      valid: false,
      hostname: host,
      isApex: false,
      error: "Use the Subdomain tab for platform subdomains instead of Custom Domain."
    };
  }

  const hostRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!hostRegex.test(host)) {
    return {
      valid: false,
      hostname: host,
      isApex: false,
      error: "Invalid domain format. Example: www.yourbrand.com or promo.yourbrand.com"
    };
  }

  const labels = host.split(".");
  const tld = labels[labels.length - 1];
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return { valid: false, hostname: host, isApex: false, error: "Domain must end with a valid public TLD (e.g. .com, .io)." };
  }

  const isApex = labels.length === 2;
  return { valid: true, hostname: host, isApex };
}

function normalizePagePath(rawPath: string): string {
  const cleaned = String(rawPath || "/")
    .trim()
    .split("?")[0]
    .split("#")[0];
  if (!cleaned || cleaned === "/" || cleaned === "/index.html" || cleaned === "index.html") {
    return "/";
  }
  const withoutHtml = cleaned.replace(/\.html$/i, "");
  return withoutHtml.startsWith("/") ? withoutHtml.toLowerCase() : `/${withoutHtml.toLowerCase()}`;
}

export function validatePublicHttpsWebhookUrl(raw?: string | null): {
  valid: boolean;
  url?: string;
  error?: string;
} {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { valid: true, url: undefined };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Webhook URL must be a valid https:// URL." };
  }
  if (parsed.protocol !== "https:") {
    return { valid: false, error: "Webhook URL must use HTTPS." };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa") ||
    host === "::1" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:")
  ) {
    return { valid: false, error: "Internal or private webhook hosts are not permitted." };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split(".").map(Number);
    const [a, b] = parts;
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return { valid: false, error: "Private or link-local IP webhook targets are not permitted." };
    }
  }
  return { valid: true, url: parsed.toString() };
}

export async function publishSiteToSubdomain(params: {
  userId: string;
  projectId: string;
  siteId?: string;
  businessName: string;
  subdomainSlug: string;
  targetType: TargetSiteType;
  funnelSlug?: string;
  webhookUrl?: string;
  pages: PublishedSitePage[];
  db?: FirebaseFirestore.Firestore;
}): Promise<{
  site: PublishedSiteRecord;
  binding: DomainBindingRecord;
  livePreviewPath: string;
  subdomainUrl: string;
}> {
  const store = ensureStore();
  const cfg = getDomainPlatformConfig();

  const slugCheck = validateAndNormalizeSubdomainSlug(params.subdomainSlug);
  if (!slugCheck.valid) {
    throw new Error(slugCheck.error || "Invalid subdomain.");
  }

  const webhookCheck = validatePublicHttpsWebhookUrl(params.webhookUrl);
  if (!webhookCheck.valid) {
    throw new Error(webhookCheck.error || "Invalid webhook URL.");
  }

  const cleanSlug = slugCheck.slug;
  const subdomainHostname = `${cleanSlug}.${cfg.subdomainBaseDomain}`;

  // Ownership / anti-squatting guard
  const existingSiteWithSlug = Object.values(store.sites).find(
    (s) => s.subdomainSlug === cleanSlug && s.status === "published"
  );
  if (existingSiteWithSlug && existingSiteWithSlug.userId !== params.userId) {
    throw new Error(`Subdomain "${subdomainHostname}" is already claimed by another workspace.`);
  }

  const existingBindingWithHost = Object.values(store.bindings).find(
    (b) => b.hostname === subdomainHostname
  );
  if (existingBindingWithHost && existingBindingWithHost.userId !== params.userId) {
    throw new Error(`Subdomain "${subdomainHostname}" is already claimed by another workspace.`);
  }

  const safeProjectId = sanitizeId(params.projectId || "proj_default", "proj");
  const resolvedSiteId = sanitizeId(
    params.siteId || existingSiteWithSlug?.id || `site_${params.userId.slice(0, 12)}_${safeProjectId}`,
    "site"
  );

  // Normalize pages and cap each HTML snapshot safely at 1.5MB
  const normalizedPages: PublishedSitePage[] = (params.pages || [])
    .filter((p) => p && typeof p.html === "string" && p.html.trim().length > 0)
    .slice(0, 25)
    .map((p, idx) => ({
      id: sanitizeId(p.id || `page_${idx}`, "page"),
      path: normalizePagePath(p.path || (idx === 0 ? "/" : `/${p.id || idx}`)),
      title: String(p.title || params.businessName || "Landing Page").slice(0, 160),
      html: String(p.html).slice(0, 1_500_000)
    }));

  if (normalizedPages.length === 0) {
    throw new Error("At least one rendered page with HTML content is required to publish.");
  }

  const now = new Date().toISOString();
  const prevSite = store.sites[resolvedSiteId];

  const site: PublishedSiteRecord = {
    id: resolvedSiteId,
    userId: params.userId,
    projectId: safeProjectId,
    businessName: String(params.businessName || "NovaContentAI Site").slice(0, 160),
    subdomainSlug: cleanSlug,
    subdomainHostname,
    customDomain: prevSite?.customDomain,
    targetType: params.targetType,
    funnelSlug: params.funnelSlug ? String(params.funnelSlug).slice(0, 128) : undefined,
    webhookUrl: webhookCheck.url ?? prevSite?.webhookUrl,
    pages: normalizedPages,
    status: "published",
    createdAt: prevSite?.createdAt || now,
    updatedAt: now
  };

  store.sites[resolvedSiteId] = site;

  // Update or create subdomain binding
  const bindingId = sanitizeId(`sub_${resolvedSiteId}`, "sub");
  const prevBinding = store.bindings[bindingId];
  const binding: DomainBindingRecord = {
    id: bindingId,
    userId: params.userId,
    projectId: safeProjectId,
    siteId: resolvedSiteId,
    hostname: subdomainHostname,
    type: "subdomain",
    subdomainSlug: cleanSlug,
    targetType: params.targetType,
    verificationToken: prevBinding?.verificationToken || "platform-managed",
    txtHost: subdomainHostname,
    cnameTarget: cfg.cnameTarget,
    aRecordIp: cfg.aRecordIp,
    txtVerified: true,
    routingVerified: true,
    sslStatus: "active",
    status: "active",
    lastCheckedAt: now,
    createdAt: prevBinding?.createdAt || now,
    updatedAt: now
  };

  store.bindings[bindingId] = binding;
  persistStore();

  // Optional best-effort server-side Firestore mirror
  if (params.db) {
    try {
      const { FieldValue } = await import("firebase-admin/firestore");
      await params.db.collection("published_sites").doc(resolvedSiteId).set(
        {
          id: site.id,
          userId: site.userId,
          projectId: site.projectId,
          businessName: site.businessName,
          subdomainSlug: site.subdomainSlug,
          subdomainHostname: site.subdomainHostname,
          ...(site.customDomain ? { customDomain: site.customDomain } : {}),
          targetType: site.targetType,
          ...(site.funnelSlug ? { funnelSlug: site.funnelSlug } : {}),
          pageCount: site.pages.length,
          status: site.status,
          ...(!prevSite ? { createdAt: FieldValue.serverTimestamp() } : {}),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    } catch {
      // Starter-tier Firestore Admin SDK may lack IAM permissions; client SDK syncs directly too.
    }
  }

  return {
    site,
    binding,
    livePreviewPath: `/site/${cleanSlug}`,
    subdomainUrl: `https://${subdomainHostname}`
  };
}

async function createCloudflareCustomHostname(hostname: string): Promise<{
  id?: string;
  sslStatus?: string;
  error?: string;
}> {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (!token || !zoneId) return {};

  try {
    const listRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/custom_hostnames?hostname=${encodeURIComponent(hostname)}`,
      {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
      }
    );
    const listData = (await listRes.json()) as any;
    if (listRes.ok && Array.isArray(listData.result) && listData.result.length > 0) {
      const existing = listData.result[0];
      return { id: existing.id, sslStatus: existing.ssl?.status || existing.status };
    }

    const createRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/custom_hostnames`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          hostname,
          ssl: { method: "txt", type: "dv", settings: { min_tls_version: "1.2" } }
        })
      }
    );
    const createData = (await createRes.json()) as any;
    if (createRes.ok && createData.result?.id) {
      return {
        id: createData.result.id,
        sslStatus: createData.result.ssl?.status || createData.result.status
      };
    }
    return { error: createData.errors?.[0]?.message || "Cloudflare custom hostname setup error." };
  } catch (err: any) {
    return { error: err?.message || "Failed calling Cloudflare Custom Hostnames API." };
  }
}

async function fetchCloudflareCustomHostnameStatus(hostnameId: string): Promise<{
  status?: string;
  sslStatus?: string;
  verificationErrors?: string[];
}> {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (!token || !zoneId || !hostnameId) return {};

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/custom_hostnames/${encodeURIComponent(hostnameId)}`,
      { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
    );
    const data = (await res.json()) as any;
    if (res.ok && data.result) {
      return {
        status: data.result.status,
        sslStatus: data.result.ssl?.status,
        verificationErrors: Array.isArray(data.result.verification_errors)
          ? data.result.verification_errors
          : undefined
      };
    }
  } catch {}
  return {};
}

async function deleteCloudflareCustomHostname(hostnameId?: string): Promise<void> {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (!token || !zoneId || !hostnameId) return;
  try {
    await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/custom_hostnames/${encodeURIComponent(hostnameId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
      }
    );
  } catch {}
}

export async function registerCustomDomain(params: {
  userId: string;
  projectId: string;
  siteId?: string;
  businessName?: string;
  subdomainSlug?: string;
  hostname: string;
  targetType?: TargetSiteType;
  pages?: PublishedSitePage[];
}): Promise<DomainBindingRecord> {
  const store = ensureStore();
  const cfg = getDomainPlatformConfig();

  const hostCheck = validateAndNormalizeCustomHostname(params.hostname);
  if (!hostCheck.valid) {
    throw new Error(hostCheck.error || "Invalid custom domain.");
  }
  const cleanHost = hostCheck.hostname;

  // Reject if claimed by another user
  const conflict = Object.values(store.bindings).find(
    (b) => b.hostname === cleanHost && b.userId !== params.userId
  );
  if (conflict) {
    throw new Error(`The domain "${cleanHost}" is already registered to another workspace.`);
  }

  const safeProjectId = sanitizeId(params.projectId || "proj_default", "proj");

  // Ensure a target PublishedSite exists (publish HTML if supplied)
  let resolvedSiteId = params.siteId ? sanitizeId(params.siteId, "site") : "";
  if (params.pages && params.pages.length > 0 && params.subdomainSlug) {
    const pub = await publishSiteToSubdomain({
      userId: params.userId,
      projectId: safeProjectId,
      siteId: resolvedSiteId || undefined,
      businessName: params.businessName || cleanHost,
      subdomainSlug: params.subdomainSlug,
      targetType: params.targetType || "page_architect",
      pages: params.pages
    });
    resolvedSiteId = pub.site.id;
  } else if (!resolvedSiteId || !store.sites[resolvedSiteId]) {
    const byProject = Object.values(store.sites).find(
      (s) => s.userId === params.userId && s.projectId === safeProjectId
    );
    if (byProject) {
      resolvedSiteId = byProject.id;
    }
  }

  if (!resolvedSiteId) {
    resolvedSiteId = sanitizeId(`site_${params.userId.slice(0, 12)}_${safeProjectId}`, "site");
  }

  const bindingId = sanitizeId(`cust_${cleanHost.replace(/\./g, "_")}`, "cust");
  const existing = store.bindings[bindingId];
  const verificationToken =
    existing?.verificationToken && existing.userId === params.userId
      ? existing.verificationToken
      : `novacontent-verify=${crypto.randomBytes(12).toString("hex")}`;

  const txtHost = `_novacontent.${cleanHost}`;
  const cfResult = await createCloudflareCustomHostname(cleanHost);
  const now = new Date().toISOString();

  const binding: DomainBindingRecord = {
    id: bindingId,
    userId: params.userId,
    projectId: safeProjectId,
    siteId: resolvedSiteId,
    hostname: cleanHost,
    type: "custom",
    targetType: params.targetType || "page_architect",
    verificationToken,
    txtHost,
    cnameTarget: cfg.cnameTarget,
    aRecordIp: cfg.aRecordIp,
    txtVerified: existing?.txtVerified || false,
    routingVerified: existing?.routingVerified || false,
    sslStatus: cfResult.sslStatus === "active" ? "active" : existing?.sslStatus || "pending",
    status: existing?.status || "pending_dns",
    cloudflareHostnameId: cfResult.id || existing?.cloudflareHostnameId,
    cloudflareSslStatus: cfResult.sslStatus || existing?.cloudflareSslStatus,
    errorMessage: cfResult.error,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };

  store.bindings[bindingId] = binding;
  if (store.sites[resolvedSiteId]) {
    store.sites[resolvedSiteId].customDomain = cleanHost;
    store.sites[resolvedSiteId].updatedAt = now;
  }
  persistStore();

  return binding;
}

export async function verifyCustomDomainDns(params: {
  userId: string;
  bindingId: string;
  fallbackHostHeader?: string;
}): Promise<DomainBindingRecord> {
  const store = ensureStore();
  const cfg = getDomainPlatformConfig();
  const binding = store.bindings[params.bindingId];

  if (!binding) {
    throw new Error("Domain binding not found.");
  }
  if (binding.userId !== params.userId) {
    throw new Error("You do not have permission to verify this domain.");
  }

  const resolver = new dns.Resolver();
  try {
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);
  } catch {}

  const resolveWithFallback = async <T>(
    fn: (r: dns.Resolver) => Promise<T>,
    sysFn: () => Promise<T>
  ): Promise<T | null> => {
    try {
      return await fn(resolver);
    } catch {
      try {
        return await sysFn();
      } catch {
        return null;
      }
    }
  };

  const errors: string[] = [];
  const observedTxt: string[] = [];
  const txtTargets = [binding.txtHost, binding.hostname];

  for (const target of txtTargets) {
    const records = await resolveWithFallback(
      (r) => r.resolveTxt(target),
      () => dns.resolveTxt(target)
    );
    if (Array.isArray(records)) {
      for (const chunks of records) {
        const joined = chunks.join("").trim();
        if (joined) observedTxt.push(joined);
      }
    }
  }

  const txtMatched = observedTxt.some((v) => v.includes(binding.verificationToken));
  if (!txtMatched) {
    errors.push(
      `Ownership TXT record not found yet on ${binding.txtHost}. Expected: ${binding.verificationToken}`
    );
  }

  const cnameRecords =
    (await resolveWithFallback(
      (r) => r.resolveCname(binding.hostname),
      () => dns.resolveCname(binding.hostname)
    )) || [];
  const normalizedCnames = cnameRecords.map((c) => c.toLowerCase().replace(/\.+$/, ""));

  const aRecords =
    (await resolveWithFallback(
      (r) => r.resolve4(binding.hostname),
      () => dns.resolve4(binding.hostname)
    )) || [];

  const expectedTargets = new Set<string>([
    binding.cnameTarget.toLowerCase(),
    cfg.cnameTarget.toLowerCase()
  ]);
  if (params.fallbackHostHeader) {
    const cleanHeaderHost = params.fallbackHostHeader.split(":")[0].toLowerCase();
    if (cleanHeaderHost && cleanHeaderHost !== "localhost") {
      expectedTargets.add(cleanHeaderHost);
    }
  }

  let routingMatched = normalizedCnames.some((c) => expectedTargets.has(c));

  if (!routingMatched && cfg.aRecordIp && aRecords.includes(cfg.aRecordIp)) {
    routingMatched = true;
  }

  // Also check if resolved A records of the domain match the resolved A records of expectedTargets (Cloudflare CNAME flattening / proxied DNS)
  if (!routingMatched && aRecords.length > 0) {
    for (const targetHost of expectedTargets) {
      const targetIps =
        (await resolveWithFallback(
          (r) => r.resolve4(targetHost),
          () => dns.resolve4(targetHost)
        )) || [];
      if (targetIps.some((ip) => aRecords.includes(ip))) {
        routingMatched = true;
        break;
      }
    }
  }

  if (!routingMatched) {
    errors.push(
      `DNS routing not pointing to NovaContentAI yet. Point CNAME for ${binding.hostname} to ${binding.cnameTarget}${
        binding.aRecordIp ? ` (or A record to ${binding.aRecordIp})` : ""
      }.`
    );
  }

  // Check Cloudflare custom hostname SSL status if configured
  let cfStatus: { status?: string; sslStatus?: string; verificationErrors?: string[] } = {};
  if (binding.cloudflareHostnameId) {
    cfStatus = await fetchCloudflareCustomHostnameStatus(binding.cloudflareHostnameId);
    if (cfStatus.verificationErrors?.length) {
      errors.push(...cfStatus.verificationErrors);
    }
  }

  const now = new Date().toISOString();
  let sslStatus: DomainBindingRecord["sslStatus"] = "pending";
  let status: DomainVerificationStatus = "pending_dns";

  if (cfStatus.sslStatus === "active" && txtMatched && routingMatched) {
    sslStatus = "active";
    status = "ssl_active";
  } else if (txtMatched && routingMatched) {
    sslStatus = cfg.cloudflareEnabled ? "issuing" : "active";
    status = cfg.cloudflareEnabled ? "dns_verified" : "active";
  } else {
    sslStatus = "pending";
    status = "pending_dns";
  }

  const updated: DomainBindingRecord = {
    ...binding,
    txtVerified: txtMatched,
    routingVerified: routingMatched,
    sslStatus,
    status,
    cloudflareSslStatus: cfStatus.sslStatus || binding.cloudflareSslStatus,
    lastCheckedAt: now,
    errorMessage: errors.length > 0 ? errors[0] : undefined,
    diagnostics: {
      checkedAt: now,
      resolverUsed: "8.8.8.8 / 1.1.1.1",
      txtHost: binding.txtHost,
      expectedTxtValue: binding.verificationToken,
      observedTxt,
      txtMatched,
      cnameHost: binding.hostname,
      expectedCnameTarget: binding.cnameTarget,
      observedCname: normalizedCnames,
      observedA: aRecords,
      routingMatched,
      errors
    },
    updatedAt: now
  };

  store.bindings[binding.id] = updated;
  persistStore();

  return updated;
}

export async function deleteDomainBinding(params: {
  userId: string;
  bindingId: string;
}): Promise<boolean> {
  const store = ensureStore();
  const binding = store.bindings[params.bindingId];
  if (!binding) return false;
  if (binding.userId !== params.userId) {
    throw new Error("You do not have permission to remove this domain.");
  }

  if (binding.cloudflareHostnameId) {
    await deleteCloudflareCustomHostname(binding.cloudflareHostnameId);
  }

  if (binding.type === "custom" && store.sites[binding.siteId]?.customDomain === binding.hostname) {
    store.sites[binding.siteId].customDomain = "";
    store.sites[binding.siteId].updatedAt = new Date().toISOString();
  }

  delete store.bindings[params.bindingId];
  persistStore();
  return true;
}

export function listUserSitesAndBindings(userId: string): {
  sites: PublishedSiteRecord[];
  bindings: DomainBindingRecord[];
} {
  const store = ensureStore();
  const sites = Object.values(store.sites)
    .filter((s) => s.userId === userId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const bindings = Object.values(store.bindings)
    .filter((b) => b.userId === userId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return { sites, bindings };
}

export function resolvePublishedSiteBySlug(slug: string): PublishedSiteRecord | null {
  const store = ensureStore();
  const cleanSlug = String(slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;
  const site = Object.values(store.sites).find(
    (s) => s.subdomainSlug === cleanSlug && s.status === "published"
  );
  return site || null;
}

export function resolvePublishedSiteByHost(rawHost: string): {
  site: PublishedSiteRecord;
  binding: DomainBindingRecord;
} | null {
  const host = String(rawHost || "").split(":")[0].trim().toLowerCase().replace(/\.+$/, "");
  if (!host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".run.app")) {
    return null;
  }

  const store = ensureStore();
  const cfg = getDomainPlatformConfig();

  // 1. Check verified custom domain binding first
  const customBinding = Object.values(store.bindings).find(
    (b) =>
      b.type === "custom" &&
      b.hostname === host &&
      (b.routingVerified || b.status === "active" || b.status === "ssl_active" || b.status === "dns_verified")
  );
  if (customBinding && store.sites[customBinding.siteId]?.status === "published") {
    return { site: store.sites[customBinding.siteId], binding: customBinding };
  }

  // 2. Check wildcard platform subdomain (<slug>.<subdomainBaseDomain>)
  const suffix = `.${cfg.subdomainBaseDomain}`;
  if (host.endsWith(suffix) && host.length > suffix.length) {
    const slug = host.slice(0, host.length - suffix.length);
    if (!slug.includes(".") && !RESERVED_SUBDOMAINS.has(slug)) {
      const site = resolvePublishedSiteBySlug(slug);
      if (site) {
        const subBinding =
          Object.values(store.bindings).find((b) => b.siteId === site.id && b.type === "subdomain") ||
          ({
            id: `sub_${site.id}`,
            userId: site.userId,
            projectId: site.projectId,
            siteId: site.id,
            hostname: host,
            type: "subdomain",
            subdomainSlug: slug,
            targetType: site.targetType,
            verificationToken: "platform-managed",
            txtHost: host,
            cnameTarget: cfg.cnameTarget,
            aRecordIp: cfg.aRecordIp,
            txtVerified: true,
            routingVerified: true,
            sslStatus: "active",
            status: "active",
            createdAt: site.createdAt,
            updatedAt: site.updatedAt
          } satisfies DomainBindingRecord);
        return { site, binding: subBinding };
      }
    }
  }

  return null;
}

export function isDomainAllowedForTls(rawDomain: string): boolean {
  const host = String(rawDomain || "").split(":")[0].trim().toLowerCase().replace(/\.+$/, "");
  if (!host) return false;
  const resolved = resolvePublishedSiteByHost(host);
  if (resolved) return true;

  // Also allow Caddy TLS check for any registered custom domain whose TXT + routing are verified
  const store = ensureStore();
  return Object.values(store.bindings).some(
    (b) => b.hostname === host && b.txtVerified && b.routingVerified
  );
}

export function renderPublishedSitePageHtml(params: {
  site: PublishedSiteRecord;
  requestPath: string;
  basePathPrefix?: string;
}): string | null {
  const normPath = normalizePagePath(params.requestPath || "/");
  let page = params.site.pages.find((p) => normalizePagePath(p.path) === normPath);

  // Fallback by page id if requestPath was `/optin` and page id is `optin`
  if (!page && normPath !== "/") {
    const stripped = normPath.replace(/^\//, "");
    page = params.site.pages.find((p) => p.id.toLowerCase() === stripped);
  }
  if (!page && normPath === "/") {
    page = params.site.pages[0];
  }
  if (!page) return null;

  let html = page.html;

  // Rewrite relative `.html` navigation links so multi-page routing works smoothly both on `/site/:slug/...` and custom domains `/`
  const prefix = params.basePathPrefix ? params.basePathPrefix.replace(/\/+$/, "") : "";
  html = html.replace(/href="index\.html"/gi, `href="${prefix || "/"}"`);
  html = html.replace(/href="([a-zA-Z0-9_-]+)\.html"/gi, (_m, pageId) => {
    const lower = pageId.toLowerCase();
    return lower === "home" || lower === "index"
      ? `href="${prefix || "/"}"`
      : `href="${prefix}/${lower}"`;
  });

  // Hydrate live form site slug attribute for real backend lead capture
  html = html.replace(
    /data-nova-site-slug="[^"]*"/g,
    `data-nova-site-slug="${params.site.subdomainSlug.replace(/"/g, "")}"`
  );

  return html;
}

export async function recordPublishedSiteLead(params: {
  siteSlug: string;
  pagePath?: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  note?: string;
  sourceHost?: string;
  db?: FirebaseFirestore.Firestore;
}): Promise<{ lead: PublishedSiteLead; webhookForwarded: boolean }> {
  const site = resolvePublishedSiteBySlug(params.siteSlug);
  if (!site) {
    throw new Error("Published site not found.");
  }

  const store = ensureStore();
  const lead: PublishedSiteLead = {
    id: `lead_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
    siteId: site.id,
    subdomainSlug: site.subdomainSlug,
    userId: site.userId,
    projectId: site.projectId,
    pagePath: normalizePagePath(params.pagePath || "/"),
    name: String(params.name || "").trim().slice(0, 140),
    email: String(params.email || "").trim().toLowerCase().slice(0, 180),
    phone: params.phone ? String(params.phone).trim().slice(0, 48) : undefined,
    company: params.company ? String(params.company).trim().slice(0, 140) : undefined,
    note: params.note ? String(params.note).trim().slice(0, 500) : undefined,
    sourceHost: params.sourceHost ? String(params.sourceHost).trim().slice(0, 180) : undefined,
    createdAt: new Date().toISOString()
  };

  store.leads = [lead, ...(store.leads || [])].slice(0, 2000);
  persistStore();

  if (params.db) {
    try {
      await params.db
        .collection("users")
        .doc(site.userId)
        .collection("site_leads")
        .doc(lead.id)
        .set(lead, { merge: true });
    } catch {
      // Non-fatal local persistence already succeeded
    }
  }

  let webhookForwarded = false;
  if (site.webhookUrl) {
    const check = validatePublicHttpsWebhookUrl(site.webhookUrl);
    if (check.valid && check.url) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const resp = await fetch(check.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          redirect: "error",
          signal: controller.signal,
          body: JSON.stringify({
            event: "novacontent.lead_captured",
            siteId: site.id,
            subdomainSlug: site.subdomainSlug,
            businessName: site.businessName,
            lead
          })
        });
        webhookForwarded = resp.ok;
      } catch {
        webhookForwarded = false;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return { lead, webhookForwarded };
}

export function listUserSiteLeads(userId: string, projectId?: string): PublishedSiteLead[] {
  const store = ensureStore();
  return (store.leads || [])
    .filter((l) => l.userId === userId && (!projectId || l.projectId === projectId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function deleteUserSiteLead(userId: string, leadId: string): boolean {
  const store = ensureStore();
  const idx = (store.leads || []).findIndex((l) => l.id === leadId && l.userId === userId);
  if (idx < 0) return false;
  store.leads.splice(idx, 1);
  persistStore();
  return true;
}
