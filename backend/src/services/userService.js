const SC_INVESTMENTS_API_URL = process.env.SC_INVESTMENTS_API_URL || 'https://investments-api.stag.smallcase.com';

/**
 * Fetch a user's MF journey details from the smallcase investments platform.
 * Endpoint: GET /internal/mf/user/:userId/journey/:journeyId
 *
 * @param {string} userId
 * @param {string} journeyId
 * @returns {Promise<object>} raw journey/user object
 */
async function fetchUserJourney(userId, journeyId) {
  if (!userId || !journeyId) {
    throw new Error('userId and journeyId are required to fetch user details');
  }

  const url = `${SC_INVESTMENTS_API_URL}/internal/mf/user/${encodeURIComponent(userId)}/journey/${encodeURIComponent(journeyId)}`;

  const headers = {
    'Content-Type': 'application/json',
    'x-client-id': process.env.SC_CLIENT_ID || 'sb-api',
    'x-client-secret': process.env.SC_CLIENT_SECRET || 'a2396443d1as5f4435aa80abd03ff0e4',
  };

  // Include internal API key if configured
  if (process.env.SC_INVESTMENTS_API_KEY) {
    headers['x-api-key'] = process.env.SC_INVESTMENTS_API_KEY;
  }

  const res = await fetch(url, { method: 'GET', headers });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`User journey API ${res.status}: ${body}`);
  }

  const json = await res.json();

  // Response shape: { success: true, data: { data: { ...userObject } } }
  return json?.data?.data ?? json?.data ?? json;
}

module.exports = { fetchUserJourney };
