const CLICKUP_BASE_URL = 'https://api.clickup.com/api/v2';

/**
 * Parse a plain-text actionable steps string into an array of clean step strings.
 * Strips leading numbers ("1. ", "2) ") and blank lines.
 */
function parseSteps(text) {
  if (!text) return [];
  return text
    .split('\n')
    .map(line => line.replace(/^\d+[\.\)]\s+/, '').trim())
    .filter(Boolean);
}

/**
 * Build a ClickUp rich-text comment ops array.
 * ClickUp uses a Quill-style delta: each object has { text, attributes }.
 * A bullet list item is: { text: "item" } followed by { text: "\n", attributes: { list: "bullet" } }.
 */
function buildCommentOps({ decisionLabel, sopCategory, classification, confidence, steps }) {
  const ops = [];

  // Heading
  ops.push({ text: `ROTA QA — ${decisionLabel}\n`, attributes: { bold: true } });
  ops.push({ text: '\n' });

  // Metadata as bullets
  if (sopCategory && sopCategory !== 'Unknown') {
    ops.push({ text: `SOP: ${sopCategory}` });
    ops.push({ text: '\n', attributes: { list: 'bullet' } });
  }
  if (classification) {
    ops.push({ text: `Classification: ${classification}  |  Confidence: ${confidence || '—'}` });
    ops.push({ text: '\n', attributes: { list: 'bullet' } });
  }

  ops.push({ text: '\n' });

  // Section heading
  ops.push({ text: '📋 Actionable Steps\n', attributes: { bold: true } });

  // Each step as a bullet list item
  for (const step of steps) {
    ops.push({ text: step });
    ops.push({ text: '\n', attributes: { list: 'bullet' } });
  }

  return ops;
}

/**
 * Build a plain-text fallback (used in comment_text).
 */
function buildPlainText({ decisionLabel, sopCategory, classification, confidence, steps }) {
  const lines = [
    `ROTA QA — ${decisionLabel}`,
    '',
    sopCategory && sopCategory !== 'Unknown' ? `SOP: ${sopCategory}` : null,
    classification ? `Classification: ${classification}  |  Confidence: ${confidence || '—'}` : null,
    '',
    '📋 Actionable Steps:',
    '',
    ...steps.map(s => `• ${s}`),
  ].filter(l => l !== null);
  return lines.join('\n');
}

/**
 * Post a comment to a ClickUp task using rich text ops + plain text fallback.
 */
async function postTaskComment(taskId, commentOps, commentText, notifyAll = true) {
  const apiKey = process.env.CLICKUP_API_KEY;
  if (!apiKey) {
    throw new Error('CLICKUP_API_KEY is not configured');
  }

  const url = `${CLICKUP_BASE_URL}/task/${taskId}/comment`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      notify_all: notifyAll,
      comment: commentOps,
      comment_text: commentText,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ClickUp API ${res.status}: ${body}`);
  }

  return res.json();
}

/**
 * Build and post the QA-approved actionable comment on a ClickUp task.
 */
async function postApprovedComment({ taskId, finalActionable, sopCategory, classification, confidence, wasEdited }) {
  const decisionLabel = wasEdited ? '✏️ Edited & Approved' : '✅ Approved';
  const steps = parseSteps(finalActionable);
  const payload = { decisionLabel, sopCategory, classification, confidence, steps };

  return postTaskComment(
    taskId,
    buildCommentOps(payload),
    buildPlainText(payload),
  );
}

/**
 * Post a rejection notice on a ClickUp task.
 */
async function postRejectedComment({ taskId, sopCategory }) {
  const ops = [
    { text: 'ROTA QA — ❌ Rejected\n', attributes: { bold: true } },
    { text: '\n' },
    { text: 'This ticket was reviewed by the QA dashboard and rejected.' },
    { text: '\n', attributes: { list: 'bullet' } },
    { text: 'Requires manual investigation.' },
    { text: '\n', attributes: { list: 'bullet' } },
  ];
  if (sopCategory && sopCategory !== 'Unknown') {
    ops.push({ text: `SOP attempted: ${sopCategory}` });
    ops.push({ text: '\n', attributes: { list: 'bullet' } });
  }

  const plainText = [
    'ROTA QA — ❌ Rejected',
    '',
    '• This ticket was reviewed by the QA dashboard and rejected.',
    '• Requires manual investigation.',
    sopCategory && sopCategory !== 'Unknown' ? `• SOP attempted: ${sopCategory}` : null,
  ].filter(Boolean).join('\n');

  return postTaskComment(taskId, ops, plainText);
}

module.exports = { postTaskComment, postApprovedComment, postRejectedComment, parseSteps };
