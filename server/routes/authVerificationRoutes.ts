import express, { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import admin from 'firebase-admin';
import { getEmailProviderStatus, sendFunnelEmail } from '../emailService';

export interface VerificationTokenRecord {
  email: string;
  uid?: string;
  name?: string;
  code: string;
  token: string;
  expiresAt: number;
  used: boolean;
  usedAt?: string;
  createdAt: string;
  verifyLink: string;
  deliveredVia: string[];
}

export interface UserVerificationRecord {
  email: string;
  uid?: string;
  emailVerified: boolean;
  verifiedAt?: string;
  lastSentAt?: string;
  deliveredVia?: string[];
}

interface CreateAuthVerificationRouterDeps {
  ensureFirebaseInit: () => Promise<void>;
  getDb: () => FirebaseFirestore.Firestore | undefined;
  getIsFirestoreAvailable: () => boolean;
  getIsServerAdminAuthAvailable: () => boolean;
  setServerAdminAuthAvailable: (available: boolean) => void;
  getEffectiveUserId: (req: express.Request) => string;
  dataDir: string;
  configPath: string;
}

function readFirebaseApiKey(configPath: string): string {
  try {
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return cfg.apiKey || '';
    }
  } catch {}
  return '';
}

function buildVerificationEmailHtml(params: {
  recipientName: string;
  email: string;
  code: string;
  verifyLink: string;
}): string {
  const safeName = (params.recipientName || 'there').replace(/[<>&"]/g, '');
  const safeEmail = params.email.replace(/[<>&"]/g, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your NovaContentAI email</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b1b22;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e8e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#5555E8,#7657E8);"></td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5555E8;margin-bottom:8px;">
                NovaContentAI Security
              </div>
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;color:#25253A;">
                Verify your email ownership
              </h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#4a4a68;">
                Hi ${safeName},<br /><br />
                Please verify ownership of <strong>${safeEmail}</strong> to activate full security and account recovery on your NovaContentAI workspace.
              </p>

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                <tr>
                  <td style="border-radius:12px;background-color:#5555E8;">
                    <a href="${params.verifyLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                      Verify Email Ownership
                    </a>
                  </td>
                </tr>
              </table>

              <div style="margin:24px 0;padding:16px;border-radius:12px;background-color:#f8f8fc;border:1px solid #e8e8f0;text-align:center;">
                <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#73738A;margin-bottom:6px;">
                  Or enter this 6-digit verification code
                </div>
                <div style="font-size:28px;font-weight:800;letter-spacing:0.25em;color:#25253A;font-family:'Courier New',monospace;">
                  ${params.code}
                </div>
                <div style="font-size:11px;color:#73738A;margin-top:6px;">
                  This code and link expire in 30 minutes.
                </div>
              </div>

              <p style="margin:0;font-size:12px;line-height:1.5;color:#73738A;">
                If the button above doesn't work, copy and paste this URL into your browser:<br />
                <a href="${params.verifyLink}" style="color:#5555E8;word-break:break-all;">${params.verifyLink}</a>
              </p>
              <hr style="border:none;border-top:1px solid #e8e8f0;margin:24px 0;" />
              <p style="margin:0;font-size:11px;color:#8c8ca1;">
                If you did not sign up or sign in to NovaContentAI with this email address, you can safely ignore this message.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function createAuthVerificationRouter(deps: CreateAuthVerificationRouterDeps): Router {
  const router = express.Router();

  const tokensFile = path.join(deps.dataDir, 'email_verification_tokens.json');
  const statusFile = path.join(deps.dataDir, 'user_verification.json');

  const tokensByEmail = new Map<string, VerificationTokenRecord>();
  const userVerificationByEmail = new Map<string, UserVerificationRecord>();

  // Load persisted verification tokens
  try {
    if (fs.existsSync(tokensFile)) {
      const parsed = JSON.parse(fs.readFileSync(tokensFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, v]) => {
          tokensByEmail.set(k.toLowerCase(), v as VerificationTokenRecord);
        });
      }
    }
  } catch {}

  // Load persisted user verification statuses
  try {
    if (fs.existsSync(statusFile)) {
      const parsed = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, v]) => {
          userVerificationByEmail.set(k.toLowerCase(), v as UserVerificationRecord);
        });
      }
    }
  } catch {}

  const persistTokens = () => {
    try {
      const obj: Record<string, VerificationTokenRecord> = {};
      tokensByEmail.forEach((val, key) => {
        obj[key] = val;
      });
      fs.writeFileSync(tokensFile, JSON.stringify(obj, null, 2), 'utf8');
    } catch {}
  };

  const persistStatuses = () => {
    try {
      const obj: Record<string, UserVerificationRecord> = {};
      userVerificationByEmail.forEach((val, key) => {
        obj[key] = val;
      });
      fs.writeFileSync(statusFile, JSON.stringify(obj, null, 2), 'utf8');
    } catch {}
  };

  const markUserVerified = async (params: {
    email?: string;
    uid?: string;
    deliveredVia?: string[];
  }) => {
    const cleanEmail = params.email ? params.email.trim().toLowerCase() : '';
    let resolvedUid = params.uid || '';
    const verifiedAt = new Date().toISOString();

    if (cleanEmail) {
      const existing = userVerificationByEmail.get(cleanEmail);
      userVerificationByEmail.set(cleanEmail, {
        email: cleanEmail,
        uid: resolvedUid || existing?.uid,
        emailVerified: true,
        verifiedAt,
        lastSentAt: existing?.lastSentAt,
        deliveredVia: params.deliveredVia || existing?.deliveredVia
      });
      persistStatuses();
    }

    if (deps.getIsServerAdminAuthAvailable() && admin.apps.length > 0) {
      try {
        let targetUid = resolvedUid;
        if (!targetUid && cleanEmail) {
          const uRec = await admin.auth().getUserByEmail(cleanEmail);
          targetUid = uRec.uid;
        }
        if (targetUid) {
          await admin.auth().updateUser(targetUid, { emailVerified: true });
          resolvedUid = targetUid;
        }
      } catch (err: any) {
        if (err?.code !== 'auth/user-not-found') {
          deps.setServerAdminAuthAvailable(false);
        }
      }
    }

    const db = deps.getDb();
    if (db && deps.getIsFirestoreAvailable() && resolvedUid) {
      try {
        await db.collection('users').doc(resolvedUid).set(
          {
            emailVerified: true,
            verificationStatus: 'verified',
            verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      } catch {}
    }

    return resolvedUid;
  };

  // POST /api/auth/send-verification-email
  router.post('/send-verification-email', async (req, res) => {
    await deps.ensureFirebaseInit();
    const {
      email,
      name,
      uid,
      origin: bodyOrigin,
      idToken,
      firebaseEmailSent: clientFirebaseSent
    } = req.body || {};

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const resolvedUid = (typeof uid === 'string' && uid.trim()) ? uid.trim() : deps.getEffectiveUserId(req);
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const origin = (typeof bodyOrigin === 'string' && bodyOrigin.startsWith('http'))
      ? bodyOrigin.replace(/\/+$/, '')
      : (originHeader.startsWith('http') ? originHeader.replace(/\/+$/, '') : 'https://novacontentai.app');

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + 30 * 60 * 1000;
    const verifyLink = `${origin}/verify-email?token=${token}&email=${encodeURIComponent(cleanEmail)}`;

    const deliveredVia: string[] = [];
    if (clientFirebaseSent === true) {
      deliveredVia.push('firebase_auth');
    }

    // Layer 1: Try Firebase Identity Toolkit accounts:sendOobCode if idToken provided and client didn't already dispatch
    const configApiKey = readFirebaseApiKey(deps.configPath);
    if (!clientFirebaseSent && idToken && typeof idToken === 'string' && configApiKey) {
      try {
        const idToolRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${configApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requestType: 'VERIFY_EMAIL',
              idToken,
              continueUrl: `${origin}/verify-email`,
              canHandleCodeInApp: false
            })
          }
        );
        if (idToolRes.ok) {
          deliveredVia.push('firebase_auth');
        } else {
          // Fallback without continueUrl in case custom origin is not yet in Firebase Authorized Domains
          const fallbackRes = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${configApiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                requestType: 'VERIFY_EMAIL',
                idToken
              })
            }
          );
          if (fallbackRes.ok) {
            deliveredVia.push('firebase_auth');
          }
        }
      } catch {}
    }

    // Layer 2: Try configured transactional mailer (Resend or SMTP via emailService)
    const recipientName = (typeof name === 'string' && name.trim()) ? name.trim() : cleanEmail.split('@')[0];
    const providerStatus = getEmailProviderStatus(resolvedUid || cleanEmail);
    let customMailError: string | undefined;

    if (providerStatus.configured) {
      const mailResult = await sendFunnelEmail({
        userId: resolvedUid || cleanEmail,
        to: cleanEmail,
        subject: 'Verify your NovaContentAI account ownership',
        htmlContent: buildVerificationEmailHtml({
          recipientName,
          email: cleanEmail,
          code,
          verifyLink
        }),
        textContent: `Hi ${recipientName},\n\nPlease verify ownership of ${cleanEmail} for your NovaContentAI account.\n\nVerification Link: ${verifyLink}\n6-Digit Code: ${code}\n\nThis code and link expire in 30 minutes.`,
        fromName: 'NovaContentAI Security'
      });

      if (mailResult.success) {
        deliveredVia.push(mailResult.provider);
      } else if (mailResult.error) {
        customMailError = mailResult.error;
      }
    }

    const record: VerificationTokenRecord = {
      email: cleanEmail,
      uid: resolvedUid,
      name: recipientName,
      code,
      token,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString(),
      verifyLink,
      deliveredVia
    };

    tokensByEmail.set(cleanEmail, record);
    persistTokens();

    const prevStatus = userVerificationByEmail.get(cleanEmail);
    userVerificationByEmail.set(cleanEmail, {
      email: cleanEmail,
      uid: resolvedUid || prevStatus?.uid,
      emailVerified: prevStatus?.emailVerified ?? false,
      verifiedAt: prevStatus?.verifiedAt,
      lastSentAt: new Date().toISOString(),
      deliveredVia
    });
    persistStatuses();

    const db = deps.getDb();
    if (db && deps.getIsFirestoreAvailable()) {
      try {
        await db.collection('emailVerifications').doc(cleanEmail).set(
          {
            ...record,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      } catch {}
    }

    const emailSent = deliveredVia.length > 0;
    const message = emailSent
      ? `Verification email sent to ${cleanEmail}. Please check your inbox—and also check your Spam or Junk folder—to verify your account.`
      : `Verification code generated for ${cleanEmail}, but no email sender is active yet (enable Email/Password in Firebase Auth or set RESEND_API_KEY / SMTP_* on the server).`;

    return res.json({
      success: true,
      email: cleanEmail,
      emailSent,
      deliveredVia,
      providerConfigured: emailSent,
      missingRequirements: emailSent ? [] : providerStatus.missingRequirements,
      error: !emailSent ? customMailError : undefined,
      message,
      expiresInMinutes: 30
    });
  });

  // POST /api/auth/verify-email
  router.post('/verify-email', async (req, res) => {
    await deps.ensureFirebaseInit();
    const { oobCode, code, token, email, uid, idToken } = req.body || {};

    const cleanEmail = typeof email === 'string' && email.includes('@')
      ? email.trim().toLowerCase()
      : '';

    const configApiKey = readFirebaseApiKey(deps.configPath);
    let verified = false;
    let verifiedEmail = cleanEmail;
    let userUid = typeof uid === 'string' ? uid.trim() : '';

    // Path 1: Firebase Identity Toolkit OOB code verification
    if (!verified && typeof oobCode === 'string' && oobCode.trim()) {
      if (configApiKey) {
        try {
          const idToolRes = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${configApiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ oobCode: oobCode.trim() })
            }
          );
          const idToolData = await idToolRes.json().catch(() => ({}));
          if (idToolRes.ok && idToolData.localId) {
            verified = true;
            userUid = idToolData.localId;
            verifiedEmail = (idToolData.email || verifiedEmail || '').toLowerCase();
          }
        } catch {}
      }
    }

    // Path 2: Firebase idToken lookup (when client SDK already called applyActionCode(auth, oobCode))
    if (!verified && typeof idToken === 'string' && idToken.trim() && configApiKey) {
      try {
        const lookupRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${configApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: idToken.trim() })
          }
        );
        const lookupData = await lookupRes.json().catch(() => ({}));
        const matchedUser = Array.isArray(lookupData?.users) ? lookupData.users[0] : null;
        if (lookupRes.ok && matchedUser?.emailVerified === true) {
          verified = true;
          userUid = matchedUser.localId || userUid;
          verifiedEmail = (matchedUser.email || verifiedEmail || '').toLowerCase();
        }
      } catch {}
    }

    // Path 3: Server-issued 6-digit OTP or verification link token
    if (!verified && ((typeof code === 'string' && code.trim()) || (typeof token === 'string' && token.trim()))) {
      const targetCode = typeof code === 'string' ? code.trim() : '';
      const targetToken = typeof token === 'string' ? token.trim() : '';

      let record: VerificationTokenRecord | undefined = cleanEmail
        ? tokensByEmail.get(cleanEmail)
        : undefined;

      if (!record && targetToken) {
        for (const r of tokensByEmail.values()) {
          if (r.token === targetToken) {
            record = r;
            break;
          }
        }
      }

      if (!record && cleanEmail) {
        const db = deps.getDb();
        if (db && deps.getIsFirestoreAvailable()) {
          try {
            const snap = await db.collection('emailVerifications').doc(cleanEmail).get();
            if (snap.exists) {
              record = snap.data() as VerificationTokenRecord;
            }
          } catch {}
        }
      }

      if (!record) {
        return res.status(400).json({ error: 'No active verification request found for this email. Please request a new verification email.' });
      }
      if (record.used) {
        return res.status(400).json({ error: 'This verification code has already been used. Please request a new one if needed.' });
      }
      if (Date.now() > record.expiresAt) {
        return res.status(400).json({ error: 'This verification link or code has expired. Please request a new verification email.' });
      }

      const codeMatches = Boolean(targetCode && record.code === targetCode);
      const tokenMatches = Boolean(targetToken && record.token === targetToken);

      if (!codeMatches && !tokenMatches) {
        return res.status(400).json({ error: 'Invalid verification code. Please check your inbox and try again.' });
      }

      record.used = true;
      record.usedAt = new Date().toISOString();
      tokensByEmail.set(record.email, record);
      persistTokens();

      const db = deps.getDb();
      if (db && deps.getIsFirestoreAvailable()) {
        try {
          await db.collection('emailVerifications').doc(record.email).set(
            {
              used: true,
              usedAt: record.usedAt,
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            },
            { merge: true }
          );
        } catch {}
      }

      verified = true;
      verifiedEmail = record.email;
      userUid = userUid || record.uid || '';
    }

    if (!verified) {
      return res.status(400).json({
        error: 'Invalid or expired email verification link or code. Please request a fresh verification email.'
      });
    }

    const finalUid = await markUserVerified({ email: verifiedEmail, uid: userUid });

    return res.json({
      success: true,
      emailVerified: true,
      email: verifiedEmail,
      uid: finalUid || userUid || undefined,
      message: 'Email ownership verified successfully!'
    });
  });

  // GET /api/auth/verification-status
  router.get('/verification-status', async (req, res) => {
    await deps.ensureFirebaseInit();
    const rawEmail = typeof req.query.email === 'string' ? req.query.email : '';
    const rawUid = typeof req.query.uid === 'string' ? req.query.uid : '';
    const cleanEmail = rawEmail.trim().toLowerCase();
    const cleanUid = rawUid.trim();

    if (!cleanEmail && !cleanUid) {
      return res.status(400).json({ error: 'Email or uid is required.' });
    }

    let emailVerified = false;
    let verifiedAt: string | undefined;
    let lastSentAt: string | undefined;

    if (cleanEmail && userVerificationByEmail.has(cleanEmail)) {
      const rec = userVerificationByEmail.get(cleanEmail)!;
      emailVerified = Boolean(rec.emailVerified);
      verifiedAt = rec.verifiedAt;
      lastSentAt = rec.lastSentAt;
    }

    if (!emailVerified && deps.getIsServerAdminAuthAvailable() && admin.apps.length > 0) {
      try {
        const fbUser = cleanUid
          ? await admin.auth().getUser(cleanUid)
          : await admin.auth().getUserByEmail(cleanEmail);
        if (fbUser.emailVerified) {
          emailVerified = true;
          await markUserVerified({ email: fbUser.email || cleanEmail, uid: fbUser.uid });
        }
      } catch {}
    }

    const db = deps.getDb();
    if (!emailVerified && db && deps.getIsFirestoreAvailable() && cleanUid) {
      try {
        const snap = await db.collection('users').doc(cleanUid).get();
        if (snap.exists && snap.data()?.emailVerified === true) {
          emailVerified = true;
        }
      } catch {}
    }

    return res.json({
      email: cleanEmail || undefined,
      uid: cleanUid || undefined,
      emailVerified,
      verifiedAt,
      lastSentAt
    });
  });

  return router;
}
