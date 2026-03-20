const { classifySOP, analyzeTicketWithAI, getModelConfig } = require('../lib/ai');
const { readTable } = require('../lib/db');

/**
 * Convert comments array to text for AI prompt.
 */
function commentsToText(comments) {
  if (!Array.isArray(comments) || comments.length === 0) {
    return '';
  }
  return comments
    .map((c) => {
      const author = c.author || c.user || 'Unknown';
      const text = c.text || c.comment_text || c.content || '';
      return `${author}: "${text}"`;
    })
    .join('\n');
}

/**
 * Fetch resolved tickets by SOP category for context.
 */
function fetchResolvedTicketsByCategory(sopCategory, limit = 3) {
  const resolved = readTable('resolved_tickets');
  return resolved
    .filter((t) => t.sop_category === sopCategory)
    .sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at))
    .slice(0, limit);
}

/**
 * Run AI analysis on a ticket (two-step process).
 * Step 1: Classify into SOP category
 * Step 2: Full analysis with history
 *
 * @param {Object} ticketData
 * @param {string} ticketData.title
 * @param {string} ticketData.description
 * @param {Object|null} ticketData.userDetails
 * @param {Array} ticketData.comments
 * @param {Array<string>} ticketData.screenshots
 * @param {string} [modelName] - Optional model override
 * @returns {Promise<Object>} AI analysis result
 */
async function analyzeTicket(ticketData, modelName = null) {
  const { title, description, userDetails, comments, screenshots } = ticketData;
  const commentsText = commentsToText(comments);

  const config = getModelConfig(modelName);
  console.log(`[AI] Using model: ${config.name} (${config.provider})`);

  console.log('[AI] Step 1: Classifying SOP category...');
  const sopCategory = await classifySOP({ title, description, commentsText }, modelName);
  console.log(`[AI] SOP Category: ${sopCategory}`);

  const resolvedTickets = fetchResolvedTicketsByCategory(sopCategory, 3);
  console.log(`[AI] Found ${resolvedTickets.length} similar resolved tickets`);

  console.log('[AI] Step 2: Full analysis...');
  const analysis = await analyzeTicketWithAI(
    {
      title,
      description,
      userDetails,
      commentsText,
      resolvedTickets,
      screenshotUrls: screenshots || [],
    },
    modelName
  );

  if (!analysis.matched_sop && sopCategory !== 'Unknown / Investigate') {
    analysis.matched_sop = sopCategory;
  }

  console.log(`[AI] Analysis complete: ${analysis.classification} (${analysis.confidence})`);

  return analysis;
}

module.exports = {
  analyzeTicket,
  commentsToText,
  fetchResolvedTicketsByCategory,
};
