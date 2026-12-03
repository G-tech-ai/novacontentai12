const emailConfigsMemory = new Map<string, any>();
const emailDispatchLogsMemory = new Map<string, any[]>();

export interface EmailProviderStatusResult {
  configured: boolean;
  provider: 'resend' | 'smtp_env' | 'smtp_user' | 'gmail_oauth' | 'unconfigured';
  fromEmail: string;
  fromName: string;
  missingRequirements: string[];
  smtpHost?: string;
  smtpPort?: number;
}

function getEmailConfig(userId: string) {
  if (!emailConfigsMemory.has(userId)) {
    emailConfigsMemory.set(userId, {
      userId,
      provider: "smtp",
      isEnabled: false,
      smtpConfig: {
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === "true",
        user: process.env.SMTP_USER || "",
        pass: process.env.SMTP_PASS || "",
        fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || "",
        fromName: process.env.SMTP_FROM_NAME || "NovaContentAI Growth"
      },
      resendApiKey: "",
      settings: {
        dailyLimit: 250,
        delayBetweenEmailsSec: 2,
        trackOpens: true,
        trackClicks: true
      }
    });
  }
  return emailConfigsMemory.get(userId);
}

function saveEmailConfig(userId: string, config: any) {
  const current = getEmailConfig(userId);
  const nextSmtp = config?.smtpConfig
    ? { ...current.smtpConfig, ...config.smtpConfig }
    : current.smtpConfig;
  const updated = {
    ...current,
    ...config,
    smtpConfig: nextSmtp,
    userId,
    updatedAt: new Date().toISOString()
  };
  emailConfigsMemory.set(userId, updated);
  return updated;
}

function logEmailDispatch(userId: string, log: any) {
  const fullLog = {
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    dispatchedAt: new Date().toISOString(),
    ...log
  };
  const list = emailDispatchLogsMemory.get(userId) || [];
  list.unshift(fullLog);
  if (list.length > 200) list.pop();
  emailDispatchLogsMemory.set(userId, list);
  return fullLog;
}

function getEmailDispatchLogs(userId: string) {
  return emailDispatchLogsMemory.get(userId) || [];
}

function getEmailProviderStatus(userId: string = "default"): EmailProviderStatusResult {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const envSmtpHost = process.env.SMTP_HOST?.trim();
  const envSmtpUser = process.env.SMTP_USER?.trim();
  const envSmtpPass = process.env.SMTP_PASS?.trim();
  const userCfg = getEmailConfig(userId);
  const userSmtp = userCfg?.smtpConfig;

  if (resendKey) {
    return {
      configured: true,
      provider: 'resend',
      fromEmail: process.env.SMTP_FROM_EMAIL || userSmtp?.fromEmail || 'onboarding@resend.dev',
      fromName: process.env.SMTP_FROM_NAME || userSmtp?.fromName || 'NovaContentAI Growth',
      missingRequirements: []
    };
  }

  if (envSmtpHost && envSmtpUser && envSmtpPass) {
    return {
      configured: true,
      provider: 'smtp_env',
      fromEmail: process.env.SMTP_FROM_EMAIL || envSmtpUser,
      fromName: process.env.SMTP_FROM_NAME || 'NovaContentAI Growth',
      smtpHost: envSmtpHost,
      smtpPort: Number(process.env.SMTP_PORT) || 587,
      missingRequirements: []
    };
  }

  if (userSmtp?.host && userSmtp?.user && userSmtp?.pass) {
    return {
      configured: true,
      provider: 'smtp_user',
      fromEmail: userSmtp.fromEmail || userSmtp.user,
      fromName: userSmtp.fromName || 'NovaContentAI Growth',
      smtpHost: userSmtp.host,
      smtpPort: Number(userSmtp.port) || 587,
      missingRequirements: []
    };
  }

  return {
    configured: false,
    provider: 'unconfigured',
    fromEmail: '',
    fromName: userSmtp?.fromName || 'NovaContentAI Growth',
    missingRequirements: [
      'Configure SMTP credentials (Host, Port, Username, App Password) in the Funnel Email Settings panel OR set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY in server environment variables.'
    ]
  };
}

function createGmailRawMessage(to: string, from: string, subject: string, htmlContent: string, textContent?: string) {
  const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  const utf8Subject = `=?utf-8?B?${Buffer.from(subject).toString("base64")}?=`;
  const messageParts = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${utf8Subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    textContent || htmlContent.replace(/<[^>]+>/g, " "),
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    htmlContent,
    "",
    `--${boundary}--`
  ];
  const rawMessage = messageParts.join("\r\n");
  return Buffer.from(rawMessage).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sendWithGmailApi(accessToken: string, fromEmail: string, payload: { to: string; subject: string; htmlContent: string; textContent?: string }) {
  try {
    const raw = createGmailRawMessage(payload.to, fromEmail, payload.subject, payload.htmlContent, payload.textContent);
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ raw })
    });
    if (!response.ok) {
      const errText = await response.text();
      let parsedMessage = errText;
      try {
        const json = JSON.parse(errText);
        parsedMessage = json?.error?.message || errText;
      } catch {}
      throw new Error(`Gmail API error (${response.status}): ${parsedMessage}`);
    }
    const data = await response.json();
    return { success: true, messageId: data.id || `gmail_${Date.now()}` };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to dispatch via Gmail API" };
  }
}

async function sendWithResend(apiKey: string, fromAddress: string, payload: { to: string; subject: string; htmlContent: string; textContent?: string; replyTo?: string }) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.to],
        subject: payload.subject,
        html: payload.htmlContent,
        text: payload.textContent || payload.htmlContent.replace(/<[^>]+>/g, " "),
        reply_to: payload.replyTo
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        error: data?.message || data?.error?.message || `Resend API error (${response.status})`
      };
    }
    return { success: true, messageId: data?.id || `resend_${Date.now()}` };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to dispatch via Resend API" };
  }
}

async function sendWithSmtp(smtpConfig: any, payload: any) {
  try {
    if (!smtpConfig?.host || !smtpConfig?.user || !smtpConfig?.pass) {
      return {
        success: false,
        error: "Incomplete SMTP credentials. Host, username, and password/app-key are required."
      };
    }
    const nodemailerMod = await import("nodemailer");
    const nodemailer = nodemailerMod.default || nodemailerMod;
    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: Number(smtpConfig.port) || 587,
      secure: smtpConfig.secure ?? Number(smtpConfig.port) === 465,
      auth: { user: smtpConfig.user, pass: smtpConfig.pass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 10000
    });
    const fromAddress = smtpConfig.fromName
      ? `"${smtpConfig.fromName}" <${smtpConfig.fromEmail || smtpConfig.user}>`
      : smtpConfig.fromEmail || smtpConfig.user;
    const info = await transporter.sendMail({
      from: fromAddress,
      to: payload.to,
      replyTo: payload.replyTo || fromAddress,
      subject: payload.subject,
      text: payload.textContent || payload.htmlContent.replace(/<[^>]+>/g, " "),
      html: payload.htmlContent
    });
    return { success: true, messageId: info.messageId || `smtp_${Date.now()}` };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to dispatch via SMTP transporter" };
  }
}

async function testSmtpConnection(smtpConfig: any) {
  try {
    if (!smtpConfig?.host || !smtpConfig?.user || !smtpConfig?.pass) {
      return { success: false, message: "Host, username, and password are required to verify SMTP connection." };
    }
    const nodemailerMod = await import("nodemailer");
    const nodemailer = nodemailerMod.default || nodemailerMod;
    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: Number(smtpConfig.port) || 587,
      secure: smtpConfig.secure ?? Number(smtpConfig.port) === 465,
      auth: { user: smtpConfig.user, pass: smtpConfig.pass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 10000
    });
    await transporter.verify();
    return { success: true, message: `Successfully authenticated and connected to ${smtpConfig.host}:${smtpConfig.port}` };
  } catch (err: any) {
    return { success: false, message: err?.message || "SMTP handshake failed" };
  }
}

/**
 * Dispatches a real email for lead magnet delivery / nurturing sequences.
 * NEVER fakes a "sent" result when no real email provider is configured.
 */
async function sendFunnelEmail(params: {
  userId: string;
  funnelId?: string;
  leadId?: string;
  to: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  fromName?: string;
  replyTo?: string;
  gmailAccessToken?: string;
}): Promise<{
  success: boolean;
  status: 'sent' | 'failed' | 'unconfigured';
  provider: string;
  messageId?: string;
  error?: string;
  missingRequirements?: string[];
}> {
  const statusInfo = getEmailProviderStatus(params.userId);
  const userCfg = getEmailConfig(params.userId);

  if (params.gmailAccessToken && userCfg?.smtpConfig?.fromEmail) {
    const res = await sendWithGmailApi(params.gmailAccessToken, userCfg.smtpConfig.fromEmail, {
      to: params.to,
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent
    });
    const status = res.success ? 'sent' : 'failed';
    logEmailDispatch(params.userId, {
      funnelId: params.funnelId,
      leadId: params.leadId,
      to: params.to,
      subject: params.subject,
      provider: 'gmail_oauth',
      status,
      messageId: res.messageId,
      error: res.error
    });
    return { success: res.success, status, provider: 'gmail_oauth', messageId: res.messageId, error: res.error };
  }

  if (statusInfo.provider === 'resend' && process.env.RESEND_API_KEY) {
    const senderName = params.fromName || statusInfo.fromName || 'NovaContentAI Growth';
    const fromAddr = `${senderName} <${statusInfo.fromEmail}>`;
    const res = await sendWithResend(process.env.RESEND_API_KEY.trim(), fromAddr, {
      to: params.to,
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent,
      replyTo: params.replyTo
    });
    const status = res.success ? 'sent' : 'failed';
    logEmailDispatch(params.userId, {
      funnelId: params.funnelId,
      leadId: params.leadId,
      to: params.to,
      subject: params.subject,
      provider: 'resend',
      status,
      messageId: res.messageId,
      error: res.error
    });
    return { success: res.success, status, provider: 'resend', messageId: res.messageId, error: res.error };
  }

  if (statusInfo.provider === 'smtp_env') {
    const smtpCfg = {
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER,
      fromName: params.fromName || process.env.SMTP_FROM_NAME || 'NovaContentAI Growth'
    };
    const res = await sendWithSmtp(smtpCfg, {
      to: params.to,
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent,
      replyTo: params.replyTo
    });
    const status = res.success ? 'sent' : 'failed';
    logEmailDispatch(params.userId, {
      funnelId: params.funnelId,
      leadId: params.leadId,
      to: params.to,
      subject: params.subject,
      provider: 'smtp_env',
      status,
      messageId: res.messageId,
      error: res.error
    });
    return { success: res.success, status, provider: 'smtp_env', messageId: res.messageId, error: res.error };
  }

  if (statusInfo.provider === 'smtp_user') {
    const smtpCfg = {
      ...userCfg.smtpConfig,
      fromName: params.fromName || userCfg.smtpConfig.fromName || 'NovaContentAI Growth'
    };
    const res = await sendWithSmtp(smtpCfg, {
      to: params.to,
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent,
      replyTo: params.replyTo
    });
    const status = res.success ? 'sent' : 'failed';
    logEmailDispatch(params.userId, {
      funnelId: params.funnelId,
      leadId: params.leadId,
      to: params.to,
      subject: params.subject,
      provider: 'smtp_user',
      status,
      messageId: res.messageId,
      error: res.error
    });
    return { success: res.success, status, provider: 'smtp_user', messageId: res.messageId, error: res.error };
  }

  // Honest unconfigured report — never fake delivery
  const unconfiguredMsg = 'Email delivery skipped: No SMTP or Resend email provider is configured.';
  logEmailDispatch(params.userId, {
    funnelId: params.funnelId,
    leadId: params.leadId,
    to: params.to,
    subject: params.subject,
    provider: 'unconfigured',
    status: 'unconfigured',
    error: unconfiguredMsg
  });
  return {
    success: false,
    status: 'unconfigured',
    provider: 'unconfigured',
    error: unconfiguredMsg,
    missingRequirements: statusInfo.missingRequirements
  };
}

export {
  getEmailConfig,
  getEmailDispatchLogs,
  getEmailProviderStatus,
  logEmailDispatch,
  saveEmailConfig,
  sendFunnelEmail,
  sendWithGmailApi,
  sendWithSmtp,
  testSmtpConnection
};
