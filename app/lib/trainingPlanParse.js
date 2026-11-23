import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';
import { getAuthHeaders } from './supabase';

// Turns free text or a photo into a structured 7-day plan via
// server/index.js's /parse-training-plan — see that endpoint for the
// exact contract (canParse / week[7]). Exactly one of `text`/`base64`
// is ever sent at a time; the caller decides which.
export async function parseTrainingPlan({ text, base64, mediaType }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/parse-training-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ text, base64, mediaType }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.timeout ? 'timeout' : data.overloaded ? 'overloaded' : (data.error || 'error') };
    }
    return data; // { canParse: true, week } or { canParse: false, reason }
  } catch (e) {
    console.warn('parseTrainingPlan failed:', e.name, e.message);
    return { error: e.name === 'AbortError' ? 'timeout' : 'error' };
  } finally {
    clearTimeout(timeoutId);
  }
}
