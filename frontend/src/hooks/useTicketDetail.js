import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';

/**
 * Normalize a comment into the shape CommentsThread expects:
 * { author, text, created_at (ISO string or null) }.
 *
 * Handles three shapes:
 *  1. ClickUp API:  { comment_text, user: { username }, date (ms string) }
 *  2. Stored flat:  { author, text }  — may lack created_at
 *  3. Already normalized
 */
function normalizeComment(comment) {
  if (!comment) return comment;

  // ClickUp API format
  if (comment.comment_text !== undefined) {
    return {
      author: comment.user?.username || comment.user?.email || 'Unknown',
      text: comment.comment_text || '',
      created_at: comment.date
        ? new Date(Number(comment.date)).toISOString()
        : null,
    };
  }

  // Flat { author, text } — created_at may be missing
  return {
    author: comment.author || 'Unknown',
    text: comment.text || '',
    created_at: comment.created_at || null,
  };
}

/**
 * Normalize the ROTA user data (nested HolderDetails structure) into a rich
 * object that UserDetailsCard can render in full.
 */
function normalizeUserData(rawData) {
  if (!rawData) return null;

  // If already flat (e.g. future API change or custom structure), pass through
  if (rawData.name && !rawData.HolderDetails) return rawData;

  const holder = rawData.HolderDetails || {};
  const flags = rawData.flags || {};
  const bank = rawData.UserBankDetails || null;
  const nomineeDetails = rawData.nomineeDetails || {};
  const kycUpdates = rawData.kycUpdates || [];
  const onboardingStatus = rawData.OnboardingStatus || '';

  return {
    // Core identity
    name: holder.name || null,
    email: holder.email || null,
    phone: holder.phone || null,
    pan: holder.pan || null,
    can: holder.can || null,
    dob: holder.dob || null,

    // Account
    account_status: onboardingStatus === 'completed' ? 'active' : (onboardingStatus || 'active'),
    onboarding_status: onboardingStatus || null,
    current_step: rawData.CurrentStep || null,
    mfo_client_id: rawData.mfoClientId || null,
    journey_id: rawData.journeyId || null,
    created_at: rawData.createdAt || null,

    // Feature flags
    flags: {
      mfu_onboarded: flags.mfuOnboarded ?? false,
      rta_onboarded: flags.rtaOnboarded ?? false,
      nominee_update_pending: flags.nomineeUpdatePending ?? false,
    },

    // Bank details
    bank: bank ? {
      bank_name: bank.bankName || null,
      account_number: bank.accountNumber || null,
      account_holder: bank.accountHolderName || null,
      ifsc: bank.ifsc || null,
      verification_status: bank.verificationStatus || null,
    } : null,

    // Nominees
    nominees: (nomineeDetails.nominees || []).map(n => ({
      name: n.name || null,
      relation: n.relation || null,
      percentage: n.percentage ?? null,
      dob: n.dob || null,
      id_type: n.idType || null,
    })),

    // KYC timeline
    kyc_updates: kycUpdates.map(k => ({
      date: k.date || null,
      vendor: k.vendor || null,
      status: k.status || null,
    })),
  };
}

/**
 * Map the real backend response shape to the shape the components expect:
 *   user_details + clickup_context → context
 *   ai_analysis → ai_output
 */
function normalizeDetail(apiData) {
  const ud = apiData.user_details || {};
  const cc = apiData.clickup_context || {};
  const ai = apiData.ai_analysis || {};

  const res = apiData.resolution || null;

  return {
    id: apiData.id,
    clickup_ticket_id: apiData.clickup_ticket_id,
    title: apiData.title,
    description: apiData.description,
    status: apiData.status,
    created_at: apiData.created_at,
    updated_at: apiData.updated_at,
    resolution: res ? {
      qa_decision: res.qa_decision || null,
      final_actionable: res.final_actionable || null,
      was_edited: res.was_edited || false,
      resolved_at: res.resolved_at || null,
    } : null,
    context: {
      extracted_phone: ud.phone || null,
      user_details_available: ud.available || false,
      user_details: normalizeUserData(ud.data),
      screenshots: cc.screenshots || [],
      comments: (cc.comments || []).map(normalizeComment),
    },
    ai_output: {
      status: ai.status || 'pending',
      error: ai.error || null,
      problem_description: ai.problem_description || null,
      classification: ai.classification || null,
      confidence: ai.confidence || null,
      cause: ai.cause || null,
      matched_sop: ai.matched_sop || null,
      reasoning: ai.reasoning || null,
      actionable_steps: ai.actionable_steps != null
        ? (Array.isArray(ai.actionable_steps)
            ? ai.actionable_steps.join('\n')
            : String(ai.actionable_steps))
        : null,
      original_actionable: ai.original_actionable != null
        ? (Array.isArray(ai.original_actionable)
            ? ai.original_actionable.join('\n')
            : String(ai.original_actionable))
        : null,
    },
  };
}

export function useTicketDetail(ticketId) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reanalyzing, setReanalyzing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!ticketId) return;
    try {
      const res = await api.get(`/api/tickets/${ticketId}`);
      setDetail(normalizeDetail(res.data));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [ticketId]);

  useEffect(() => {
    if (!ticketId) {
      setDetail(null);
      return;
    }
    setLoading(true);
    setError(null);
    fetchDetail().finally(() => setLoading(false));
  }, [ticketId, fetchDetail]);

  const reanalyze = useCallback(async () => {
    if (!ticketId) return;
    setReanalyzing(true);
    try {
      await api.post(`/api/tickets/${ticketId}/analyze`);
      await fetchDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setReanalyzing(false);
    }
  }, [ticketId, fetchDetail]);

  return { detail, loading, error, reanalyze, reanalyzing, fetchDetail };
}
