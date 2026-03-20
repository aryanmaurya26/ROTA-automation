/**
 * AI Model Configuration
 * Add new models here - no class inheritance needed.
 */

const MODELS = {
  'gemini-2.5-flash': {
    provider: 'gemini',
    model: 'gemini-2.5-flash',
    apiKeyEnv: 'GEMINI_API_KEY',
    temperature: 0.2,
    supportsVision: true,
    supportsJsonMode: true,
  },
  'gemini-2.0-flash': {
    provider: 'gemini',
    model: 'gemini-2.0-flash',
    apiKeyEnv: 'GEMINI_API_KEY',
    temperature: 0.2,
    supportsVision: true,
    supportsJsonMode: true,
  },
  'gemini-1.5-flash': {
    provider: 'gemini',
    model: 'gemini-1.5-flash',
    apiKeyEnv: 'GEMINI_API_KEY',
    temperature: 0.2,
    supportsVision: true,
    supportsJsonMode: true,
  },
  'gemini-1.5-pro': {
    provider: 'gemini',
    model: 'gemini-1.5-pro',
    apiKeyEnv: 'GEMINI_API_KEY',
    temperature: 0.2,
    supportsVision: true,
    supportsJsonMode: true,
  },
};

const DEFAULT_MODEL = 'gemini-2.5-flash';

/**
 * Get model config by name.
 */
function getModelConfig(modelName = null) {
  const name = modelName || process.env.AI_MODEL || DEFAULT_MODEL;
  const config = MODELS[name];

  if (!config) {
    const available = Object.keys(MODELS).join(', ');
    throw new Error(`Unknown model: ${name}. Available: ${available}`);
  }

  const apiKey = process.env[config.apiKeyEnv];
  if (!apiKey) {
    throw new Error(`Missing API key: ${config.apiKeyEnv}`);
  }

  return { ...config, apiKey, name };
}

/**
 * List available models.
 */
function listModels() {
  return Object.keys(MODELS);
}

module.exports = {
  MODELS,
  DEFAULT_MODEL,
  getModelConfig,
  listModels,
};
