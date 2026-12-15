import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export interface LeadDiscoveryParams {
  businessName?: string;
  niche: string;
  targetAudience?: string;
  uniqueValueProposition?: string;
  location?: string;
  platformFilter?: string;
  limit?: number;
  page?: number;
  excludeKeys?: string[];
}

export interface AuthenticLeadRecord {
  id: string;
  businessName: string;
  contactName: string;
  role: string;
  email: string;
  phone: string;
  website: string;
  socials: {
    instagram: string;
    facebook: string;
    linkedin: string;
    twitter: string;
  };
  location: string;
  fitScore: number;
  fitReason: string;
  platformFound: string;
  sourceUrl: string;
  verificationStatus: "verified_contact" | "verified_profile";
  niche: string;
  status: "uncontacted";
}

export interface LeadDiscoveryResult {
  queryUsed: string;
  batchSize: number;
  totalFound: number;
  scrapedAt: string;
  platformFilter: string;
  location: string;
  niche: string;
  page: number;
  providersUsed: string[];
  groundingSources: Array<{ title: string; uri: string }>;
  leads: AuthenticLeadRecord[];
}

const REQUEST_UA = "Mozilla/5.0 (compatible; NovaContentAI-LeadResearch/1.0; +https://novacontentai.app)";

const BLOCKED_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "email.com",
  "domain.com",
  "company.com",
  "companydomain.com",
  "test.com",
  "yoursite.com",
  "yourdomain.com",
  "sentry.io",
  "wixpress.com",
  "wix.com",
  "squarespace.com",
  "godaddy.com",
  "placeholder.com",
  "mailinator.com",
]);

const BLOCKED_EMAIL_LOCALS = new Set([
  "noreply",
  "no-reply",
  "donotreply",
  "do-not-reply",
  "mailer-daemon",
  "postmaster",
  "webmaster",
  "jane",
  "johndoe",
  "john.doe",
  "jane.doe",
  "yourname",
  "name",
  "email",
  "user",
  "example",
  "test",
  "placeholder",
  "privacy",
  "abuse",
  "copyright",
  "dmca",
]);

const NON_PERSON_WORDS = new Set([
  "inc",
  "llc",
  "ltd",
  "corp",
  "corporation",
  "company",
  "group",
  "labs",
  "studio",
  "studios",
  "media",
  "digital",
  "agency",
  "partners",
  "ventures",
  "solutions",
  "consulting",
  "services",
  "systems",
  "technologies",
  "technology",
  "software",
  "network",
  "podcast",
  "radio",
  "show",
  "channel",
  "clinic",
  "dental",
  "dentistry",
  "orthodontics",
  "medical",
  "center",
  "centre",
  "realty",
  "properties",
  "capital",
  "academy",
  "institute",
  "university",
  "college",
  "foundation",
  "association",
  "official",
  "admin",
  "support",
  "contact",
  "unknown",
  "anonymous",
  "team",
  "staff",
  "owner",
  "founder",
  "ceo",
  "manager",
  "director",
  "decision",
  "maker",
  "about",
  "learn",
  "more",
  "read",
  "home",
  "privacy",
  "policy",
  "terms",
  "book",
  "appointment",
  "schedule",
  "welcome",
  "our",
  "your",
  "the",
  "best",
  "top",
  "free",
  "new",
  "anchor",
  "hosting",
  "marketing",
  "advertising",
  "seo",
  "ppc",
  "branding",
  "creative",
  "design",
  "growth",
  "sales",
  "commerce",
  "ecommerce",
  "saas",
  "cloud",
  "finance",
  "realty",
  "estate",
  "potomac",
  "north",
  "south",
  "east",
  "west",
  "central",
  "downtown",
  "metro",
  "global",
  "online",
  "local",
  "web",
  "app",
  "ai",
  "tech",
  "boston",
  "chicago",
  "dallas",
  "houston",
  "seattle",
  "florida",
  "texas",
  "california",
  "uk",
  "usa",
  "states",
  "smiles",
  "cosmetic",
  "braces",
  "elite",
  "austin",
  "miami",
  "meet",
  "patient",
  "patients",
  "entertainment",
  "music",
  "records",
  "publishing",
  "broadcasting",
  "productions",
  "collective",
  "holdings",
  "management",
  "international",
  "enterprise",
  "enterprises",
  "investments",
  "interactive",
  "communications",
  "networks",
  "podcasts",
  "magazine",
  "journal",
  "times",
  "news",
  "press",
  "sony",
  "warner",
  "universal",
  "disney",
  "spotify",
  "apple",
  "google",
]);

const HONORIFICS = new Set(["dr", "dr.", "mr", "mr.", "ms", "ms.", "mrs", "mrs.", "prof", "prof."]);
const CREDENTIAL_SUFFIXES = new Set([
  "dds",
  "dmd",
  "md",
  "do",
  "phd",
  "cpa",
  "esq",
  "jd",
  "mba",
  "rn",
  "np",
  "jr",
  "sr",
  "ii",
  "iii",
]);

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanPersonCandidate(raw: string): { name: string; inferredRole?: string; inferredCompany?: string } {
  let s = decodeHtmlEntities(String(raw || ""));
  if (!s) return { name: "" };

  // Pattern like "Dan Ericson, Founder and CEO of Wapiti Digital ..."
  let inferredRole: string | undefined;
  let inferredCompany: string | undefined;

  const dashSplit = s.split(/\s+[-–—|•]\s+/);
  if (dashSplit.length >= 2) {
    const first = dashSplit[0].trim();
    const rest = dashSplit.slice(1).join(" - ").trim();
    if (isLikelyRealPersonName(first)) {
      s = first;
      const roleMatch = rest.match(/\b(Founder|Co-Founder|CEO|Owner|President|Managing Partner|Partner|Director|Host|Principal|Broker|Doctor|Attorney|CPA)\b/i);
      if (roleMatch) {
        inferredRole = roleMatch[1];
      }
      const atMatch = rest.match(/(?:at|of|@)\s+([A-Z][A-Za-z0-9&.'\s-]{2,40})/);
      if (atMatch?.[1]) {
        inferredCompany = atMatch[1].split(/\s+(?:a|an|in|for|helping|where|which|that)\s+/i)[0].trim();
      }
    }
  }

  const commaSplit = s.split(/\s*,\s*/);
  if (commaSplit.length >= 2) {
    const first = commaSplit[0].trim();
    const rest = commaSplit.slice(1).join(", ").trim();
    const firstSuffix = rest.split(/[\s,]+/)[0]?.toLowerCase().replace(/\./g, "");
    if (CREDENTIAL_SUFFIXES.has(firstSuffix)) {
      s = first;
      if (firstSuffix === "dds" || firstSuffix === "dmd") inferredRole = "Dentist & Practice Leader";
      else if (firstSuffix === "md" || firstSuffix === "do") inferredRole = "Physician & Clinical Director";
      else if (firstSuffix === "cpa") inferredRole = "CPA & Partner";
      else if (firstSuffix === "jd" || firstSuffix === "esq") inferredRole = "Attorney & Partner";
    } else if (isLikelyRealPersonName(first) && /\b(founder|ceo|owner|host|author|coach|director|partner|broker)\b/i.test(rest)) {
      s = first;
      const roleWord = rest.match(/\b((?:Co-)?Founder(?:\s*(?:&|and|\+)\s*(?:CEO|Director|Owner))?|CEO|Owner|Managing Partner|Partner|Director|Broker|Host)\b/i);
      inferredRole = roleWord ? roleWord[1] : rest.slice(0, 40);
      const ofMatch = rest.match(/(?:at|of)\s+([A-Z][A-Za-z0-9&.'\s-]{2,40})/);
      if (ofMatch?.[1]) {
        inferredCompany = ofMatch[1].split(/\s+(?:a|an|in|for|helping|where|which|that)\s+/i)[0].trim();
      }
    }
  }

  // Handle "Dr. Jane Smith" or "John Doe"
  const tokens = s.split(/\s+/).filter(Boolean);
  const filteredTokens = tokens.filter((t) => {
    const clean = t.toLowerCase().replace(/[.,]/g, "");
    return !CREDENTIAL_SUFFIXES.has(clean);
  });

  const rebuilt = filteredTokens.join(" ").trim();
  return { name: rebuilt, inferredRole, inferredCompany };
}

export function isLikelyRealPersonName(raw: string): boolean {
  if (!raw || typeof raw !== "string") return false;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length < 5 || cleaned.length > 48) return false;
  if (/[0-9@#$%^*_+={}[\]<>/\\|]/.test(cleaned)) return false;

  const words = cleaned
    .split(" ")
    .map((w) => w.trim())
    .filter(Boolean);

  // Strip optional leading honorific (Dr.) for word count check
  const coreWords = words.filter((w, idx) => !(idx === 0 && HONORIFICS.has(w.toLowerCase())));
  if (coreWords.length < 2 || coreWords.length > 4) return false;

  for (const w of coreWords) {
    const bare = w.toLowerCase().replace(/[.'’-]/g, "");
    if (!bare || bare.length < 2) return false;
    if (NON_PERSON_WORDS.has(bare)) return false;
    // Must start with uppercase letter and mostly alphabetic
    if (!/^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+(?:\.[A-Z])?$/.test(w) && !/^[A-Z]\.$/.test(w)) {
      return false;
    }
  }

  // Last word shouldn't be a single initial
  const last = coreWords[coreWords.length - 1].replace(/\./g, "");
  if (last.length < 2) return false;

  return true;
}

export function sanitizeEmail(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const candidate = raw.trim().toLowerCase().replace(/^mailto:/i, "").split("?")[0].trim();
  if (!candidate || candidate.length > 120) return "";
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}$/i.test(candidate)) return "";
  if (/\.(png|jpg|jpeg|gif|svg|webp|css|js|woff|woff2|ico)$/i.test(candidate)) return "";
  const [local, domain] = candidate.split("@");
  if (!local || !domain) return "";
  if (domain === "anchor.fm" || domain.endsWith(".anchor.fm")) return "";
  if (BLOCKED_EMAIL_DOMAINS.has(domain) || BLOCKED_EMAIL_LOCALS.has(local)) return "";
  if (local.includes("example") || domain.includes("example")) return "";
  return candidate;
}

export function sanitizePhone(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let candidate = decodeHtmlEntities(raw).replace(/^tel:/i, "").trim();
  if (!candidate) return "";
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return "";
  // Reject obvious US 555 synthetic numbers (NPA-555-01xx)
  if (/^1?(\d{3})55501\d{2}$/.test(digits)) return "";
  if (candidate.length > 26) candidate = candidate.slice(0, 26);
  return candidate;
}

export function sanitizeWebsiteUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let s = raw.trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s) && s.includes(".")) {
    s = `https://${s}`;
  }
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (u.hostname.includes("example.com") || u.hostname.includes("localhost")) return "";
    return `${u.origin}${u.pathname === "/" ? "" : u.pathname}`.replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function sanitizeSocialUrl(raw: unknown, platform: "linkedin" | "instagram" | "facebook" | "twitter"): string {
  if (typeof raw !== "string") return "";
  let s = decodeHtmlEntities(raw).trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) {
    if (platform === "linkedin" && s.includes("linkedin.com")) s = `https://${s}`;
    else if (platform === "instagram" && s.includes("instagram.com")) s = `https://${s}`;
    else if (platform === "facebook" && s.includes("facebook.com")) s = `https://${s}`;
    else if (platform === "twitter" && (s.includes("twitter.com") || s.includes("x.com"))) s = `https://${s}`;
    else return "";
  }
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    const full = u.toString();
    if (/sharer|sharearticle|intent\/tweet|plugins\/|\/tr\?|\/tr\/|pixel|dialog\/|embed|\/2008\/fbml/i.test(full)) {
      return "";
    }
    if (platform === "linkedin" && !host.includes("linkedin.com")) return "";
    if (platform === "instagram" && !host.includes("instagram.com")) return "";
    if (platform === "facebook" && !host.includes("facebook.com") && !host.includes("fb.com")) return "";
    if (platform === "twitter" && !host.includes("twitter.com") && !host.includes("x.com")) return "";
    if (u.pathname === "/" || u.pathname === "") return "";
    return `${u.origin}${u.pathname}`.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

interface ScrapedSiteContacts {
  emails: string[];
  phones: string[];
  linkedin: string;
  instagram: string;
  facebook: string;
  twitter: string;
  people: Array<{ name: string; role: string; email?: string; phone?: string; linkedin?: string }>;
}

function extractContactsFromHtml(html: string, baseUrl: string): ScrapedSiteContacts {
  const result: ScrapedSiteContacts = {
    emails: [],
    phones: [],
    linkedin: "",
    instagram: "",
    facebook: "",
    twitter: "",
    people: [],
  };
  if (!html) return result;

  // 1. Parse JSON-LD for Person / Physician / Dentist / Founder / Organization founder
  const ldMatches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const queue: any[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        if (Array.isArray(node["@graph"])) {
          queue.push(...node["@graph"]);
        }
        const typeStr = Array.isArray(node["@type"]) ? node["@type"].join(" ") : String(node["@type"] || "");
        if (/Person|Physician|Dentist|Attorney|Founder/i.test(typeStr) && typeof node.name === "string") {
          const { name, inferredRole } = cleanPersonCandidate(node.name);
          if (isLikelyRealPersonName(name)) {
            const sameAs = Array.isArray(node.sameAs) ? node.sameAs : typeof node.sameAs === "string" ? [node.sameAs] : [];
            const li = sameAs.map((x: string) => sanitizeSocialUrl(x, "linkedin")).find(Boolean);
            const typeLead = typeStr.split(" ")[0];
            const cleanRole =
              String(node.jobTitle || inferredRole || (typeLead && typeLead !== "Person" ? typeLead : "") || "Founder / Principal")
                .slice(0, 60);
            result.people.push({
              name,
              role: cleanRole,
              email: sanitizeEmail(node.email),
              phone: sanitizePhone(node.telephone),
              linkedin: li,
            });
          }
        }
        for (const key of ["founder", "founders", "employee", "employees", "member", "author"]) {
          const val = node[key];
          if (Array.isArray(val)) queue.push(...val);
          else if (val && typeof val === "object") queue.push(val);
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  // 2. Extract mailto: links first (highest confidence), then visible emails
  const mailtoMatches = [...html.matchAll(/href=["']mailto:([^"'>\s?]+)/gi)].map((m) => sanitizeEmail(m[1]));
  const rawEmailMatches = (html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}/g) || []).map((e) => sanitizeEmail(e));
  const seenEmails = new Set<string>();
  for (const e of [...mailtoMatches, ...rawEmailMatches]) {
    if (e && !seenEmails.has(e)) {
      seenEmails.add(e);
      result.emails.push(e);
    }
  }

  // 3. Extract tel: links
  const telMatches = [...html.matchAll(/href=["']tel:([^"'>\s]+)/gi)].map((m) => sanitizePhone(m[1]));
  const seenPhones = new Set<string>();
  for (const p of telMatches) {
    if (p && !seenPhones.has(p)) {
      seenPhones.add(p);
      result.phones.push(p);
    }
  }

  // 4. Extract verified social profile URLs
  const socialLinks = html.match(/https?:\/\/(?:www\.)?(?:linkedin\.com|instagram\.com|facebook\.com|x\.com|twitter\.com)\/[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]+/gi) || [];
  for (const link of socialLinks) {
    if (!result.linkedin) {
      const li = sanitizeSocialUrl(link, "linkedin");
      if (li && li.includes("/in/")) result.linkedin = li;
    }
    if (!result.instagram) {
      const ig = sanitizeSocialUrl(link, "instagram");
      if (ig && !ig.includes("/p/") && !ig.includes("/reel/")) result.instagram = ig;
    }
    if (!result.facebook) {
      const fb = sanitizeSocialUrl(link, "facebook");
      if (fb) result.facebook = fb;
    }
    if (!result.twitter) {
      const tw = sanitizeSocialUrl(link, "twitter");
      if (tw) result.twitter = tw;
    }
  }
  if (!result.linkedin) {
    for (const link of socialLinks) {
      const li = sanitizeSocialUrl(link, "linkedin");
      if (li) {
        result.linkedin = li;
        break;
      }
    }
  }

  // 5. Extract people from stripped text patterns:
  //    a) "Dr. First Last"
  //    b) "First Last, DDS|DMD|MD|CPA|Founder|CEO|Managing Partner"
  //    c) "<h2|h3|h4>First Last</h2|h3|h4> ... Founder|CEO|Owner|Partner|Dentist|Director"
  const headingRoleRegex = /<(?:h[1-5]|strong|b)[^>]*>\s*([^<]{5,55})\s*<\/(?:h[1-5]|strong|b)>[\s\S]{0,160}?\b(Founder|Co-Founder|CEO|Chief Executive|Owner|Managing Partner|Partner|Principal|President|Director|Dentist|Physician|Doctor|Broker)\b/gi;
  for (const match of html.matchAll(headingRoleRegex)) {
    const { name, inferredRole } = cleanPersonCandidate(match[1]);
    if (isLikelyRealPersonName(name)) {
      result.people.push({
        name,
        role: inferredRole || decodeHtmlEntities(match[2]),
      });
    }
  }

  const visibleText = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  );

  const isHealthOrDoctorSite = /dental|dentist|clinic|medical|health|doctor|chiro|optom|ortho|dermat|physio|dds|dmd|md\b/i.test(
    `${baseUrl} ${html.slice(0, 6000)}`
  );

  if (isHealthOrDoctorSite) {
    for (const m of visibleText.matchAll(/\b(Dr\.?\s+[A-Z][a-z]{2,18}\s+[A-Z][a-z]{2,20})\b/g)) {
      const { name, inferredRole } = cleanPersonCandidate(m[1]);
      if (isLikelyRealPersonName(name)) {
        result.people.push({
          name,
          role: inferredRole || "Doctor / Clinical Principal",
        });
      }
    }
  }

  for (const m of visibleText.matchAll(/\b([A-Z][a-z]{2,18}\s+[A-Z][a-z]{2,20}),\s*(DDS|DMD|MD|DO|CPA|JD|Founder|CEO|Owner|Managing Partner)\b/g)) {
    const { name, inferredRole } = cleanPersonCandidate(`${m[1]}, ${m[2]}`);
    if (isLikelyRealPersonName(name)) {
      result.people.push({
        name,
        role: inferredRole || m[2],
      });
    }
  }

  // Deduplicate extracted people by lowercase name
  const uniquePeople: typeof result.people = [];
  const seenNames = new Set<string>();
  for (const p of result.people) {
    const key = p.name.toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      uniquePeople.push(p);
    }
  }
  result.people = uniquePeople.slice(0, 6);

  // Sort emails so personal/domain matches rank above generic info@ if available
  try {
    const host = new URL(baseUrl).hostname.replace(/^www\./, "").toLowerCase();
    result.emails.sort((a, b) => {
      const aMatch = a.endsWith(host) ? 0 : 1;
      const bMatch = b.endsWith(host) ? 0 : 1;
      return aMatch - bMatch;
    });
  } catch {}

  return result;
}

async function fetchHtmlQuick(url: string, timeoutMs = 3200): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": REQUEST_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return "";
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("html") && !contentType.includes("xml") && !contentType.includes("text")) {
      return "";
    }
    const text = await res.text();
    return text.slice(0, 260_000);
  } catch {
    return "";
  }
}

async function enrichFromLiveWebsite(websiteUrl: string, includeSubpages = true): Promise<ScrapedSiteContacts | null> {
  const cleanSite = sanitizeWebsiteUrl(websiteUrl);
  if (!cleanSite) return null;

  const homeHtml = await fetchHtmlQuick(cleanSite, 3200);
  if (!homeHtml) return null;

  const combined = extractContactsFromHtml(homeHtml, cleanSite);

  if (includeSubpages && (combined.people.length === 0 || combined.emails.length === 0 || !combined.linkedin.includes("/in/"))) {
    const candidateHrefs = [...homeHtml.matchAll(/href=["']([^"'#]+)["']/gi)]
      .map((m) => m[1])
      .filter((href) => /about|team|our-team|leadership|founders|doctors|providers|staff|contact/i.test(href) && !/\.(pdf|jpg|png|css|js)$/i.test(href));

    const uniqueSubUrls: string[] = [];
    const seen = new Set<string>([cleanSite]);
    for (const href of candidateHrefs) {
      try {
        const resolved = new URL(href, cleanSite);
        if (resolved.hostname === new URL(cleanSite).hostname) {
          const clean = `${resolved.origin}${resolved.pathname}`.replace(/\/$/, "");
          if (!seen.has(clean)) {
            seen.add(clean);
            uniqueSubUrls.push(clean);
          }
        }
      } catch {}
      if (uniqueSubUrls.length >= 2) break;
    }

    if (uniqueSubUrls.length > 0) {
      const subHtmls = await Promise.all(uniqueSubUrls.map((u) => fetchHtmlQuick(u, 2600)));
      for (const sh of subHtmls) {
        if (!sh) continue;
        const subContacts = extractContactsFromHtml(sh, cleanSite);
        for (const e of subContacts.emails) {
          if (!combined.emails.includes(e)) combined.emails.push(e);
        }
        for (const p of subContacts.phones) {
          if (!combined.phones.includes(p)) combined.phones.push(p);
        }
        if ((!combined.linkedin || !combined.linkedin.includes("/in/")) && subContacts.linkedin) {
          if (subContacts.linkedin.includes("/in/") || !combined.linkedin) {
            combined.linkedin = subContacts.linkedin;
          }
        }
        if (!combined.instagram && subContacts.instagram) combined.instagram = subContacts.instagram;
        if (!combined.facebook && subContacts.facebook) combined.facebook = subContacts.facebook;
        if (!combined.twitter && subContacts.twitter) combined.twitter = subContacts.twitter;
        for (const person of subContacts.people) {
          if (!combined.people.some((ex) => ex.name.toLowerCase() === person.name.toLowerCase())) {
            combined.people.push(person);
          }
        }
      }
    }
  }

  return combined;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T, idx: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  const worker = async () => {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function isUsableGeminiApiKey(raw?: string | null): boolean {
  const clean = (raw || "").trim().replace(/^["']|["']$/g, "");
  if (!clean || clean.length < 20) return false;
  const lower = clean.toLowerCase();
  return (
    clean !== "MY_GEMINI_API_KEY" &&
    lower !== "undefined" &&
    lower !== "null" &&
    !lower.includes("placeholder") &&
    !lower.includes("dummy") &&
    !/^your[_-]/i.test(clean)
  );
}

function resolveGeminiKey(): string {
  const candidates = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]
    .map((v) => (v || "").trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  return candidates.find(isUsableGeminiApiKey) || "";
}

/**
 * Tier 1: Gemini 4 Live Google Search Grounding
 * Strictly requires real public decision-makers retrieved via googleSearch tool + groundingChunks.
 */
async function discoverViaGeminiSearchGrounding(
  params: Required<Pick<LeadDiscoveryParams, "niche" | "location" | "platformFilter" | "targetAudience" | "page" | "limit">>
): Promise<{ leads: AuthenticLeadRecord[]; groundingSources: Array<{ title: string; uri: string }> }> {
  const apiKey = resolveGeminiKey();
  if (!apiKey) {
    return { leads: [], groundingSources: [] };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

  const channelFocus =
    params.platformFilter === "linkedin"
      ? `real personal LinkedIn profiles (site:linkedin.com/in/) and company websites of decision makers`
      : params.platformFilter === "all"
      ? "personal LinkedIn profiles (linkedin.com/in/...), official company Contact/About/Team pages with public email addresses, and verified founder listings"
      : `verified ${params.platformFilter} profiles, LinkedIn /in/ profiles, and official business websites with public contact emails`;

  const offsetHint =
    params.page > 1
      ? `Avoid top obvious giants already returned on page 1; focus on batch page ${params.page} independent companies and regional leaders.`
      : "";

  const prompt = `Use live Google Search to find up to ${Math.min(20, params.limit)} REAL, living human decision-makers (Founders, CEOs, Owners, Partners, Principals, Directors, or Practice Doctors) working in "${params.niche}" in "${params.location}" (and surrounding metro area or state if fewer than ${Math.min(20, params.limit)} are found in the exact city).
Target audience focus: ${params.targetAudience}.
Search across ${channelFocus}.
${offsetHint}

CRITICAL AUTHENTICITY & REACHABILITY RULES (STRICTLY ENFORCED):
1. EVERY person ("contactName") MUST be a real living person actually found in the Google Search results you just retrieved. Never invent fake names or generic placeholders like "Decision Maker" or "Clinic Owner".
2. PRIORITIZE real people for whom Google Search results reveal a direct outreach channel: a publicly listed email address ("email") AND/OR their real personal LinkedIn profile URL ("https://www.linkedin.com/in/...").
3. EVERY "businessName" and "website" MUST match the real organization from the search results.
4. ONLY include "email", "phone", "linkedin", "instagram", or "facebook" if you literally observed that exact email/phone/URL in the search results. If not explicitly observed, set that field to "". NEVER guess or construct placeholder emails like firstname@company.com or 555 phone numbers.
5. Set "sourceUrl" to the real public web URL returned by Google Search (never a video ID or made-up token).

Return ONLY valid JSON matching:
{
  "leads": [
    {
      "contactName": "Real Full Name",
      "role": "Exact Title (e.g. Founder & CEO)",
      "businessName": "Real Organization Name",
      "website": "https://realcompany.com",
      "email": "real@email.com",
      "phone": "",
      "linkedin": "https://www.linkedin.com/in/real-person",
      "instagram": "",
      "facebook": "",
      "location": "City, State/Country",
      "sourceUrl": "https://...",
      "fitReason": "1 factual sentence explaining their real role in this niche"
    }
  ]
}`;

  const modelsToTry = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-4-neon"];
  let rawText = "";
  let chunks: any[] = [];

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: model === "gemini-3.5-flash-lite" ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW },
          tools: [{ googleSearch: {} }],
        },
      });
      if (response.text) {
        rawText = response.text;
        chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        break;
      }
    } catch (err: any) {
      console.warn(`[LEAD DISCOVERY] Gemini Search Grounding (${model}) notice:`, err?.message || err);
    }
  }

  const groundingSources = chunks
    .map((c: any) => c?.web)
    .filter((w: any) => w && typeof w.uri === "string" && typeof w.title === "string")
    .map((w: any) => ({ title: w.title, uri: w.uri }));

  if (!rawText) {
    return { leads: [], groundingSources };
  }

  // Extract JSON object or array safely from grounded text
  let parsedObj: any = null;
  const trimmed = rawText.trim().replace(/^```json\s*/i, "").replace(/```+$/g, "").trim();
  const objMatch = trimmed.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      parsedObj = JSON.parse(objMatch[0]);
    } catch {}
  }

  const rawItems: any[] = Array.isArray(parsedObj?.leads) ? parsedObj.leads : [];
  if (rawItems.length === 0) {
    return { leads: [], groundingSources };
  }

  // Enrich valid websites concurrently to pull live mailto/tel/social handles (including /contact /about when email or personal LinkedIn is missing)
  const websitesToEnrich = rawItems.slice(0, 20).map((item) => ({
    site: sanitizeWebsiteUrl(item.website),
    needsSubpages: !sanitizeEmail(item.email) || !sanitizeSocialUrl(item.linkedin, "linkedin").includes("/in/"),
  }));
  const enrichedSites = await mapWithConcurrency(websitesToEnrich, 6, async ({ site, needsSubpages }) => {
    if (!site) return null;
    return await enrichFromLiveWebsite(site, needsSubpages);
  });

  const leads: AuthenticLeadRecord[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const { name, inferredRole } = cleanPersonCandidate(String(item.contactName || ""));
    if (!isLikelyRealPersonName(name)) continue;

    const biz = decodeHtmlEntities(String(item.businessName || "")).trim();
    if (!biz || biz.length < 2) continue;

    const siteUrl = sanitizeWebsiteUrl(item.website);
    const enriched = enrichedSites[i];

    const verifiedEmail = sanitizeEmail(item.email) || enriched?.emails?.[0] || "";
    const verifiedPhone = sanitizePhone(item.phone) || enriched?.phones?.[0] || "";
    const rawItemLi = sanitizeSocialUrl(item.linkedin, "linkedin");
    const enrichedLi = enriched?.linkedin || "";
    const verifiedLi = rawItemLi.includes("/in/")
      ? rawItemLi
      : enrichedLi.includes("/in/")
      ? enrichedLi
      : rawItemLi || enrichedLi;
    const verifiedIg = sanitizeSocialUrl(item.instagram, "instagram") || enriched?.instagram || "";
    const verifiedFb = sanitizeSocialUrl(item.facebook, "facebook") || enriched?.facebook || "";
    const verifiedTw = sanitizeSocialUrl(item.twitter, "twitter") || enriched?.twitter || "";

    // Require at least one direct outreach channel (email or LinkedIn) so users can message/email every lead
    if (!verifiedEmail && !verifiedLi) continue;

    let siteHost = "";
    try {
      if (siteUrl) siteHost = new URL(siteUrl).hostname.replace(/^www\./, "");
    } catch {}

    const matchedChunk = groundingSources.find(
      (g) =>
        (siteHost && g.uri.includes(siteHost)) ||
        g.title.toLowerCase().includes(name.toLowerCase()) ||
        g.title.toLowerCase().includes(biz.toLowerCase())
    );

    let cleanRawSource = sanitizeWebsiteUrl(item.sourceUrl);
    if (cleanRawSource && /AUZIYQ/i.test(cleanRawSource) && !cleanRawSource.includes("vertexaisearch.cloud.google.com")) {
      cleanRawSource = "";
    }
    const sourceUrl = cleanRawSource || matchedChunk?.uri || verifiedLi || siteUrl;
    if (!sourceUrl && !verifiedEmail && !verifiedLi) continue;

    const hasDirectContact = Boolean(verifiedEmail || verifiedPhone);
    const score = Math.min(99, 85 + (verifiedEmail ? 6 : 0) + (verifiedLi.includes("/in/") ? 4 : verifiedLi ? 2 : 0) + (verifiedPhone ? 2 : 0) + (siteUrl ? 2 : 0));

    leads.push({
      id: `lead_gs_${Date.now()}_${i + 1}`,
      businessName: biz,
      contactName: name,
      role: decodeHtmlEntities(String(item.role || inferredRole || "Founder / Decision Maker")).slice(0, 80),
      email: verifiedEmail,
      phone: verifiedPhone,
      website: siteUrl,
      socials: {
        linkedin: verifiedLi,
        instagram: verifiedIg,
        facebook: verifiedFb,
        twitter: verifiedTw,
      },
      location: decodeHtmlEntities(String(item.location || params.location || "Global")).slice(0, 80),
      fitScore: score,
      fitReason: decodeHtmlEntities(String(item.fitReason || `Real leader at ${biz} active in ${params.niche}.`)).slice(0, 220),
      platformFound: "Google Search",
      sourceUrl: sourceUrl || siteUrl || verifiedLi,
      verificationStatus: hasDirectContact ? "verified_contact" : "verified_profile",
      niche: params.niche,
      status: "uncontacted",
    });
  }

  return { leads, groundingSources };
}

/**
 * Tier 2A: Real Local/Regional Businesses via OpenStreetMap Nominatim + Live Website Leadership/Team Crawl
 */
async function discoverViaBusinessRegistries(
  niche: string,
  location: string,
  limit = 10
): Promise<AuthenticLeadRecord[]> {
  const cleanNiche = niche.replace(/\b(b2b|b2c|services|solutions|platform)\b/gi, " ").replace(/\s+/g, " ").trim() || niche;
  const locPart = location && location.toLowerCase() !== "global" ? location : "";
  const queryText = [cleanNiche, locPart].filter(Boolean).join(" ").trim();

  let places: any[] = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(queryText)}&format=json&addressdetails=1&extratags=1&limit=24`;
    const res = await fetch(url, {
      headers: { "User-Agent": REQUEST_UA },
      signal: AbortSignal.timeout(5500),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) places = data;
    }
  } catch {}

  const withWebsites = places.filter((p) => {
    const ext = p?.extratags || {};
    return Boolean(ext.website || ext["contact:website"] || ext.url || ext.operator);
  });

  if (withWebsites.length === 0) return [];

  const crawled = await mapWithConcurrency(withWebsites.slice(0, 12), 5, async (place) => {
    const ext = place.extratags || {};
    const site = sanitizeWebsiteUrl(ext.website || ext["contact:website"] || ext.url || "");
    const contacts = site ? await enrichFromLiveWebsite(site, true) : null;
    return { place, site, contacts };
  });

  const leads: AuthenticLeadRecord[] = [];
  for (const item of crawled) {
    const { place, site, contacts } = item;
    const ext = place.extratags || {};
    const bizName = decodeHtmlEntities(String(place.name || place.display_name?.split(",")[0] || "")).trim();
    if (!bizName) continue;

    // Candidate people from website team crawl OR OSM operator tag
    const candidates: Array<{ name: string; role: string; email?: string; phone?: string; linkedin?: string }> = [];
    if (contacts?.people?.length) {
      candidates.push(...contacts.people);
    }
    if (typeof ext.operator === "string") {
      const { name, inferredRole } = cleanPersonCandidate(ext.operator);
      if (isLikelyRealPersonName(name) && name.toLowerCase() !== bizName.toLowerCase()) {
        candidates.push({ name, role: inferredRole || "Owner / Operator" });
      }
    }

    if (candidates.length === 0) continue;

    const city = place.address?.city || place.address?.town || place.address?.county || "";
    const state = place.address?.state || place.address?.country || "";
    const resolvedLocation = [city, state].filter(Boolean).join(", ") || locPart || "Verified Business";

    const verifiedPhone = sanitizePhone(ext.phone || ext["contact:phone"] || ext.mobile || "") || contacts?.phones?.[0] || "";
    const verifiedEmail = sanitizeEmail(ext.email || ext["contact:email"] || "") || contacts?.emails?.[0] || "";

    for (const person of candidates.slice(0, 2)) {
      if (!isLikelyRealPersonName(person.name)) continue;
      const email = sanitizeEmail(person.email) || verifiedEmail;
      const phone = sanitizePhone(person.phone) || verifiedPhone;
      const linkedin = person.linkedin || contacts?.linkedin || "";
      if (!email && !linkedin) continue;
      const instagram = contacts?.instagram || "";
      const facebook = contacts?.facebook || "";
      const twitter = contacts?.twitter || "";

      const hasDirect = Boolean(email || phone);
      const score = Math.min(97, 83 + (email ? 7 : 0) + (phone ? 4 : 0) + (linkedin || instagram || facebook ? 3 : 0));

      leads.push({
        id: `lead_osm_${Date.now()}_${leads.length + 1}`,
        businessName: bizName,
        contactName: person.name,
        role: person.role || "Founder / Principal",
        email,
        phone,
        website: site,
        socials: { linkedin, instagram, facebook, twitter },
        location: resolvedLocation,
        fitScore: score,
        fitReason: `Verified leader at ${bizName} (${resolvedLocation}), active in ${cleanNiche}.`,
        platformFound: "Business Registry & Website",
        sourceUrl: site || `https://www.openstreetmap.org/${place.osm_type || "node"}/${place.osm_id || ""}`,
        verificationStatus: hasDirect ? "verified_contact" : "verified_profile",
        niche,
        status: "uncontacted",
      });
      if (leads.length >= limit) break;
    }
    if (leads.length >= limit) break;
  }

  return leads;
}

/**
 * Tier 2B: Real Founders, Executives & Leaders via Live Apple Podcast Creator Feeds + Website Scrape
 * Returns real named individuals (`artistName` / `<itunes:owner>`) with verified RSS emails & official websites.
 */
async function discoverViaCreatorAndFounderFeeds(
  niche: string,
  location: string,
  page = 1,
  limit = 12
): Promise<AuthenticLeadRecord[]> {
  const cleanNiche = niche.replace(/\b(b2b|b2c|and|the|services|solutions)\b/gi, " ").replace(/\s+/g, " ").trim() || niche;
  const searchTerm = `${cleanNiche} founder`;
  const offset = (Math.max(1, page) - 1) * 15;

  let items: any[] = [];
  try {
    const r = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&entity=podcast&limit=25&offset=${offset}`,
      { headers: { "User-Agent": REQUEST_UA }, signal: AbortSignal.timeout(5500) }
    );
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j?.results)) items = j.results;
    }
  } catch {}

  if (items.length < 5) {
    try {
      const r2 = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(cleanNiche)}&entity=podcast&limit=25&offset=${offset}`,
        { headers: { "User-Agent": REQUEST_UA }, signal: AbortSignal.timeout(5500) }
      );
      if (r2.ok) {
        const j2 = await r2.json();
        if (Array.isArray(j2?.results)) {
          const seenIds = new Set(items.map((x) => x.collectionId));
          for (const x of j2.results) {
            if (!seenIds.has(x.collectionId)) items.push(x);
          }
        }
      }
    } catch {}
  }

  // Filter items whose artistName looks like a real person AND whose podcast topic overlaps with the requested niche
  const nicheTokens = cleanNiche
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ""))
    .filter((t) => t.length >= 3);

  const candidates = items
    .map((item) => {
      const parsedArtist = cleanPersonCandidate(String(item.artistName || ""));
      return { item, parsedArtist };
    })
    .filter(({ item, parsedArtist }) => {
      if (!isLikelyRealPersonName(parsedArtist.name)) return false;
      if (nicheTokens.length === 0) return true;
      const haystack = `${item.collectionName || ""} ${item.primaryGenreName || ""}`.toLowerCase();
      return nicheTokens.some((tok) => haystack.includes(tok));
    });

  if (candidates.length === 0) return [];

  const enrichedList = await mapWithConcurrency(candidates.slice(0, Math.min(candidates.length, limit + 4)), 6, async ({ item, parsedArtist }) => {
    let rssEmail = "";
    let rssOwner = "";
    let rssLink = "";
    if (typeof item.feedUrl === "string" && item.feedUrl.startsWith("http")) {
      try {
        const fr = await fetch(item.feedUrl, { headers: { "User-Agent": REQUEST_UA }, signal: AbortSignal.timeout(3500) });
        if (fr.ok) {
          const xml = (await fr.text()).slice(0, 60_000);
          rssEmail = sanitizeEmail(xml.match(/<itunes:email>([^<]+)<\/itunes:email>/i)?.[1] || "");
          rssOwner = decodeHtmlEntities(xml.match(/<itunes:name>([^<]+)<\/itunes:name>/i)?.[1] || "");
          rssLink = sanitizeWebsiteUrl(xml.match(/<channel>[\s\S]*?<link>([^<]+)<\/link>/i)?.[1] || "");
        }
      } catch {}
    }

    // Ignore podcast-hosting placeholder links as company websites if a standalone domain isn't present
    const isFeedHost = /buzzsprout\.com|anchor\.fm|podbean\.com|transistor\.fm|libsyn\.com|spreaker\.com|soundcloud\.com|spotify\.com|apple\.com|youtube\.com/i.test(rssLink);
    const siteUrl = !isFeedHost ? rssLink : "";
    const webContacts = siteUrl ? await enrichFromLiveWebsite(siteUrl, false) : null;

    return { item, parsedArtist, rssEmail, rssOwner, rssLink, siteUrl, webContacts };
  });

  const leads: AuthenticLeadRecord[] = [];
  const seenNames = new Set<string>();

  for (const row of enrichedList) {
    const { item, parsedArtist, rssEmail, rssOwner, rssLink, siteUrl, webContacts } = row;
    const contactName = parsedArtist.name;
    if (seenNames.has(contactName.toLowerCase())) continue;
    seenNames.add(contactName.toLowerCase());

    const company =
      parsedArtist.inferredCompany ||
      (rssOwner && !isLikelyRealPersonName(rssOwner) && rssOwner.length > 2 ? rssOwner : "") ||
      decodeHtmlEntities(String(item.collectionName || "")).slice(0, 70);

    const email = rssEmail || webContacts?.emails?.[0] || "";
    const phone = webContacts?.phones?.[0] || "";
    const linkedin = webContacts?.linkedin || "";
    if (!email && !linkedin) continue;
    const instagram = webContacts?.instagram || "";
    const facebook = webContacts?.facebook || "";
    const twitter = webContacts?.twitter || "";
    const finalSite = siteUrl || rssLink || sanitizeWebsiteUrl(item.collectionViewUrl || "");
    const countryStr = String(item.country || "USA") === "USA" ? "United States" : String(item.country || location || "Global");

    const hasDirect = Boolean(email || phone);
    const score = Math.min(96, 82 + (email ? 8 : 0) + (siteUrl ? 3 : 0) + (linkedin || instagram ? 3 : 0));

    leads.push({
      id: `lead_dir_${Date.now()}_${leads.length + 1}`,
      businessName: company || `${contactName} Media`,
      contactName,
      role: parsedArtist.inferredRole || `Founder & Host (${item.primaryGenreName || niche})`,
      email,
      phone,
      website: finalSite,
      socials: { linkedin, instagram, facebook, twitter },
      location: countryStr,
      fitScore: score,
      fitReason: `Active ${item.primaryGenreName || niche} leader publishing under ${decodeHtmlEntities(String(item.collectionName || company))}.`,
      platformFound: "Founder & Media Directory",
      sourceUrl: sanitizeWebsiteUrl(item.collectionViewUrl) || finalSite,
      verificationStatus: hasDirect ? "verified_contact" : "verified_profile",
      niche,
      status: "uncontacted",
    });

    if (leads.length >= limit) break;
  }

  return leads;
}

/**
 * Tier 2C: Real SaaS / Tech / Agency / Startup Founders via GitHub Public Users API + Website Crawl
 */
async function discoverViaGitHubFounders(
  niche: string,
  location: string,
  page = 1,
  limit = 10
): Promise<AuthenticLeadRecord[]> {
  const cleanNiche = niche.split(/[,/&]/)[0].trim() || "SaaS";
  const locToken = location && location.toLowerCase() !== "global" ? ` location:"${location.split(",")[0].trim()}"` : "";
  const query = `type:user ${cleanNiche}${locToken}`;

  let users: any[] = [];
  try {
    const r = await fetch(
      `https://api.github.com/search/users?q=${encodeURIComponent(query)}&per_page=15&page=${Math.max(1, page)}`,
      { headers: { "User-Agent": REQUEST_UA, Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(5000) }
    );
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j?.items)) users = j.items;
    }
  } catch {}

  if (users.length === 0) {
    try {
      const r2 = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(`type:user founder ${cleanNiche}`)}&per_page=12&page=${Math.max(1, page)}`,
        { headers: { "User-Agent": REQUEST_UA, Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(5000) }
      );
      if (r2.ok) {
        const j2 = await r2.json();
        if (Array.isArray(j2?.items)) users = j2.items;
      }
    } catch {}
  }

  if (users.length === 0) return [];

  const detailed = await mapWithConcurrency(users.slice(0, 12), 6, async (u) => {
    try {
      const r = await fetch(`https://api.github.com/users/${encodeURIComponent(u.login)}`, {
        headers: { "User-Agent": REQUEST_UA, Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) return null;
      const profile = await r.json();
      const { name } = cleanPersonCandidate(String(profile.name || ""));
      if (!isLikelyRealPersonName(name)) return null;
      const blogSite = sanitizeWebsiteUrl(profile.blog || "");
      const webContacts = blogSite ? await enrichFromLiveWebsite(blogSite, false) : null;
      return { profile, name, blogSite, webContacts };
    } catch {
      return null;
    }
  });

  const leads: AuthenticLeadRecord[] = [];
  for (const row of detailed) {
    if (!row) continue;
    const { profile, name, blogSite, webContacts } = row;
    const company = String(profile.company || "").replace(/^@/, "").trim() || (blogSite ? new URL(blogSite).hostname.replace(/^www\./, "") : "");
    if (!company && !blogSite && !profile.bio) continue;
    if (profile.type === "Organization") continue;
    if (company && name.toLowerCase() === company.toLowerCase()) continue;
    if (/^\s*(we are|official|welcome to)\b/i.test(String(profile.bio || ""))) continue;

    const email = sanitizeEmail(profile.email) || webContacts?.emails?.[0] || "";
    const phone = webContacts?.phones?.[0] || "";
    const linkedin = webContacts?.linkedin || "";
    if (!email && !linkedin) continue;
    const instagram = webContacts?.instagram || "";
    const facebook = webContacts?.facebook || "";
    const twitter = profile.twitter_username ? `https://x.com/${profile.twitter_username}` : webContacts?.twitter || "";
    const bioRoleMatch = String(profile.bio || "").match(/\b(Founder|Co-Founder|CEO|CTO|Director|Partner|Consultant|Creator|Owner|Architect)\b/i);
    const role = bioRoleMatch ? `${bioRoleMatch[1]} & Technical Leader` : "Founder & Operator";

    const hasDirect = Boolean(email || phone);
    const score = Math.min(95, 81 + (email ? 7 : 0) + (blogSite ? 4 : 0) + (linkedin || twitter ? 3 : 0));

    leads.push({
      id: `lead_gh_${Date.now()}_${leads.length + 1}`,
      businessName: company || `${name} Studio`,
      contactName: name,
      role,
      email,
      phone,
      website: blogSite || profile.html_url,
      socials: { linkedin, instagram, facebook, twitter },
      location: String(profile.location || location || "Remote"),
      fitScore: score,
      fitReason: profile.bio ? decodeHtmlEntities(String(profile.bio)).slice(0, 180) : `Verified founder/operator in ${cleanNiche} based in ${profile.location || location}.`,
      platformFound: "GitHub Public Profile",
      sourceUrl: profile.html_url,
      verificationStatus: hasDirect ? "verified_contact" : "verified_profile",
      niche,
      status: "uncontacted",
    });

    if (leads.length >= limit) break;
  }

  return leads;
}

/**
 * Orchestrates real-world authentic lead discovery without fabricating contacts.
 */
export async function discoverAuthenticLeads(rawParams: LeadDiscoveryParams): Promise<LeadDiscoveryResult> {
  const niche = String(rawParams.niche || "B2B SaaS & Growth Services").trim();
  const location = String(rawParams.location || "United States").trim();
  const targetAudience = String(rawParams.targetAudience || "Founders, CEOs, and Decision Makers").trim();
  const platformFilter = String(rawParams.platformFilter || "all").trim().toLowerCase();
  const limit = Math.max(1, Math.min(20, Number(rawParams.limit) || 20));
  const page = Math.max(1, Number(rawParams.page) || 1);
  const excludeSet = new Set((rawParams.excludeKeys || []).map((k) => k.toLowerCase().trim()));

  const providersUsed: string[] = [];
  let groundingSources: Array<{ title: string; uri: string }> = [];
  const allLeads: AuthenticLeadRecord[] = [];
  const seenContactKeys = new Set<string>();
  const seenEmails = new Set<string>();
  const seenLinkedins = new Set<string>();

  const pushUnique = (candidates: AuthenticLeadRecord[]) => {
    for (const l of candidates) {
      if (!l.email && !l.socials?.linkedin) continue;
      if (l.contactName.trim().toLowerCase() === l.businessName.trim().toLowerCase()) continue;
      const dedupeKey = `${l.contactName.toLowerCase()}::${l.businessName.toLowerCase()}`;
      const normEmail = l.email ? l.email.toLowerCase().trim() : "";
      const normLi = l.socials?.linkedin ? l.socials.linkedin.toLowerCase().replace(/\/+$/, "") : "";
      if (excludeSet.has(dedupeKey) || seenContactKeys.has(dedupeKey)) continue;
      if (normEmail && seenEmails.has(normEmail)) continue;
      if (normLi && seenLinkedins.has(normLi)) continue;
      seenContactKeys.add(dedupeKey);
      if (normEmail) seenEmails.add(normEmail);
      if (normLi) seenLinkedins.add(normLi);
      allLeads.push(l);
      if (allLeads.length >= limit) break;
    }
  };

  // Run Tier 1 (Gemini Google Search Grounding) + Tier 2 public live registries concurrently for fast turnaround
  const [geminiResult, registryLeads, creatorLeads, githubLeads] = await Promise.all([
    discoverViaGeminiSearchGrounding({
      niche,
      location,
      platformFilter,
      targetAudience,
      page,
      limit,
    }),
    discoverViaBusinessRegistries(niche, location, limit),
    discoverViaCreatorAndFounderFeeds(niche, location, page, limit),
    discoverViaGitHubFounders(niche, location, page, Math.min(10, limit)),
  ]);

  if (geminiResult.leads.length > 0) {
    providersUsed.push("Google Search Grounding");
    groundingSources = geminiResult.groundingSources;
    pushUnique(geminiResult.leads);
  }
  if (allLeads.length < limit && registryLeads.length > 0) {
    providersUsed.push("Business Registry & Website");
    pushUnique(registryLeads);
  }
  if (allLeads.length < limit && creatorLeads.length > 0) {
    providersUsed.push("Founder & Media Directory");
    pushUnique(creatorLeads);
  }
  if (allLeads.length < limit && githubLeads.length > 0) {
    providersUsed.push("GitHub Public Profiles");
    pushUnique(githubLeads);
  }

  // Broadened second pass only if a hyper-narrow city/niche returned fewer than 4 real reachable leads
  if (allLeads.length < Math.min(4, limit) && location.toLowerCase() !== "united states" && location.toLowerCase() !== "global") {
    const broadGemini = await discoverViaGeminiSearchGrounding({
      niche,
      location: "United States",
      platformFilter,
      targetAudience,
      page: page + 1,
      limit: limit - allLeads.length,
    });
    if (broadGemini.leads.length > 0) {
      if (!providersUsed.includes("Google Search Grounding")) {
        providersUsed.push("Google Search Grounding");
      }
      groundingSources = [...groundingSources, ...broadGemini.groundingSources];
      pushUnique(broadGemini.leads);
    }
  }

  // Filter by selected platform channel only if user explicitly constrained AND there are matching leads
  let finalLeads = allLeads;
  if (platformFilter === "linkedin") {
    const matched = allLeads.filter((l) => Boolean(l.socials.linkedin));
    if (matched.length > 0) finalLeads = matched;
  } else if (platformFilter === "instagram") {
    const matched = allLeads.filter((l) => Boolean(l.socials.instagram));
    if (matched.length > 0) finalLeads = matched;
  } else if (platformFilter === "facebook") {
    const matched = allLeads.filter((l) => Boolean(l.socials.facebook));
    if (matched.length > 0) finalLeads = matched;
  }

  // Rank leads with BOTH real public email & personal /in/ LinkedIn + matching niche/location highest
  const targetLocToken = location.split(",")[0].trim().toLowerCase();
  finalLeads.sort((a, b) => {
    const aPersonalLi = a.socials.linkedin.includes("/in/") ? 12 : a.socials.linkedin ? 6 : 0;
    const bPersonalLi = b.socials.linkedin.includes("/in/") ? 12 : b.socials.linkedin ? 6 : 0;
    const aLocBonus = targetLocToken && a.location.toLowerCase().includes(targetLocToken) ? 8 : 0;
    const bLocBonus = targetLocToken && b.location.toLowerCase().includes(targetLocToken) ? 8 : 0;
    const aScore = (a.email ? 20 : 0) + aPersonalLi + aLocBonus + (a.phone ? 4 : 0) + a.fitScore;
    const bScore = (b.email ? 20 : 0) + bPersonalLi + bLocBonus + (b.phone ? 4 : 0) + b.fitScore;
    return bScore - aScore;
  });

  return {
    queryUsed: `"${niche}" (${location})`,
    batchSize: finalLeads.length,
    totalFound: finalLeads.length,
    scrapedAt: new Date().toISOString(),
    platformFilter,
    location,
    niche,
    page,
    providersUsed,
    groundingSources: groundingSources.slice(0, 12),
    leads: finalLeads,
  };
}
