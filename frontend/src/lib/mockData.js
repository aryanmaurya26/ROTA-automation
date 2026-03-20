export const mockTickets = [
  {
    id: 'ticket-001',
    clickup_ticket_id: 'ROTA-1042',
    title: 'User plan not updated after payment',
    status: 'pending',
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    classification: 'solvable',
    confidence: 'high',
  },
  {
    id: 'ticket-002',
    clickup_ticket_id: 'ROTA-1041',
    title: 'Refund request for cancelled subscription',
    status: 'pending',
    created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    classification: 'forward',
    confidence: 'medium',
  },
  {
    id: 'ticket-003',
    clickup_ticket_id: 'ROTA-1040',
    title: 'Account login blocked after password reset',
    status: 'pending',
    created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    classification: 'investigate',
    confidence: 'low',
  },
  {
    id: 'ticket-004',
    clickup_ticket_id: 'ROTA-1039',
    title: 'Config update required for enterprise client',
    status: 'pending',
    created_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    classification: 'solvable',
    confidence: 'high',
  },
];

export const mockTicketDetail = {
  'ticket-001': {
    id: 'ticket-001',
    clickup_ticket_id: 'ROTA-1042',
    title: 'User plan not updated after payment',
    description: 'User Priya Sharma (phone: +91 98765 43210) completed payment on 15th March 2026 for the Premium plan. However, her account still shows Free plan. She has sent a screenshot of the payment confirmation. She has been unable to access premium features for 2 days now.',
    status: 'pending',
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    context: {
      extracted_phone: '+919876543210',
      user_details_available: true,
      user_details: {
        name: 'Priya Sharma',
        email: 'priya.sharma@email.com',
        phone: '+91 98765 43210',
        plan: 'free',
        account_status: 'active',
        created_at: '2025-01-15T10:00:00Z',
        last_login: '2026-03-17T08:30:00Z',
        payment_status: 'paid',
      },
      screenshots: [
        'https://placehold.co/800x600/e2e8f0/64748b?text=Payment+Receipt',
        'https://placehold.co/800x600/e2e8f0/64748b?text=Account+Dashboard',
      ],
      comments: [
        {
          author: 'Support Agent (Ravi)',
          text: 'User confirmed payment via UPI. Transaction ID: UPI202603151234. Amount: ₹999. Payment gateway shows success.',
          created_at: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
        },
        {
          author: 'Priya Sharma',
          text: 'I paid 2 days ago and still cannot access premium features. This is very frustrating. I have attached screenshot of the payment.',
          created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        },
      ],
    },
    ai_output: {
      classification: 'solvable',
      cause: 'Plan flag mismatch in database. Payment was processed successfully by the payment gateway but the subscription sync job failed to update plan_flag from "free" to "premium" in the user record.',
      matched_sop: 'SOP-01: Subscription Sync Fix',
      reasoning: 'Screenshot confirms payment receipt with valid transaction ID. Comments from support agent verify payment gateway success. User account shows free plan despite confirmed payment — classic plan_flag sync failure covered by SOP-01.',
      confidence: 'high',
      actionable_steps: `1. Fetch user record by phone number +919876543210 from admin panel.
2. Verify plan_flag value in DB — expected: "free" (confirmed mismatch).
3. Update plan_flag from "free" to "premium" in users table.
4. Trigger subscription sync job for user ID.
5. Verify plan update reflects on user dashboard (wait 2 min).
6. Post confirmation comment on ticket with new plan status.
7. Inform user via ticket: "Your plan has been updated to Premium. Please log out and log back in."`,
      original_actionable: `1. Fetch user record by phone number +919876543210 from admin panel.
2. Verify plan_flag value in DB — expected: "free" (confirmed mismatch).
3. Update plan_flag from "free" to "premium" in users table.
4. Trigger subscription sync job for user ID.
5. Verify plan update reflects on user dashboard (wait 2 min).
6. Post confirmation comment on ticket with new plan status.
7. Inform user via ticket: "Your plan has been updated to Premium. Please log out and log back in."`,
    },
  },
  'ticket-002': {
    id: 'ticket-002',
    clickup_ticket_id: 'ROTA-1041',
    title: 'Refund request for cancelled subscription',
    description: 'User Arjun Mehta (phone: +91 87654 32109) cancelled subscription on 14th March 2026, within the 7-day window. Requesting full refund of ₹999.',
    status: 'pending',
    created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    context: {
      extracted_phone: '+918765432109',
      user_details_available: true,
      user_details: {
        name: 'Arjun Mehta',
        email: 'arjun.mehta@email.com',
        phone: '+91 87654 32109',
        plan: 'premium',
        account_status: 'cancelled',
        created_at: '2026-03-08T10:00:00Z',
        last_login: '2026-03-14T15:00:00Z',
        payment_status: 'refund_pending',
      },
      screenshots: [
        'https://placehold.co/800x600/e2e8f0/64748b?text=Cancellation+Confirmation',
      ],
      comments: [
        {
          author: 'Support Agent (Sneha)',
          text: 'Verified cancellation within 7-day window. Eligible for refund. Forwarding to finance team.',
          created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        },
      ],
    },
    ai_output: {
      classification: 'forward',
      cause: 'User cancelled subscription within the 7-day refund eligibility window. Refund processing requires finance team authorization.',
      matched_sop: 'SOP-02: Refund Processing',
      reasoning: 'Purchase date (March 8) and cancellation date (March 14) confirm eligibility within 7-day policy. This requires finance team action to initiate refund via payment gateway admin.',
      confidence: 'medium',
      actionable_steps: `Forward to: Finance Team (POC: finance-ops@company.com)

Reason: Refund request within eligible 7-day window.

Context for Finance Team:
- User: Arjun Mehta (+91 87654 32109)
- Purchase Date: 2026-03-08
- Cancellation Date: 2026-03-14
- Amount: ₹999
- Payment Status: Confirmed

Steps Finance Team should follow:
1. Verify purchase date and refund eligibility in payment gateway.
2. Initiate refund via payment gateway admin panel.
3. Update refund_status in DB to "processing".
4. Notify user with refund reference number and expected timeline (3-5 business days).`,
      original_actionable: `Forward to: Finance Team (POC: finance-ops@company.com)

Reason: Refund request within eligible 7-day window.

Context for Finance Team:
- User: Arjun Mehta (+91 87654 32109)
- Purchase Date: 2026-03-08
- Cancellation Date: 2026-03-14
- Amount: ₹999
- Payment Status: Confirmed

Steps Finance Team should follow:
1. Verify purchase date and refund eligibility in payment gateway.
2. Initiate refund via payment gateway admin panel.
3. Update refund_status in DB to "processing".
4. Notify user with refund reference number and expected timeline (3-5 business days).`,
    },
  },
  'ticket-003': {
    id: 'ticket-003',
    clickup_ticket_id: 'ROTA-1040',
    title: 'Account login blocked after password reset',
    description: 'User Kavya Reddy cannot log in after resetting password. Getting "Account suspended" error. Phone: +91 76543 21098.',
    status: 'pending',
    created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    context: {
      extracted_phone: '+917654321098',
      user_details_available: false,
      user_details: null,
      screenshots: [
        'https://placehold.co/800x600/e2e8f0/64748b?text=Login+Error+Screen',
      ],
      comments: [
        {
          author: 'Support Agent (Deepak)',
          text: 'User reports "Account suspended" error after password reset. No fraud flags in initial check. Root cause unclear.',
          created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        },
      ],
    },
    ai_output: {
      classification: 'investigate',
      cause: 'Unclear — account suspension triggered after password reset flow. Could be automated fraud detection, account_status flag error, or a bug in the password reset flow.',
      matched_sop: null,
      reasoning: 'No SOP directly covers post-password-reset suspensions. User details unavailable for DB verification. Need to investigate account_status flag, auth logs, and whether fraud detection was triggered.',
      confidence: 'low',
      actionable_steps: `Debugging steps to investigate root cause:

1. Fetch user record by phone +917654321098 from admin panel.
2. Check account_status field — is it "suspended" or "active"?
3. If suspended: check suspension_reason field and suspension_timestamp.
4. Review auth logs for the password reset event timestamp.
5. Check fraud_score or fraud_flags table for this user.
6. Check if any automated job triggered suspension (e.g., suspicious IP, too many reset attempts).
7. If no fraud evidence: manually set account_status to "active" and test login.
8. If fraud flags present: escalate to Security team before restoring access.
9. Document root cause in ticket for future SOP creation.`,
      original_actionable: `Debugging steps to investigate root cause:

1. Fetch user record by phone +917654321098 from admin panel.
2. Check account_status field — is it "suspended" or "active"?
3. If suspended: check suspension_reason field and suspension_timestamp.
4. Review auth logs for the password reset event timestamp.
5. Check fraud_score or fraud_flags table for this user.
6. Check if any automated job triggered suspension (e.g., suspicious IP, too many reset attempts).
7. If no fraud evidence: manually set account_status to "active" and test login.
8. If fraud flags present: escalate to Security team before restoring access.
9. Document root cause in ticket for future SOP creation.`,
    },
  },
  'ticket-004': {
    id: 'ticket-004',
    clickup_ticket_id: 'ROTA-1039',
    title: 'Config update required for enterprise client',
    description: 'Enterprise client TechCorp (account ID: ENT-0291) needs their rate limits updated from 1000 to 5000 requests/hour as per their new contract. Contact: Rajesh Kumar, +91 65432 10987.',
    status: 'pending',
    created_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    context: {
      extracted_phone: '+916543210987',
      user_details_available: true,
      user_details: {
        name: 'Rajesh Kumar',
        email: 'rajesh@techcorp.in',
        phone: '+91 65432 10987',
        plan: 'enterprise',
        account_status: 'active',
        created_at: '2024-06-01T10:00:00Z',
        last_login: '2026-03-18T09:00:00Z',
        payment_status: 'paid',
      },
      screenshots: [],
      comments: [
        {
          author: 'Account Manager (Pooja)',
          text: 'Contract upgrade confirmed. New contract signed on 2026-03-17. Rate limit upgrade authorized.',
          created_at: new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString(),
        },
      ],
    },
    ai_output: {
      classification: 'solvable',
      cause: 'Enterprise contract upgrade requires manual config update in system. Rate limit needs to be updated from 1000 to 5000 requests/hour as per new contract terms.',
      matched_sop: 'SOP-04: Config Update',
      reasoning: 'Account manager confirmed contract upgrade. User is on enterprise plan with active account. Standard config update procedure applies.',
      confidence: 'high',
      actionable_steps: `1. Access admin panel → Enterprise Accounts → ENT-0291.
2. Navigate to Rate Limits configuration.
3. Update requests_per_hour from 1000 to 5000.
4. Set effective_date to 2026-03-17 (contract date).
5. Save configuration and trigger cache refresh.
6. Verify new limits are applied via API test call.
7. Notify Rajesh Kumar (rajesh@techcorp.in) that config update is complete.
8. Attach updated contract reference in ticket notes.`,
      original_actionable: `1. Access admin panel → Enterprise Accounts → ENT-0291.
2. Navigate to Rate Limits configuration.
3. Update requests_per_hour from 1000 to 5000.
4. Set effective_date to 2026-03-17 (contract date).
5. Save configuration and trigger cache refresh.
6. Verify new limits are applied via API test call.
7. Notify Rajesh Kumar (rajesh@techcorp.in) that config update is complete.
8. Attach updated contract reference in ticket notes.`,
    },
  },
};
