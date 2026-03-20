const SOP_DEFINITIONS = `
[SOP-01: Personal Details Mismatch Fix]
Trigger: User details mismatch between SAM and bank records.
Steps:
1. Verify mismatch between SAM details and bank details.
2. Confirm correct details with user.
3. Assign ticket to Integration team.
4. Integration team updates details on MFO.
5. Follow up and confirm resolution with user.

[SOP-02: Mobile Number Update]
Trigger: User requests mobile number change.
Steps:
1. Check if user has updated number on MFC.
2. If not, ask CX to request user to update on MFC and share screenshot.
3. Tag Integration team to update number on MFO.
4. After update, move ticket to Platform team.
5. Follow up until completion and confirm with user.

[SOP-03: KYC Validation Issue]
Trigger: User KYC status stuck at "KYC registered at CVL".
Steps:
1. Check KYC status on NDML website.
2. Verify if modification request is in progress.
3. Inform user based on status (pending / not available).
4. If KYC not completed, guide user to validate KYC.
5. Inform user that update may take 2–3 business days.
6. Confirm when status changes to "KYC Validated at CVL".

[SOP-04: Forward to Integration Team]
Trigger: Issue requires backend data update (MFO changes).
Steps:
1. Validate user request and required changes.
2. Assign ticket to Integration team.
3. Provide all necessary details and context.
4. Track update progress.
5. Confirm resolution after update.

[SOP-05: Follow-up & Escalation]
Trigger: Ticket pending with another team without resolution.
Steps:
1. Check current ticket status and assigned team.
2. Follow up with responsible team.
3. Escalate if no response within SLA.
4. Update ticket with follow-up details.
5. Inform user about progress.
`;

const SOP_CATEGORIES = [
  'Personal Details Mismatch Fix',
  'Mobile Number Update',
  'KYC Validation Issue',
  'Forward to Integration Team',
  'Follow-up & Escalation',
  'Unknown / Investigate',
];

const CLASSIFICATION_SYSTEM_PROMPT = `You are a classification assistant. You classify support tickets into SOP categories. You MUST respond with ONLY the category name — no explanation, no formatting, no markdown, no extra text.`;

function buildClassificationUserPrompt({ title, description, commentsText }) {
  return `Classify this ticket into ONE of these categories. Reply with ONLY the category name and nothing else.

Categories:
- Personal Details Mismatch Fix
- Mobile Number Update
- KYC Validation Issue
- Forward to Integration Team
- Follow-up & Escalation
- Unknown / Investigate

TICKET TITLE: ${title}
DESCRIPTION: ${description}
COMMENTS: ${commentsText || 'No comments'}

Reply with ONLY the category name:`;
}

const ANALYSIS_SYSTEM_PROMPT = `You are a QA automation assistant. You analyze support tickets and output structured JSON. You MUST respond with ONLY a JSON object using the EXACT field names specified. No other format is accepted.`;

/**
 * Format the raw user journey object into a clean, readable block for the AI prompt.
 * Avoids dumping irrelevant nested data (bank configs, nominee addresses, etc.).
 */
function formatUserDetailsForPrompt(userDetails) {
  if (!userDetails) return 'User details not available';

  const h = userDetails.HolderDetails || {};
  const flags = userDetails.flags || {};
  const bank = userDetails.UserBankDetails || {};
  const nominees = userDetails.nomineeDetails?.nominees || [];
  const kyc = userDetails.kycUpdates || [];
  const latestKyc = kyc.length > 0 ? kyc[kyc.length - 1] : null;

  const lines = [
    `Name:               ${h.name || '—'}`,
    `Email:              ${h.email || '—'}`,
    `Phone:              ${h.phone || '—'}`,
    `PAN:                ${h.pan || '—'}`,
    `CAN:                ${h.can || '—'}`,
    `DOB:                ${h.dob ? h.dob.split('T')[0] : '—'}`,
    ``,
    `Onboarding Status:  ${userDetails.OnboardingStatus || '—'}`,
    `Current Step:       ${userDetails.CurrentStep || '—'}`,
    `MFO Client ID:      ${userDetails.mfoClientId || '—'}`,
    ``,
    `MFU Onboarded:      ${flags.mfuOnboarded ? 'Yes' : 'No'}`,
    `RTA Onboarded:      ${flags.rtaOnboarded ? 'Yes' : 'No'}`,
    `Nominee Pending:    ${flags.nomineeUpdatePending ? 'Yes' : 'No'}`,
    ``,
    `Bank:               ${bank.bankName || '—'} (${bank.ifsc || '—'})`,
    `Bank Verified:      ${bank.verificationStatus || '—'}`,
    ``,
    `Nominees:           ${nominees.length > 0 ? nominees.map(n => `${n.name} (${n.relation}, ${n.percentage}%)`).join(', ') : 'None'}`,
    ``,
    `Latest KYC Update:  ${latestKyc ? `${latestKyc.status} via ${latestKyc.vendor} on ${latestKyc.date?.split('T')[0]}` : 'None'}`,
    `Account Created:    ${userDetails.createdAt ? userDetails.createdAt.split('T')[0] : '—'}`,
  ];

  return lines.join('\n');
}

function buildAnalysisUserPrompt({ title, description, userDetails, commentsText, resolvedTickets }) {
  const userDetailsText = formatUserDetailsForPrompt(userDetails);

  let resolvedTicketsText = 'None available.';
  if (resolvedTickets && resolvedTickets.length > 0) {
    resolvedTicketsText = resolvedTickets
      .map((t, i) => `[${i + 1}] SOP: ${t.sop_category}\nActionable: ${t.final_actionable || t.ai_actionable || 'N/A'}`)
      .join('\n\n');
  }

  return `Analyze this support ticket and respond with ONLY a JSON object using EXACTLY these field names. Do NOT use any other field names. Do NOT add extra fields.

REQUIRED JSON FORMAT (use these EXACT keys):
{
  "problem_description": "2-3 sentence summary of the user's problem in your own words",
  "classification": "solvable or forward or investigate",
  "cause": "what is causing this issue",
  "matched_sop": "SOP title that fits or null",
  "reasoning": "why you picked this classification and SOP",
  "confidence": "high or medium or low",
  "actionable_steps": "numbered step-by-step instructions for QA team, specific to this ticket"
}

SOPs for reference:${SOP_DEFINITIONS}

Classification meanings:
- solvable: QA team can resolve using the steps you provide
- forward: Needs to be sent to another team — say which team and why
- investigate: Need more info — provide debugging steps

---

TICKET TITLE: ${title}

DESCRIPTION: ${description}

USER DETAILS:
${userDetailsText}

COMMENTS FROM SUPPORT TEAM:
${commentsText || 'No comments'}

PREVIOUSLY RESOLVED SIMILAR TICKETS (optional reference):
${resolvedTicketsText}

---

Respond with ONLY the JSON object using the EXACT field names shown above. No markdown, no extra text.`;
}

function parseAnalysisResponse(responseText) {
  console.log(`[parseAnalysisResponse] Input length: ${responseText?.length || 0}`);
  let parsed;
  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
      console.log(`[parseAnalysisResponse] Parsed keys:`, Object.keys(parsed));
    } else {
      throw new Error('No JSON object found in response');
    }
  } catch (err) {
    console.error('[parseAnalysisResponse] Parse failed:', err.message);
    console.error('[parseAnalysisResponse] Raw text:', responseText.substring(0, 500));
    return {
      problem_description: 'AI response parsing failed. Manual review required.',
      classification: 'investigate',
      cause: 'AI response parsing failed',
      matched_sop: null,
      reasoning: 'Could not parse AI response. Manual review required.',
      confidence: 'low',
      actionable_steps: 'Manual review required. AI response could not be parsed.',
    };
  }

  return {
    problem_description: parsed.problem_description || null,
    classification: parsed.classification || 'investigate',
    cause: parsed.cause || null,
    matched_sop: parsed.matched_sop || null,
    reasoning: parsed.reasoning || null,
    confidence: parsed.confidence || 'low',
    actionable_steps: parsed.actionable_steps || 'No actionable steps provided.',
  };
}

module.exports = {
  SOP_DEFINITIONS,
  SOP_CATEGORIES,
  CLASSIFICATION_SYSTEM_PROMPT,
  ANALYSIS_SYSTEM_PROMPT,
  buildClassificationUserPrompt,
  buildAnalysisUserPrompt,
  parseAnalysisResponse,
  formatUserDetailsForPrompt,
};
