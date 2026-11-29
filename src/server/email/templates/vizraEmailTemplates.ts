/**
 * VIZRA CENTRALIZED AGENTMAIL EMAIL TEMPLATES
 *
 * Brand System:
 * - Dark charcoal canvas (#09090b) & obsidian surface (#111114)
 * - Crimson primary accents (#eb3b2d / #dc2626)
 * - Premium minimal layout, responsive table structure, inline CSS
 * - Plain-text fallback for every template
 * - Zero promotional clutter in authentication/security messages
 * - Strict HTML escaping on all dynamic inputs
 */

export function escapeEmailHtml(input?: string | null): string {
  if (!input) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function maskEmailForDisplay(email?: string | null): string {
  if (!email || !email.includes('@')) return email || '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local[0]}${'*'.repeat(Math.min(local.length - 2, 5))}${local.slice(-1)}@${domain}`;
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface BaseLayoutOptions {
  preheader: string;
  categoryLabel: string;
  headline: string;
  introText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  detailRows?: Array<{ label: string; value: string }>;
  securityNote?: string;
  footerNote?: string;
  correlationId?: string;
  appUrl: string;
}

function renderDarkCrimsonLayout(opts: BaseLayoutOptions): { html: string; text: string } {
  const safePreheader = escapeEmailHtml(opts.preheader);
  const safeCategory = escapeEmailHtml(opts.categoryLabel);
  const safeHeadline = escapeEmailHtml(opts.headline);
  const safeIntro = escapeEmailHtml(opts.introText);
  const safeCtaLabel = opts.ctaLabel ? escapeEmailHtml(opts.ctaLabel) : '';
  const safeCtaUrl = opts.ctaUrl ? escapeEmailHtml(opts.ctaUrl) : '';
  const safeSecurityNote = opts.securityNote ? escapeEmailHtml(opts.securityNote) : '';
  const safeFooterNote = escapeEmailHtml(
    opts.footerNote || 'This is an automated message from VIZRA. Please do not share authentication links with anyone.'
  );
  const safeId = opts.correlationId ? escapeEmailHtml(opts.correlationId) : '';
  const safeAppUrl = escapeEmailHtml(opts.appUrl);

  const detailHtml =
    opts.detailRows && opts.detailRows.length > 0
      ? `
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#18181b;border:1px solid #27272a;border-radius:10px;margin:0 0 24px 0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                      ${opts.detailRows
                        .map(
                          (row, idx) => `
                      <tr>
                        <td style="padding:${idx === 0 ? '0 0 10px 0' : '10px 0'};${
                            idx < opts.detailRows!.length - 1 ? 'border-bottom:1px solid #27272a;' : ''
                          }color:#a1a1aa;font-size:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;width:36%;vertical-align:top;">
                          ${escapeEmailHtml(row.label)}
                        </td>
                        <td align="right" style="padding:${idx === 0 ? '0 0 10px 0' : '10px 0'};${
                            idx < opts.detailRows!.length - 1 ? 'border-bottom:1px solid #27272a;' : ''
                          }color:#f4f4f5;font-size:13px;font-weight:500;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-break:break-word;vertical-align:top;">
                          ${escapeEmailHtml(row.value)}
                        </td>
                      </tr>`
                        )
                        .join('')}
                    </table>
                  </td>
                </tr>
              </table>`
      : '';

  const ctaHtml =
    safeCtaLabel && safeCtaUrl
      ? `
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 22px 0;">
                <tr>
                  <td align="left">
                    <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;background-color:#eb3b2d;border:1px solid #f87171;border-radius:10px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;letter-spacing:0.01em;">
                      ${safeCtaLabel}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px 0;color:#71717a;font-size:12px;line-height:1.55;word-break:break-all;">
                If the button does not open, copy and paste this link into your browser:<br />
                <a href="${safeCtaUrl}" style="color:#f87171;text-decoration:underline;">${safeCtaUrl}</a>
              </p>`
      : '';

  const securityNoteHtml = safeSecurityNote
    ? `
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#1c1112;border:1px solid #451a1a;border-radius:10px;margin:0 0 8px 0;">
                <tr>
                  <td style="padding:14px 16px;color:#fca5a5;font-size:12px;line-height:1.55;">
                    <strong style="color:#fecaca;">Security Notice:</strong> ${safeSecurityNote}
                  </td>
                </tr>
              </table>`
    : '';

  const html = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${safeHeadline}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    body { margin: 0; padding: 0; width: 100% !important; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
    @media only screen and (max-width: 600px) {
      .container-card { width: 100% !important; max-width: 100% !important; border-radius: 0 !important; }
      .content-pad { padding: 26px 20px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#09090b;color:#f4f4f5;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#09090b;table-layout:fixed;">
    <tr>
      <td align="center" style="padding:32px 14px;">
        <table role="presentation" class="container-card" border="0" cellpadding="0" cellspacing="0" width="580" style="width:580px;max-width:580px;background-color:#111114;border:1px solid #27272a;border-radius:14px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#0c0c0f;padding:24px 32px;border-bottom:2px solid #eb3b2d;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:28px;height:28px;background-color:#eb3b2d;border-radius:6px;text-align:center;vertical-align:middle;">
                          <span style="color:#ffffff;font-size:15px;font-weight:800;line-height:28px;display:inline-block;">V</span>
                        </td>
                        <td style="padding-left:11px;">
                          <span style="color:#ffffff;font-size:17px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;">VIZRA</span>
                          <span style="color:#a1a1aa;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;margin-left:8px;">${safeCategory}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  ${
                    safeId
                      ? `<td align="right" valign="middle"><span style="display:inline-block;padding:4px 9px;background-color:#1f1213;border:1px solid #522023;border-radius:6px;color:#fca5a5;font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;">REF ${safeId.slice(
                          0,
                          10
                        )}</span></td>`
                      : ''
                  }
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td class="content-pad" style="padding:34px 32px 28px 32px;background-color:#111114;">
              <h1 style="margin:0 0 12px 0;color:#ffffff;font-size:22px;font-weight:700;line-height:1.3;letter-spacing:-0.015em;">
                ${safeHeadline}
              </h1>
              <p style="margin:0 0 24px 0;color:#d4d4d8;font-size:14px;line-height:1.65;">
                ${safeIntro}
              </p>
              ${ctaHtml}
              ${detailHtml}
              ${securityNoteHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#0c0c0f;padding:20px 32px;border-top:1px solid #27272a;">
              <p style="margin:0 0 8px 0;color:#71717a;font-size:12px;line-height:1.5;">
                ${safeFooterNote}
              </p>
              <p style="margin:0;color:#52525b;font-size:11px;line-height:1.5;">
                VIZRA Creative Studio &middot; <a href="${safeAppUrl}" style="color:#a1a1aa;text-decoration:none;">${safeAppUrl}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines: string[] = [
    `VIZRA — ${opts.categoryLabel}`,
    '========================================',
    '',
    opts.headline,
    '',
    opts.introText,
    '',
  ];

  if (opts.ctaLabel && opts.ctaUrl) {
    textLines.push(`${opts.ctaLabel}: ${opts.ctaUrl}`, '');
  }

  if (opts.detailRows && opts.detailRows.length > 0) {
    textLines.push('Details:');
    for (const row of opts.detailRows) {
      textLines.push(`- ${row.label}: ${row.value}`);
    }
    textLines.push('');
  }

  if (opts.securityNote) {
    textLines.push(`Security Notice: ${opts.securityNote}`, '');
  }

  if (opts.correlationId) {
    textLines.push(`Reference ID: ${opts.correlationId}`);
  }
  textLines.push(
    opts.footerNote || 'This is an automated VIZRA account message.',
    `VIZRA: ${opts.appUrl}`
  );

  return { html, text: textLines.join('\n') };
}

// ============================================================================
// 1. EMAIL VERIFICATION
// ============================================================================

export function renderEmailVerificationTemplate(params: {
  recipientName?: string;
  recipientEmail: string;
  verificationUrl: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const greeting = params.recipientName?.trim()
    ? `Hi ${params.recipientName.trim()},`
    : 'Welcome to VIZRA.';
  const rendered = renderDarkCrimsonLayout({
    preheader: 'Confirm your email address to activate your VIZRA workspace.',
    categoryLabel: 'VERIFICATION',
    headline: 'Verify your VIZRA email address',
    introText: `${greeting} Please confirm your email address to activate your VIZRA account and unlock access to Omnia and your creator workspace.`,
    ctaLabel: 'Verify Email Address',
    ctaUrl: params.verificationUrl,
    detailRows: [
      { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
      { label: 'Action', value: 'Email Verification' },
    ],
    securityNote:
      'This verification link is single-use and expires automatically. If you did not create a VIZRA account, you can safely ignore this email.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Verify your VIZRA email address',
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 2. PASSWORD RESET
// ============================================================================

export function renderPasswordResetTemplate(params: {
  recipientEmail: string;
  resetUrl: string;
  appUrl: string;
  correlationId: string;
  requestedIpMasked?: string;
}): RenderedEmailTemplate {
  const detailRows: Array<{ label: string; value: string }> = [
    { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
    { label: 'Requested', value: new Date().toUTCString() },
  ];
  if (params.requestedIpMasked) {
    detailRows.push({ label: 'Network', value: params.requestedIpMasked });
  }

  const rendered = renderDarkCrimsonLayout({
    preheader: 'Use this secure link to choose a new password for your VIZRA account.',
    categoryLabel: 'SECURITY',
    headline: 'Reset your VIZRA password',
    introText:
      'We received a request to reset the password for your VIZRA account. Select the button below to choose a new password through our secure verification handler.',
    ctaLabel: 'Reset Password',
    ctaUrl: params.resetUrl,
    detailRows,
    securityNote:
      'VIZRA will never email you your password. This link expires shortly and can only be used once. If you did not request a password reset, no changes have been made to your account.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Reset your VIZRA password',
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 3. WELCOME EMAIL (AFTER VERIFICATION / FIRST-TIME GOOGLE REGISTRATION)
// ============================================================================

export function renderWelcomeEmailTemplate(params: {
  recipientName?: string;
  recipientEmail: string;
  providerLabel: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const greeting = params.recipientName?.trim()
    ? `Welcome to VIZRA, ${params.recipientName.trim()}.`
    : 'Welcome to VIZRA.';
  const rendered = renderDarkCrimsonLayout({
    preheader: 'Your VIZRA account is verified and ready to use.',
    categoryLabel: 'ACCOUNT',
    headline: greeting,
    introText:
      'Your email address has been verified and your VIZRA creative workspace is now active. You have full access to Omnia, project timelines, and cross-device workspace sync.',
    ctaLabel: 'Open VIZRA Studio',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/ai`,
    detailRows: [
      { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
      { label: 'Sign-In Method', value: params.providerLabel },
      { label: 'Status', value: 'Verified & Active' },
    ],
    securityNote:
      'You can review connected sign-in methods, privacy controls, and notification preferences anytime in Account Settings.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Welcome to VIZRA — Your account is verified',
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 4. NEW ACCOUNT ADMIN NOTIFICATION
// ============================================================================

export function renderNewAccountAdminTemplate(params: {
  userEmail: string;
  anonymizedUid: string;
  displayName?: string;
  authProvider: string;
  emailVerified: boolean;
  timestamp: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: `New VIZRA account registered via ${params.authProvider}.`,
    categoryLabel: 'ADMIN AUDIT',
    headline: 'New VIZRA account registered',
    introText:
      'A new creator account has been created in VIZRA. Summary details are recorded below for operational visibility.',
    detailRows: [
      { label: 'Email', value: params.userEmail },
      { label: 'User ID', value: params.anonymizedUid },
      { label: 'Display Name', value: params.displayName || 'Not set' },
      { label: 'Provider', value: params.authProvider },
      { label: 'Email Verified', value: params.emailVerified ? 'Verified' : 'Pending Verification' },
      { label: 'Timestamp', value: params.timestamp },
    ],
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: `[VIZRA] New Account Registered (${params.authProvider})`,
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 5. SUCCESSFUL LOGIN NOTIFICATION (USER + ADMIN)
// ============================================================================

export function renderLoginNotificationTemplate(params: {
  email: string;
  loginTime: string;
  ipAddress: string;
  deviceSummary: string;
  authProvider: string;
  securityUrl: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: 'A new sign-in to your VIZRA account was detected.',
    categoryLabel: 'SECURITY',
    headline: 'Successful sign-in to your VIZRA account',
    introText:
      'We recorded a verified sign-in to your VIZRA account. If this was you, no action is required.',
    ctaLabel: 'Review Security Settings',
    ctaUrl: params.securityUrl,
    detailRows: [
      { label: 'Account', value: maskEmailForDisplay(params.email) },
      { label: 'Method', value: params.authProvider },
      { label: 'Time (UTC)', value: params.loginTime },
      { label: 'Device', value: params.deviceSummary },
      { label: 'Network IP', value: params.ipAddress },
    ],
    securityNote:
      'If you do not recognize this sign-in, immediately reset your password and review linked providers in VIZRA Settings.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Security Notification: Successful sign-in to VIZRA',
    html: rendered.html,
    text: rendered.text,
  };
}

export function renderAdminLoginNotificationTemplate(params: {
  userEmail: string;
  anonymizedUid: string;
  loginTime: string;
  ipAddress: string;
  deviceSummary: string;
  authProvider: string;
  userDeliveryStatus: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: `Authenticated VIZRA session recorded (${params.correlationId}).`,
    categoryLabel: 'SECURITY AUDIT',
    headline: 'Authenticated VIZRA login session',
    introText: 'A verified user session was authenticated on VIZRA.',
    detailRows: [
      { label: 'User Email', value: params.userEmail },
      { label: 'User ID', value: params.anonymizedUid },
      { label: 'Provider', value: params.authProvider },
      { label: 'Time (UTC)', value: params.loginTime },
      { label: 'Device', value: params.deviceSummary },
      { label: 'Network IP', value: params.ipAddress },
      { label: 'User Alert', value: params.userDeliveryStatus },
    ],
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: `[VIZRA Security] Authenticated Session (${params.correlationId})`,
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 6. PASSWORD CHANGED NOTIFICATION
// ============================================================================

export function renderPasswordChangedTemplate(params: {
  recipientEmail: string;
  changedAt: string;
  ipAddress?: string;
  deviceSummary?: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
    { label: 'Updated (UTC)', value: params.changedAt },
  ];
  if (params.deviceSummary) rows.push({ label: 'Device', value: params.deviceSummary });
  if (params.ipAddress) rows.push({ label: 'Network IP', value: params.ipAddress });

  const rendered = renderDarkCrimsonLayout({
    preheader: 'Your VIZRA account password was recently changed.',
    categoryLabel: 'SECURITY',
    headline: 'Your VIZRA password was changed',
    introText:
      'This is a confirmation that the password for your VIZRA account was successfully updated.',
    ctaLabel: 'Open Account Security',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/settings`,
    detailRows: rows,
    securityNote:
      'If you did not make this change, initiate a password reset immediately and contact VIZRA support.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Security Alert: Your VIZRA password was changed',
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 7. EMAIL ADDRESS CHANGED NOTIFICATION
// ============================================================================

export function renderEmailChangedTemplate(params: {
  previousEmail?: string;
  newEmail: string;
  changedAt: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rows: Array<{ label: string; value: string }> = [
    ...(params.previousEmail
      ? [{ label: 'Previous Email', value: maskEmailForDisplay(params.previousEmail) }]
      : []),
    { label: 'Updated Email', value: maskEmailForDisplay(params.newEmail) },
    { label: 'Updated (UTC)', value: params.changedAt },
  ];

  const rendered = renderDarkCrimsonLayout({
    preheader: 'The email address on your VIZRA account has been updated.',
    categoryLabel: 'SECURITY',
    headline: 'Your VIZRA email address was updated',
    introText:
      'The primary email address associated with your VIZRA account was changed.',
    ctaLabel: 'Review Account Settings',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/settings`,
    detailRows: rows,
    securityNote:
      'If you did not authorize this email address change, secure your account immediately and reach out to VIZRA support.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: 'Security Alert: Your VIZRA email address was changed',
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 8. SECURITY ALERT & IMPORTANT ACCOUNT UPDATES
// ============================================================================

export function renderSecurityAlertTemplate(params: {
  recipientEmail: string;
  title: string;
  summary: string;
  detailRows?: Array<{ label: string; value: string }>;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: params.title,
    categoryLabel: 'SECURITY ALERT',
    headline: params.title,
    introText: params.summary,
    ctaLabel: 'Manage Security Settings',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/settings`,
    detailRows: [
      { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
      ...(params.detailRows || []),
    ],
    securityNote:
      'If you did not perform this action, change your password and review your connected sign-in methods immediately.',
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: `VIZRA Security Alert: ${params.title}`,
    html: rendered.html,
    text: rendered.text,
  };
}

export function renderAccountUpdateTemplate(params: {
  recipientEmail: string;
  title: string;
  summary: string;
  detailRows?: Array<{ label: string; value: string }>;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: params.title,
    categoryLabel: 'ACCOUNT UPDATE',
    headline: params.title,
    introText: params.summary,
    ctaLabel: 'Open VIZRA Settings',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/settings`,
    detailRows: [
      { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
      ...(params.detailRows || []),
    ],
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: `VIZRA Account Update: ${params.title}`,
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 9. SUBSCRIPTION & BILLING NOTIFICATION
// ============================================================================

export function renderBillingNotificationTemplate(params: {
  recipientEmail: string;
  planName: string;
  billingCycle: string;
  amountFormatted?: string;
  effectiveDate: string;
  appUrl: string;
  correlationId: string;
}): RenderedEmailTemplate {
  const rows: Array<{ label: string; value: string }> = [
    { label: 'Account', value: maskEmailForDisplay(params.recipientEmail) },
    { label: 'Plan', value: params.planName },
    { label: 'Billing Cycle', value: params.billingCycle },
    ...(params.amountFormatted ? [{ label: 'Amount', value: params.amountFormatted }] : []),
    { label: 'Effective Date', value: params.effectiveDate },
  ];

  const rendered = renderDarkCrimsonLayout({
    preheader: `Your VIZRA subscription has been updated to ${params.planName}.`,
    categoryLabel: 'BILLING',
    headline: 'Subscription & billing confirmation',
    introText: `Your VIZRA workspace subscription has been updated to ${params.planName}. Your updated credit allocation is now active.`,
    ctaLabel: 'View Workspace Usage',
    ctaUrl: `${params.appUrl.replace(/\/+$/, '')}/workspace`,
    detailRows: rows,
    correlationId: params.correlationId,
    appUrl: params.appUrl,
  });

  return {
    subject: `VIZRA Billing Confirmation — ${params.planName}`,
    html: rendered.html,
    text: rendered.text,
  };
}

// ============================================================================
// 10. SUPPORT ACKNOWLEDGEMENT
// ============================================================================

export function renderSupportAcknowledgementTemplate(params: {
  recipientName: string;
  recipientEmail: string;
  submissionId: string;
  topic: string;
  receivedAt: string;
  appUrl: string;
}): RenderedEmailTemplate {
  const rendered = renderDarkCrimsonLayout({
    preheader: `We received your VIZRA support request (${params.submissionId}).`,
    categoryLabel: 'SUPPORT',
    headline: 'We received your VIZRA inquiry',
    introText: `Hi ${params.recipientName}, thank you for contacting VIZRA. Our support desk has logged your inquiry and will follow up as soon as possible.`,
    detailRows: [
      { label: 'Ticket Reference', value: params.submissionId },
      { label: 'Topic', value: params.topic },
      { label: 'Submitted (UTC)', value: params.receivedAt },
    ],
    footerNote: 'Keep your ticket reference handy if you follow up on this request.',
    correlationId: params.submissionId,
    appUrl: params.appUrl,
  });

  return {
    subject: `VIZRA Support Request Received (${params.submissionId})`,
    html: rendered.html,
    text: rendered.text,
  };
}
