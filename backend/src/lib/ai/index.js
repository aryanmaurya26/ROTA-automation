const { getModelConfig, listModels } = require('./config');
const { callProvider } = require('./providers');
const {
  CLASSIFICATION_SYSTEM_PROMPT,
  ANALYSIS_SYSTEM_PROMPT,
  buildClassificationUserPrompt,
  buildAnalysisUserPrompt,
  parseAnalysisResponse,
  SOP_CATEGORIES,
} = require('./prompts');

/**
 * Classify ticket into SOP category (Step 1).
 */
async function classifySOP({ title, description, commentsText }, modelName = null) {
  const config = getModelConfig(modelName);
  console.log(`[AI:classifySOP] Using model: ${config.name}`);

  const userPrompt = buildClassificationUserPrompt({ title, description, commentsText });
  console.log(`[AI:classifySOP] User prompt:\n${userPrompt}`);

  const response = await callProvider(config, {
    systemPrompt: CLASSIFICATION_SYSTEM_PROMPT,
    userPrompt,
    jsonMode: false,
  });

  console.log(`[AI:classifySOP] Raw response: "${response}"`);

  const category = response.trim();

  if (SOP_CATEGORIES.includes(category)) {
    console.log(`[AI:classifySOP] Exact match: "${category}"`);
    return category;
  }

  const matched = SOP_CATEGORIES.find((c) => category.toLowerCase().includes(c.toLowerCase()));
  console.log(`[AI:classifySOP] Fuzzy match result: "${matched || 'Unknown / Investigate'}" (raw: "${category}")`);
  return matched || 'Unknown / Investigate';
}

/**
 * Full ticket analysis (Step 2).
 */
async function analyzeTicketWithAI(
  { title, description, userDetails, commentsText, resolvedTickets, screenshotUrls },
  modelName = null
) {
  const config = getModelConfig(modelName);
  console.log(`[AI:analyze] Using model: ${config.name}`);

  const userPrompt = buildAnalysisUserPrompt({
    title,
    description,
    userDetails,
    commentsText,
    resolvedTickets,
  });
  console.log(`[AI:analyze] User prompt (first 500 chars):\n${userPrompt.substring(0, 500)}...`);

  const response = await callProvider(config, {
    systemPrompt: ANALYSIS_SYSTEM_PROMPT,
    userPrompt,
    jsonMode: true,
    imageUrls: screenshotUrls || [],
  });

  console.log(`[AI:analyze] Raw response:\n${response}`);

  const parsed = parseAnalysisResponse(response);
  console.log(`[AI:analyze] Parsed result:`, JSON.stringify(parsed, null, 2));

  return parsed;
}

module.exports = {
  classifySOP,
  analyzeTicketWithAI,
  getModelConfig,
  listModels,
};
