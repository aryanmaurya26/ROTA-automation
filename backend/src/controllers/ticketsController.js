const { readTable, writeTable, generateId, now } = require('../lib/db');
const { analyzeTicket } = require('../services/aiService');
const { postApprovedComment, postRejectedComment } = require('../services/clickupService');
const { fetchUserJourney } = require('../services/userService');

const N8N_WEBHOOK_URL = process.env.N8N_WORKFLOW2_WEBHOOK;
const SKIP_AI_ON_INBOUND = process.env.SKIP_AI_ON_INBOUND === 'true';

function getScreenshotUrls(attachments) {
  if (!Array.isArray(attachments)) return [];
  return attachments.map((a) => (typeof a === 'string' ? a : a?.url || a?.thumbnail_url || '')).filter(Boolean);
}

async function inbound(req, res) {
  try {
    const { clickupDetails } = req.body || {};
    if (!clickupDetails || !clickupDetails.id) {
      return res.status(400).json({ success: false, error: 'clickupDetails with id is required' });
    }

    const clickupId = String(clickupDetails.id);
    const title = clickupDetails.name || clickupDetails.custom_id || 'Untitled';
    const description = clickupDetails.description ?? clickupDetails.text_content ?? '';
    const comments = Array.isArray(clickupDetails.comments) ? clickupDetails.comments : [];
    const screenshots = getScreenshotUrls(clickupDetails.attachments);

    const extractedPhone = clickupDetails.phone || null;

    // Fetch live user details from the investments platform using hardcoded IDs
    const HARDCODED_USER_ID = '65ab982679f3ab6e40671f72';
    const HARDCODED_JOURNEY_ID = '65dd5c18-f2c4-491c-8bf0-82676ed3ee7e';

    let userDetails = null;
    let userDetailsAvailable = false;

    try {
      console.log(`[inbound] Fetching user journey for userId=${HARDCODED_USER_ID} journeyId=${HARDCODED_JOURNEY_ID}`);
      userDetails = await fetchUserJourney(HARDCODED_USER_ID, HARDCODED_JOURNEY_ID);
      userDetailsAvailable = true;
      console.log(`[inbound] User details fetched: ${userDetails?.HolderDetails?.name || 'unknown'}`);
    } catch (userErr) {
      console.error('[inbound] Failed to fetch user details:', userErr.message);
      // Continue without user details — ticket is still created
    }

    const tickets = readTable('tickets');
    if (tickets.some((t) => t.clickup_ticket_id === clickupId)) {
      return res.status(409).json({ success: false, error: 'Ticket already exists for this ClickUp task' });
    }

    const ticketId = generateId();
    const ticket = {
      id: ticketId,
      clickup_ticket_id: clickupId,
      title,
      description,
      status: 'pending',
      created_at: now(),
      updated_at: now(),
    };
    tickets.push(ticket);
    writeTable('tickets', tickets);

    const ticketContexts = readTable('ticket_context');
    ticketContexts.push({
      id: generateId(),
      ticket_id: ticketId,
      extracted_phone: extractedPhone,
      user_details_available: userDetailsAvailable,
      user_details: userDetails || null,
      screenshots,
      comments,
      created_at: now(),
    });
    writeTable('ticket_context', ticketContexts);

    let aiResult = null;
    let aiStatus = 'pending';
    let aiError = null;

    if (!SKIP_AI_ON_INBOUND) {
      try {
        console.log(`[inbound] Running AI analysis for ticket ${ticketId}...`);
        aiResult = await analyzeTicket({
          title,
          description,
          userDetails: userDetails || null,
          comments,
          screenshots,
        });
        aiStatus = 'completed';
        console.log(`[inbound] AI analysis completed: ${aiResult.classification} (${aiResult.confidence})`);
      } catch (aiErr) {
        console.error('[inbound] AI analysis failed:', aiErr.message);
        aiStatus = 'failed';
        aiError = aiErr.message;
      }
    } else {
      aiStatus = 'skipped';
    }

    const aiOutputs = readTable('ai_output');
    const aiRecord = {
      id: generateId(),
      ticket_id: ticketId,
      status: aiStatus,
      error: aiError,
      problem_description: aiResult?.problem_description || null,
      classification: aiResult?.classification || 'investigate',
      cause: aiResult?.cause || null,
      matched_sop: aiResult?.matched_sop || null,
      reasoning: aiResult?.reasoning || null,
      confidence: aiResult?.confidence || 'low',
      actionable_steps: aiResult?.actionable_steps || 'AI analysis pending or failed. Use POST /api/tickets/:id/analyze to retry.',
      original_actionable: aiResult?.actionable_steps || null,
      created_at: now(),
    };
    aiOutputs.push(aiRecord);
    writeTable('ai_output', aiOutputs);

    return res.status(200).json({
      success: true,
      ticket_id: ticketId,
      ai_status: aiStatus,
      ai_error: aiError,
    });
  } catch (err) {
    console.error('inbound error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

async function list(req, res) {
  try {
    const statusFilter = req.query.status || 'all';
    let tickets = readTable('tickets');

    if (statusFilter !== 'all') {
      tickets = tickets.filter((t) => t.status === statusFilter);
    }

    tickets.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const aiOutputs = readTable('ai_output');
    const aiByTicket = aiOutputs.reduce((acc, row) => {
      acc[row.ticket_id] = {
        status: row.status || 'completed',
        classification: row.classification,
        confidence: row.confidence,
        matched_sop: row.matched_sop,
      };
      return acc;
    }, {});

    const result = tickets.map((t) => ({
      id: t.id,
      clickup_ticket_id: t.clickup_ticket_id,
      title: t.title,
      status: t.status,
      created_at: t.created_at,
      ai_status: aiByTicket[t.id]?.status ?? 'pending',
      classification: aiByTicket[t.id]?.classification ?? null,
      confidence: aiByTicket[t.id]?.confidence ?? null,
      matched_sop: aiByTicket[t.id]?.matched_sop ?? null,
    }));

    return res.json(result);
  } catch (err) {
    console.error('list tickets error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

async function getById(req, res) {
  try {
    const { id } = req.params;

    const tickets = readTable('tickets');
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: 'Ticket not found' });
    }

    const ticketContexts = readTable('ticket_context');
    const context = ticketContexts.find((c) => c.ticket_id === id) || {};

    const aiOutputs = readTable('ai_output');
    const aiOutput = aiOutputs.find((a) => a.ticket_id === id) || null;

    const resolvedTickets = readTable('resolved_tickets');
    const resolution = resolvedTickets.find((r) => r.ticket_id === id) || null;

    return res.json({
      // Ticket info
      id: ticket.id,
      clickup_ticket_id: ticket.clickup_ticket_id,
      title: ticket.title,
      description: ticket.description,
      status: ticket.status,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,

      // Resolution details (for resolved/rejected tickets)
      resolution: resolution ? {
        qa_decision: resolution.qa_decision,
        final_actionable: resolution.final_actionable || null,
        was_edited: resolution.was_edited,
        resolved_at: resolution.resolved_at,
      } : null,

      // User details (from Redash/n8n)
      user_details: {
        available: context.user_details_available || false,
        phone: context.extracted_phone || null,
        data: context.user_details || null,
      },

      // ClickUp context
      clickup_context: {
        screenshots: context.screenshots || [],
        comments: context.comments || [],
      },

      // AI analysis
      ai_analysis: aiOutput
        ? {
          status: aiOutput.status || 'completed',
          error: aiOutput.error || null,
          problem_description: aiOutput.problem_description || null,
          classification: aiOutput.classification,
          confidence: aiOutput.confidence,
          cause: aiOutput.cause,
          matched_sop: aiOutput.matched_sop,
          reasoning: aiOutput.reasoning,
          actionable_steps: aiOutput.actionable_steps,
          original_actionable: aiOutput.original_actionable,
        }
        : {
          status: 'pending',
          error: null,
          problem_description: null,
          classification: null,
          confidence: null,
          cause: null,
          matched_sop: null,
          reasoning: null,
          actionable_steps: null,
          original_actionable: null,
        },
    });
  } catch (err) {
    console.error('get ticket error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

async function post(req, res) {
  try {
    const { id } = req.params;
    const { final_actionable, qa_decision, was_edited } = req.body || {};

    if (!final_actionable || typeof final_actionable !== 'string') {
      return res.status(400).json({ success: false, error: 'final_actionable is required' });
    }
    const decision = qa_decision === 'edited' || qa_decision === 'approved' ? qa_decision : 'approved';
    const edited = !!was_edited;

    const tickets = readTable('tickets');
    const ticketIndex = tickets.findIndex((t) => t.id === id);
    if (ticketIndex === -1) {
      return res.status(404).json({ success: false, error: 'Ticket not found' });
    }
    const ticket = tickets[ticketIndex];

    const aiOutputs = readTable('ai_output');
    const aiRow = aiOutputs.find((a) => a.ticket_id === id);
    const sopCategory = aiRow?.matched_sop || 'Unknown';
    const aiActionable = aiRow?.actionable_steps || null;

    if (N8N_WEBHOOK_URL) {
      const payload = {
        clickup_ticket_id: ticket.clickup_ticket_id,
        final_actionable,
        ticket_id: id,
        qa_decision: decision,
        was_edited: edited,
        sop_category: sopCategory,
        ai_actionable: aiActionable,
      };
      try {
        const webhookRes = await fetch(N8N_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!webhookRes.ok) {
          console.error('n8n webhook failed', webhookRes.status, await webhookRes.text());
        }
      } catch (webhookErr) {
        console.error('n8n webhook error', webhookErr);
      }
    }

    tickets[ticketIndex].status = 'resolved';
    tickets[ticketIndex].updated_at = now();
    writeTable('tickets', tickets);

    const resolvedTickets = readTable('resolved_tickets');
    resolvedTickets.push({
      id: generateId(),
      ticket_id: id,
      clickup_ticket_id: ticket.clickup_ticket_id,
      sop_category: sopCategory,
      ai_actionable: aiActionable,
      final_actionable,
      was_edited: edited,
      qa_decision: decision,
      resolved_at: now(),
    });
    writeTable('resolved_tickets', resolvedTickets);

    // Post actionable steps as a ClickUp comment (best-effort — won't fail the request)
    if (process.env.CLICKUP_API_KEY) {
      try {
        await postApprovedComment({
          taskId: ticket.clickup_ticket_id,
          finalActionable: final_actionable,
          sopCategory,
          classification: aiRow?.classification || null,
          confidence: aiRow?.confidence || null,
          qaDecision: decision,
          wasEdited: edited,
        });
        console.log(`[post] ClickUp comment posted for task ${ticket.clickup_ticket_id}`);
      } catch (clickupErr) {
        console.error('[post] ClickUp comment failed:', clickupErr.message);
      }
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('post ticket error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

async function reject(req, res) {
  try {
    const { id } = req.params;

    const tickets = readTable('tickets');
    const ticketIndex = tickets.findIndex((t) => t.id === id);
    if (ticketIndex === -1) {
      return res.status(404).json({ success: false, error: 'Ticket not found' });
    }
    const ticket = tickets[ticketIndex];

    const aiOutputs = readTable('ai_output');
    const aiRow = aiOutputs.find((a) => a.ticket_id === id);

    tickets[ticketIndex].status = 'rejected';
    tickets[ticketIndex].updated_at = now();
    writeTable('tickets', tickets);

    const resolvedTickets = readTable('resolved_tickets');
    resolvedTickets.push({
      id: generateId(),
      ticket_id: id,
      clickup_ticket_id: ticket.clickup_ticket_id,
      sop_category: aiRow?.matched_sop || 'Unknown',
      ai_actionable: aiRow?.actionable_steps || null,
      final_actionable: null,
      was_edited: false,
      qa_decision: 'rejected',
      resolved_at: now(),
    });
    writeTable('resolved_tickets', resolvedTickets);

    // Post rejection notice to ClickUp (best-effort)
    if (process.env.CLICKUP_API_KEY) {
      try {
        await postRejectedComment({
          taskId: ticket.clickup_ticket_id,
          sopCategory: aiRow?.matched_sop || 'Unknown',
        });
        console.log(`[reject] ClickUp comment posted for task ${ticket.clickup_ticket_id}`);
      } catch (clickupErr) {
        console.error('[reject] ClickUp comment failed:', clickupErr.message);
      }
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('reject ticket error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

/**
 * POST /api/tickets/:id/analyze
 * Trigger AI analysis for a specific ticket (on-demand or retry).
 */
async function analyze(req, res) {
  try {
    const { id } = req.params;

    const tickets = readTable('tickets');
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: 'Ticket not found' });
    }

    const ticketContexts = readTable('ticket_context');
    const context = ticketContexts.find((c) => c.ticket_id === id);
    if (!context) {
      return res.status(404).json({ success: false, error: 'Ticket context not found' });
    }

    console.log(`[analyze] Running AI analysis for ticket ${id}...`);

    let aiResult = null;
    let aiStatus = 'pending';
    let aiError = null;

    try {
      aiResult = await analyzeTicket({
        title: ticket.title,
        description: ticket.description,
        userDetails: context.user_details,
        comments: context.comments || [],
        screenshots: context.screenshots || [],
      });
      aiStatus = 'completed';
      console.log(`[analyze] AI analysis completed: ${aiResult.classification} (${aiResult.confidence})`);
    } catch (aiErr) {
      console.error('[analyze] AI analysis failed:', aiErr.message);
      aiStatus = 'failed';
      aiError = aiErr.message;
    }

    const aiOutputs = readTable('ai_output');
    const existingIndex = aiOutputs.findIndex((a) => a.ticket_id === id);

    const aiRecord = {
      id: existingIndex >= 0 ? aiOutputs[existingIndex].id : generateId(),
      ticket_id: id,
      status: aiStatus,
      error: aiError,
      problem_description: aiResult?.problem_description || null,
      classification: aiResult?.classification || 'investigate',
      cause: aiResult?.cause || null,
      matched_sop: aiResult?.matched_sop || null,
      reasoning: aiResult?.reasoning || null,
      confidence: aiResult?.confidence || 'low',
      actionable_steps: aiResult?.actionable_steps || 'AI analysis failed. Check error message.',
      original_actionable: aiResult?.actionable_steps || null,
      created_at: existingIndex >= 0 ? aiOutputs[existingIndex].created_at : now(),
      updated_at: now(),
    };

    if (existingIndex >= 0) {
      aiOutputs[existingIndex] = aiRecord;
    } else {
      aiOutputs.push(aiRecord);
    }
    writeTable('ai_output', aiOutputs);

    if (aiStatus === 'failed') {
      return res.status(500).json({ success: false, error: aiError, ai_status: aiStatus });
    }

    return res.status(200).json({
      success: true,
      ai_status: aiStatus,
      ai_analysis: {
        problem_description: aiResult.problem_description,
        classification: aiResult.classification,
        confidence: aiResult.confidence,
        cause: aiResult.cause,
        matched_sop: aiResult.matched_sop,
        reasoning: aiResult.reasoning,
        actionable_steps: aiResult.actionable_steps,
      },
    });
  } catch (err) {
    console.error('analyze ticket error', err);
    return res.status(500).json({ success: false, error: err.message || 'AI analysis failed' });
  }
}

/**
 * GET /api/resolved-tickets
 * Fetch resolved tickets, optionally filtered by SOP category.
 * Query params: sop_category, limit
 */
async function listResolved(req, res) {
  try {
    const { sop_category, limit } = req.query;
    let resolved = readTable('resolved_tickets');

    if (sop_category) {
      resolved = resolved.filter((t) => t.sop_category === sop_category);
    }

    resolved.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at));

    if (limit) {
      resolved = resolved.slice(0, parseInt(limit, 10));
    }

    return res.json(resolved);
  } catch (err) {
    console.error('list resolved tickets error', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
}

module.exports = {
  inbound,
  list,
  getById,
  post,
  reject,
  analyze,
  listResolved,
};
