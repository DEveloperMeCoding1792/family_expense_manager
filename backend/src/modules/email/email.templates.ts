function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
          <tr>
            <td style="background:#1e3a8a;padding:20px 24px;color:#ffffff;">
              <div style="font-size:18px;font-weight:700;">Family Expense Manager</div>
              <div style="font-size:12px;opacity:0.85;margin-top:4px;">Private Household Financial Management</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:16px 24px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
              This is an automated message from Family Expense Manager. Do not share confidential financial links.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmailHtml(name: string, appUrl: string): string {
  return wrapLayout(
    'Welcome to Family Expense Manager',
    `<h2 style="margin:0 0 12px;font-size:20px;">Welcome, ${escapeHtml(name)}!</h2>
     <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Your account is ready. You can now create a family group or accept an invitation to start recording expenses, income, and monthly budgets in INR (₹).</p>
     <a href="${escapeHtml(appUrl)}/dashboard" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Open Dashboard</a>`,
  );
}

export function buildVerifyEmailHtml(name: string, verifyUrl: string): string {
  return wrapLayout(
    'Verify your email address',
    `<h2 style="margin:0 0 12px;font-size:20px;">Verify your email</h2>
     <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi ${escapeHtml(name)}, please confirm your email address to secure your Family Expense Manager account.</p>
     <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Verify Email</a>`,
  );
}

export function buildPasswordResetHtml(name: string, resetUrl: string): string {
  return wrapLayout(
    'Reset your password',
    `<h2 style="margin:0 0 12px;font-size:20px;">Password Reset Request</h2>
     <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi ${escapeHtml(name)}, click below to reset your password. This link expires in 1 hour.</p>
     <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Reset Password</a>
     <p style="margin:16px 0 0;font-size:13px;color:#64748b;">If you did not request this, you can safely ignore this email.</p>`,
  );
}

export function buildInvitationEmailHtml(params: {
  familyName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
  inviteCode: string;
}): string {
  return wrapLayout(
    `Invitation to ${params.familyName}`,
    `<h2 style="margin:0 0 12px;font-size:20px;">You are invited to ${escapeHtml(params.familyName)}</h2>
     <p style="margin:0 0 12px;line-height:1.6;color:#334155;">${escapeHtml(params.inviterName)} invited you to join as <strong>${escapeHtml(params.role)}</strong>.</p>
     <p style="margin:0 0 16px;font-size:14px;color:#334155;">Invite Code: <code style="background:#f1f5f9;padding:4px 8px;border-radius:6px;font-weight:700;">${escapeHtml(params.inviteCode)}</code></p>
     <a href="${escapeHtml(params.inviteUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">View Invitation</a>`,
  );
}

export function buildDailyReminderEmailHtml(name: string, addUrl: string): string {
  return wrapLayout(
    'Daily Expense Reminder',
    `<h2 style="margin:0 0 12px;font-size:20px;">Daily Expense Check-in</h2>
     <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi ${escapeHtml(name)}, have you recorded today's expenses yet? Take 20 seconds to keep your family ledger up to date.</p>
     <a href="${escapeHtml(addUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Record Today's Expense</a>`,
  );
}

export function buildBudgetWarningEmailHtml(params: {
  familyName: string;
  periodLabel: string;
  thresholdPercent: number;
  spent: string;
  limit: string;
  categoryName?: string;
  budgetsUrl: string;
}): string {
  const scopeLabel = params.categoryName ? `${params.categoryName} budget` : 'Monthly family budget';
  return wrapLayout(
    `Budget Alert (${params.thresholdPercent}%)`,
    `<h2 style="margin:0 0 12px;font-size:20px;color:#b91c1c;">${escapeHtml(scopeLabel)} reached ${params.thresholdPercent}%</h2>
     <p style="margin:0 0 12px;line-height:1.6;color:#334155;"><strong>${escapeHtml(params.familyName)}</strong> (${escapeHtml(params.periodLabel)}) has spent <strong>₹${escapeHtml(params.spent)}</strong> of the <strong>₹${escapeHtml(params.limit)}</strong> limit.</p>
     <a href="${escapeHtml(params.budgetsUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Review Budgets</a>`,
  );
}

export function buildMonthlyReportEmailHtml(params: {
  familyName: string;
  periodLabel: string;
  totalExpenses: string;
  totalIncome: string;
  paidSummary: Array<{ name: string; amount: string }>;
  spentSummary: Array<{ name: string; amount: string }>;
  categorySummary: Array<{ name: string; amount: string }>;
  reportUrl: string;
}): string {
  const renderRows = (rows: Array<{ name: string; amount: string }>) =>
    rows.length === 0
      ? '<tr><td colspan="2" style="padding:6px 0;color:#64748b;">No entries</td></tr>'
      : rows
          .map(
            (r) =>
              `<tr><td style="padding:6px 0;border-bottom:1px solid #f1f5f9;">${escapeHtml(r.name)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #f1f5f9;font-weight:600;">₹${escapeHtml(r.amount)}</td></tr>`,
          )
          .join('');

  return wrapLayout(
    `${params.familyName} — ${params.periodLabel} Report`,
    `<h2 style="margin:0 0 12px;font-size:20px;">${escapeHtml(params.familyName)} · ${escapeHtml(params.periodLabel)}</h2>
     <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#f8fafc;border-radius:10px;margin-bottom:16px;">
       <tr>
         <td><div style="font-size:12px;color:#64748b;">Total Expenses</div><div style="font-size:18px;font-weight:700;color:#dc2626;">₹${escapeHtml(params.totalExpenses)}</div></td>
         <td><div style="font-size:12px;color:#64748b;">Total Income</div><div style="font-size:18px;font-weight:700;color:#15803d;">₹${escapeHtml(params.totalIncome)}</div></td>
       </tr>
     </table>
     <h3 style="margin:16px 0 8px;font-size:15px;">Person-wise Paid</h3>
     <table role="presentation" width="100%" cellspacing="0">${renderRows(params.paidSummary)}</table>
     <h3 style="margin:16px 0 8px;font-size:15px;">Person-wise Spent (Allocated)</h3>
     <table role="presentation" width="100%" cellspacing="0">${renderRows(params.spentSummary)}</table>
     <h3 style="margin:16px 0 8px;font-size:15px;">Category Summary</h3>
     <table role="presentation" width="100%" cellspacing="0">${renderRows(params.categorySummary)}</table>
     <div style="margin-top:20px;">
       <a href="${escapeHtml(params.reportUrl)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">Download Secure PDF Report</a>
     </div>`,
  );
}
