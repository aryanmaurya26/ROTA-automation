/**
 * Provider-specific API call implementations using @google/genai SDK.
 */

const { GoogleGenAI } = require('@google/genai');

let genAIClient = null;

/**
 * Get or create the GoogleGenAI client.
 */
function getGenAIClient(apiKey) {
  if (!genAIClient) {
    genAIClient = new GoogleGenAI({ apiKey });
  }
  return genAIClient;
}

/**
 * Fetch image from URL and convert to base64.
 */
async function fetchImageAsBase64(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return { mimeType: contentType, base64 };
  } catch (err) {
    console.error('Error fetching image:', url, err.message);
    return null;
  }
}

/**
 * Gemini API call using @google/genai SDK.
 */
async function callGemini(config, { systemPrompt, userPrompt, jsonMode = false, imageUrls = [] }) {
  const ai = getGenAIClient(config.apiKey);

  const parts = [{ text: userPrompt }];

  if (config.supportsVision && imageUrls?.length > 0) {
    for (const imageUrl of imageUrls) {
      console.log(`[Gemini] Fetching image: ${imageUrl}`);
      const imageData = await fetchImageAsBase64(imageUrl);
      if (imageData) {
        parts.push({
          inlineData: {
            mimeType: imageData.mimeType,
            data: imageData.base64,
          },
        });
      }
    }
  }

  const contents = [
    {
      role: 'user',
      parts,
    },
  ];

  const generationConfig = {
    temperature: config.temperature,
  };

  if (jsonMode && config.supportsJsonMode) {
    generationConfig.responseMimeType = 'application/json';
  }

  console.log(`[Gemini] Calling model: ${config.model}`);
  console.log(`[Gemini] System prompt (first 200 chars): ${systemPrompt.substring(0, 200)}...`);
  console.log(`[Gemini] User prompt (first 300 chars): ${userPrompt.substring(0, 300)}...`);
  console.log(`[Gemini] JSON mode: ${jsonMode}, Temperature: ${config.temperature}`);

  const response = await ai.models.generateContent({
    model: config.model,
    contents,
    systemInstruction: systemPrompt,
    config: generationConfig,
  });

  console.log('[Gemini] Raw response object keys:', Object.keys(response));
  console.log('[Gemini] response.text:', response.text);
  console.log('[Gemini] response.candidates:', JSON.stringify(response.candidates, null, 2));

  const text = response.text;

  if (!text) {
    console.error('[Gemini] No text found. Full response:', JSON.stringify(response, null, 2));
    throw new Error('No text in Gemini response');
  }

  console.log(`[Gemini] Response text (first 500 chars): ${text.substring(0, 500)}`);
  return text;
}

/**
 * Provider dispatch map.
 */
const PROVIDER_FUNCTIONS = {
  gemini: callGemini,
};

/**
 * Call the appropriate provider based on config.
 */
async function callProvider(config, params) {
  const providerFn = PROVIDER_FUNCTIONS[config.provider];

  if (!providerFn) {
    throw new Error(`Unknown provider: ${config.provider}`);
  }

  return providerFn(config, params);
}

module.exports = {
  callProvider,
  callGemini,
  fetchImageAsBase64,
};
