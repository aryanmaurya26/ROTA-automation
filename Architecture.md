# ROTA QA Automation System — Design Document

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Tech Stack](#3-tech-stack)
4. [Data Storage (JSON Files)](#4-data-storage-json-files)
5. [n8n Pipeline Design](#5-n8n-pipeline-design)
6. [Backend API (Node/Express)](#6-backend-api-nodeexpress)
7. [Frontend Dashboard (React)](#7-frontend-dashboard-react)
8. [AI Prompt Design (Gemini)](#8-ai-prompt-design-gemini)
9. [ClickUp Integration](#9-clickup-integration)
10. [Redash Integration](#10-redash-integration)
11. [Data Flow Diagrams](#11-data-flow-diagrams)
12. [Environment Variables](#12-environment-variables)
13. [Project Structure](#13-project-structure)
14. [Implementation Order](#14-implementation-order)

---

## 1. Project Overview

### Problem Statement
QA teams manually process ROTA tickets (raised by support/CX teams for user requests that cannot be resolved via normal flow). This involves reading ticket details, comments, screenshots, cross-referencing SOPs, and generating actionable steps — a slow and repetitive process.

### Solution
An AI-powered automation pipeline that:
- Triggers automatically when a tag is added to a ClickUp ROTA ticket
- Fetches all ticket context (description, comments, screenshots, user details via Redash)
- Uses Gemini 1.5 Flash (vision-enabled) to analyze the ticket against embedded SOPs and historical resolved tickets
- Presents a structured AI-generated actionable plan on a QA dashboard
- Allows QA to approve / edit / reject the actionable
- Posts the final approved actionable as a comment on the ClickUp ticket
- Stores all resolved tickets for future AI reference (feedback loop)

### Key Design Principles
- SOPs are embedded directly in the Gemini system prompt (5–6 SOPs, no retrieval needed)
- User details fetched via Redash parameterized query using phone number as identifier
- Two-step Gemini call: classify SOP category first, then fetch relevant history, then full analysis
- AI output must include cause, reasoning, and confidence — not just steps
- QA edits are tracked separately from AI original output for feedback loop

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        TRIGGER                                  │
│         Support team adds tag on ClickUp ROTA ticket            │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                     n8n WORKFLOW 1 (Inbound)                    │
│                                                                 │
│  1. ClickUp webhook fires                                       │
│  2. Fetch ticket details + comments + screenshot URLs           │
│  3. Extract phone number via regex                              │
│  4. Fetch user details from Redash (3-step API call)            │
│  5. Gemini Step 1 → classify SOP category                       │
│  6. JSON files → fetch top 3 resolved tickets (same SOP category)│
│  7. Gemini Step 2 → full analysis with history + SOPs + context │
│  8. POST structured output → Express /api/tickets/inbound       │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│               Node.js / Express Backend                         │
│                                                                 │
│  - Receives AI output from n8n                                  │
│  - Writes to JSON files (tickets, ticket_context, ai_output)    │
│  - Serves REST API to React frontend                            │
│  - Triggers n8n Workflow 2 on QA post action                    │
└────────────┬──────────────────────────┬────────────────────────┘
             │                          │
             ▼                          ▼
┌────────────────────┐      ┌───────────────────────┐
│   JSON File Store  │      │    React Dashboard    │
│   (backend/data/)  │      │                       │
│  - tickets.json    │      │  - Ticket queue       │
│  - ticket_context  │◄────►│  - Ticket detail view │
│  - ai_output.json  │      │  - AI output panel    │
│  - resolved_tickets│      │  - Approve/Edit/Reject│
└────────────────────┘      └───────────┬───────────┘
                                        │ QA clicks "Post"
                                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                    n8n WORKFLOW 2 (Outbound)                    │
│                                                                 │
│  1. Webhook from Express                                        │
│  2. Format actionable as comment text                           │
│  3. POST comment to ClickUp ticket via API                      │
│  4. Update ticket status in JSON files → resolved               │
│  5. Insert into resolved_tickets table                          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend | React.js | Team familiarity |
| Frontend hosting | Vercel / Netlify | Free, deploys from GitHub |
| Backend | Node.js + Express | Team familiarity |
| Backend hosting | Railway or Render | Free tier, GitHub deploy |
| Data Storage | JSON Files (local) | Simple, no external DB dependency |
| Orchestration | n8n | Visual pipeline, native ClickUp nodes |
| AI Model | Gemini 1.5 Flash | Free tier, vision support, large context window |
| Ticket system | ClickUp API | Where ROTA tickets live |
| User data | Redash Cloud API | Prod user details via parameterized query |

---

## 4. Data Storage (JSON Files)

Data is stored in local JSON files under `backend/data/`. Each "table" is a JSON array in its own file. Files are auto-created on first access.

### 4.1 `tickets.json`
```json
[
  {
    "id": "uuid",
    "clickup_ticket_id": "string (unique)",
    "title": "string",
    "description": "string",
    "status": "pending | approved | edited | rejected",
    "created_at": "ISO timestamp",
    "updated_at": "ISO timestamp"
  }
]
```

### 4.2 `ticket_context.json`
```json
[
  {
    "id": "uuid",
    "ticket_id": "uuid (references tickets.id)",
    "extracted_phone": "string | null",
    "user_details_available": "boolean",
    "user_details": { "name": "...", "email": "...", "phone": "...", "plan": "...", ... },
    "screenshots": ["url1", "url2"],
    "comments": [{ "author": "...", "text": "...", "created_at": "..." }],
    "created_at": "ISO timestamp"
  }
]
```

### 4.3 `ai_output.json`
```json
[
  {
    "id": "uuid",
    "ticket_id": "uuid (references tickets.id)",
    "classification": "solvable | forward | investigate",
    "cause": "string | null",
    "matched_sop": "string | null",
    "reasoning": "string | null",
    "confidence": "high | medium | low",
    "actionable_steps": "string",
    "original_actionable": "string (never modified after insert)",
    "created_at": "ISO timestamp"
  }
]
```

### 4.4 `resolved_tickets.json`
```json
[
  {
    "id": "uuid",
    "ticket_id": "uuid (references tickets.id)",
    "clickup_ticket_id": "string",
    "sop_category": "string (for history retrieval)",
    "ai_actionable": "string | null (original AI output)",
    "final_actionable": "string | null (what QA posted)",
    "was_edited": "boolean",
    "qa_decision": "approved | edited | rejected",
    "resolved_at": "ISO timestamp"
  }
]
```

### 4.5 Realtime Updates
Since we're using local JSON files, there's no built-in realtime. The React dashboard polls `GET /api/tickets` at an interval (e.g. every 5 seconds) to refresh the queue. Alternatively, implement SSE or WebSockets in Express if needed.

---

## 5. n8n Pipeline Design

### 5.1 Workflow 1 — Inbound (ClickUp → Dashboard)

**Trigger:** ClickUp webhook on tag added event

**Nodes in order:**

```
Node 1: ClickUp Trigger
  - Event: Tag added to task
  - Output: task_id, task data

Node 2: ClickUp — Get Task Details
  - Fetch: title, description, assignees, custom fields
  - Fetch: attachments (screenshot URLs)
  - Fetch: comments list

Node 3: Code Node — Extract Phone Number
  - Input: task description + comments (concatenated)
  - Logic: regex match for phone number pattern
    /(\+?\d[\d\s\-]{8,14}\d)/g
  - Output: extracted_phone (string) or null
  - If null: set user_details_available = false, continue pipeline

Node 4: HTTP Request — Redash Step 1 (POST query)
  - Only runs if extracted_phone is not null
  - URL: https://{redash-instance}/api/queries/{query_id}/results
  - Method: POST
  - Headers: { "Authorization": "Key {REDASH_API_KEY}" }
  - Body: { "parameters": { "phone_number": "{{extracted_phone}}" } }
  - Output: job_id

Node 5: Wait Node
  - Duration: 2 seconds (allow Redash to process)

Node 6: HTTP Request — Redash Step 2 (GET job status)
  - URL: https://{redash-instance}/api/jobs/{{job_id}}
  - Method: GET
  - Output: query_result_id (when status = success)

Node 7: HTTP Request — Redash Step 3 (GET results)
  - URL: https://{redash-instance}/api/query_results/{{query_result_id}}
  - Method: GET
  - Output: user_details JSONB

Node 8: HTTP Request — Gemini Step 1 (SOP Classification)
  - URL: https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent
  - Method: POST
  - Headers: { "x-goog-api-key": "{GEMINI_API_KEY}" }
  - Body: see Section 8.1
  - Output: sop_category (string)

Node 9: HTTP Request — Express Fetch History
  - URL: https://{express-server}/api/resolved-tickets?sop_category={{sop_category}}&limit=3
  - Method: GET
  - Output: array of resolved ticket objects

Node 10: HTTP Request — Gemini Step 2 (Full Analysis)
  - URL: https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent
  - Method: POST
  - Body: see Section 8.2 (includes screenshots as vision input)
  - Output: structured JSON { classification, cause, matched_sop, reasoning, confidence, actionable_steps }

Node 11: HTTP Request — Express Inbound
  - URL: https://{express-server}/api/tickets/inbound
  - Method: POST
  - Body: {
      clickup_ticket_id,
      title,
      description,
      comments,
      screenshots,
      extracted_phone,
      user_details,
      user_details_available,
      ai_output: { classification, cause, matched_sop, reasoning, confidence, actionable_steps }
    }
```

---

### 5.2 Workflow 2 — Outbound (Dashboard → ClickUp)

**Trigger:** Webhook call from Express `/api/tickets/:id/post`

**Nodes in order:**

```
Node 1: Webhook Trigger
  - Receives: { clickup_ticket_id, final_actionable, ticket_id, qa_decision, was_edited }

Node 2: ClickUp — Create Comment
  - Task ID: {{clickup_ticket_id}}
  - Comment text: {{final_actionable}}

Node 3: (Optional) Update ticket status
  - Note: The Express /api/tickets/:id/post endpoint already updates
    ticket status and inserts into resolved_tickets before calling
    this webhook, so n8n only needs to post the ClickUp comment.
```

---

## 6. Backend API (Node/Express)

### 6.1 Project Setup
```
/backend
  /src
    /routes
      tickets.js
    /controllers
      ticketsController.js
    /lib
      db.js            ← JSON file read/write helpers
  /data
    tickets.json       ← auto-created
    ticket_context.json
    ai_output.json
    resolved_tickets.json
  index.js
  .env
  package.json
```

### 6.2 JSON File DB (`/src/lib/db.js`)
```javascript
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../../data');

function readTable(table) { /* reads backend/data/{table}.json */ }
function writeTable(table, data) { /* writes to backend/data/{table}.json */ }
function generateId() { return uuidv4(); }
function now() { return new Date().toISOString(); }

module.exports = { readTable, writeTable, generateId, now };
```

### 6.3 API Endpoints

#### `POST /api/tickets/inbound`
Called by n8n after AI processing. Writes all data to JSON files.

```javascript
// Body shape:
{
  clickup_ticket_id: string,
  title: string,
  description: string,
  comments: array,
  screenshots: string[],
  extracted_phone: string | null,
  user_details: object | null,
  user_details_available: boolean,
  ai_output: {
    classification: string,
    cause: string,
    matched_sop: string,
    reasoning: string,
    confidence: string,
    actionable_steps: string
  }
}

// Logic:
// 1. Generate UUID, push to tickets.json → get ticket.id
// 2. Push to ticket_context.json with ticket.id
// 3. Push to ai_output.json with ticket.id
//    set original_actionable = actionable_steps (never update this field)
// 4. Return 200 { success: true, ticket_id }
```

#### `GET /api/tickets`
Returns all pending tickets for the queue view.

```javascript
// Logic: Read tickets.json, filter status='pending', sort by created_at DESC
//        Join with ai_output.json to get classification + confidence

// Response shape:
[{
  id, clickup_ticket_id, title, status, created_at,
  classification, confidence
}]
```

#### `GET /api/tickets/:id`
Returns full ticket detail for the right panel.

```javascript
// Logic: Find ticket by id in tickets.json, join with ticket_context.json and ai_output.json

// Response shape:
{
  id, clickup_ticket_id, title, description, status, created_at,
  context: {
    extracted_phone, user_details_available, user_details,
    screenshots, comments
  },
  ai_output: {
    classification, cause, matched_sop, reasoning,
    confidence, actionable_steps, original_actionable
  }
}
```

#### `POST /api/tickets/:id/post`
Called when QA clicks Approve/Post. Triggers n8n Workflow 2.

```javascript
// Body shape:
{
  final_actionable: string,   // edited or original actionable text
  qa_decision: string,        // approved | edited | rejected
  was_edited: boolean
}

// Logic:
// 1. Read ticket + ai_output from JSON files to get sop_category, clickup_ticket_id etc.
// 2. Update ticket status in tickets.json, push to resolved_tickets.json
// 3. POST to n8n Workflow 2 webhook (n8n posts ClickUp comment)
// 4. Return 200 { success: true }
```

#### `POST /api/tickets/:id/reject`
Called when QA rejects without posting.

```javascript
// Logic:
// 1. Update ticket in tickets.json: status = 'rejected', updated_at = now()
// 2. Push to resolved_tickets.json with qa_decision = 'rejected', final_actionable = null
// 3. Return 200 { success: true }
```

---

## 7. Frontend Dashboard (React)

### 7.1 Project Setup
```
/frontend
  /src
    /components
      TicketQueue.jsx       ← left panel, list of pending tickets
      TicketDetail.jsx      ← right panel, full ticket info
      AIOutputPanel.jsx     ← classification, cause, reasoning, confidence
      ActionableEditor.jsx  ← editable textarea + action buttons
      UserDetailsCard.jsx   ← user info from Redash
      ScreenshotGallery.jsx ← image viewer for attachments
      CommentsThread.jsx    ← ClickUp comments display
      StatusBadge.jsx       ← reusable classification/confidence badge
    /hooks
      useTickets.js         ← fetch all pending tickets + realtime sub
      useTicketDetail.js    ← fetch single ticket detail
    /lib
      api.js                ← axios instance pointing to Express
      (no supabase client — use polling or optional SSE)
    /pages
      Dashboard.jsx         ← main layout, left + right panel
    App.jsx
    index.js
  .env
```

### 7.2 Dashboard Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  ROTA QA Dashboard                           [pending: 4]       │
├──────────────────────┬──────────────────────────────────────────┤
│                      │                                          │
│   TICKET QUEUE       │   TICKET DETAIL                          │
│                      │                                          │
│  ┌────────────────┐  │  ┌────────────────────────────────────┐ │
│  │ ROTA-1042      │  │  │ Title: User plan not updated       │ │
│  │ User plan...   │  │  │ ID: ROTA-1042  Created: 2h ago     │ │
│  │ [Solvable][Hi] │  │  └────────────────────────────────────┘ │
│  └────────────────┘  │                                          │
│  ┌────────────────┐  │  ── USER DETAILS ──────────────────────  │
│  │ ROTA-1041      │  │  Name / Phone / Plan / Account Status    │
│  │ Refund requ... │  │                                          │
│  │ [Forward][Med] │  │  ── SCREENSHOTS ────────────────────────  │
│  └────────────────┘  │  [img] [img] [img]                       │
│  ┌────────────────┐  │                                          │
│  │ ROTA-1040      │  │  ── COMMENTS ───────────────────────────  │
│  │ Config issue.. │  │  Support: "User says..."                 │
│  │ [Investigate]  │  │  Product: "Checked, issue is..."         │
│  └────────────────┘  │                                          │
│                      │  ── AI ANALYSIS ────────────────────────  │
│                      │  Classification: Solvable                │
│                      │  Confidence: High                        │
│                      │  Cause: Plan flag mismatch in DB         │
│                      │  Matched SOP: SOP-03 Sub Sync Fix        │
│                      │  Reasoning: Screenshot shows free plan   │
│                      │  but payment confirmed in comments       │
│                      │                                          │
│                      │  ── ACTIONABLE (editable) ──────────────  │
│                      │  ┌──────────────────────────────────┐   │
│                      │  │ 1. Fetch user record by phone    │   │
│                      │  │ 2. Update plan_flag to premium   │   │
│                      │  │ 3. Trigger sync job              │   │
│                      │  │ 4. Confirm with user             │   │
│                      │  └──────────────────────────────────┘   │
│                      │  [Approve & Post] [Edit & Post] [Reject] │
└──────────────────────┴──────────────────────────────────────────┘
```

### 7.3 Key Component Details

#### `TicketQueue.jsx`
```javascript
// - Fetches GET /api/tickets on mount
// - Polls GET /api/tickets every 5-10 seconds (or uses optional SSE/WebSocket)
// - Each ticket card shows: ID, title, classification badge, confidence badge
// - Clicking a ticket sets selectedTicketId in parent state
// - Highlights active ticket
```

#### `ActionableEditor.jsx`
```javascript
// - Receives ai_output.actionable_steps as initial value
// - Renders as a <textarea> (editable)
// - Tracks if content has been modified (was_edited flag)
// - "Approve & Post" button:
//     → POST /api/tickets/:id/post with { final_actionable, qa_decision: 'approved', was_edited: false }
// - "Edit & Post" button (active when text is modified):
//     → POST /api/tickets/:id/post with { final_actionable, qa_decision: 'edited', was_edited: true }
// - "Reject" button:
//     → POST /api/tickets/:id/reject
// - After any action: remove ticket from queue, show success toast
```

#### `useTickets.js` (Polling Hook)
```javascript
// On mount: fetch all pending tickets from Express API
// Set up polling interval (e.g. every 5 seconds):
useEffect(() => {
  fetchTickets();
  const interval = setInterval(fetchTickets, 5000);
  return () => clearInterval(interval);
}, []);
```

### 7.4 State Shape
```javascript
{
  tickets: [],          // all pending tickets (queue)
  selectedTicketId: null,
  ticketDetail: null,   // full detail of selected ticket
  loading: false,
  posting: false        // true while POST /post is in flight
}
```

---

## 8. AI Prompt Design (Gemini)

### 8.1 Gemini Step 1 — SOP Classification Prompt

**Purpose:** Classify which SOP category the ticket belongs to before fetching history.

```
SYSTEM:
You are a classification assistant. Given a support ticket description and comments,
identify which SOP category it belongs to from the list below.
Respond with ONLY the SOP category name, nothing else.

Available SOP categories:
- Subscription Sync Fix
- Refund Processing
- Account Access Restore
- Config Update
- Forward to Engineering
- Unknown / Investigate

USER:
TICKET TITLE: {{title}}
DESCRIPTION: {{description}}
COMMENTS: {{comments_as_text}}
```

---

### 8.2 Gemini Step 2 — Full Analysis Prompt

**Purpose:** Full structured analysis with SOPs, history, user context, and screenshots.

**Note:** Pass screenshots as vision inputs in the Gemini multimodal content array alongside the text prompt.

```
SYSTEM:
You are a QA automation assistant for a SaaS support team.
You will be given a ROTA support ticket (including screenshots), user details,
standard operating procedures (SOPs), and examples of previously resolved similar tickets.

Your job is to analyze the ticket and respond ONLY with a valid JSON object.
No preamble, no explanation outside the JSON.

=== STANDARD OPERATING PROCEDURES ===

[SOP-01: Subscription Sync Fix]
Trigger: User paid but plan not updated.
Steps:
1. Fetch user record by phone number from admin panel.
2. Check plan_flag value in DB.
3. If plan_flag = free and payment confirmed, update plan_flag to premium.
4. Trigger subscription sync job.
5. Verify change and inform user via ticket comment.

[SOP-02: Refund Processing]
Trigger: User requests refund within eligible window.
Steps:
1. Verify purchase date and refund eligibility.
2. Check refund policy (within 7 days).
3. Initiate refund via payment gateway admin.
4. Update refund_status in DB.
5. Notify user with refund reference number.

[SOP-03: Account Access Restore]
...add remaining SOPs here...

=== RESPONSE FORMAT ===
Respond ONLY with this exact JSON structure:
{
  "classification": "solvable | forward | investigate",
  "cause": "clear explanation of what went wrong and why",
  "matched_sop": "exact SOP title or null if none matched",
  "reasoning": "why this SOP was selected over others, or why no SOP matched",
  "confidence": "high | medium | low",
  "actionable_steps": "full formatted text of steps to post as ClickUp comment"
}

If classification is forward: set actionable_steps to which team/POC to forward to and why.
If classification is investigate: set actionable_steps to debugging steps to find the root cause.

USER:
TICKET TITLE: {{title}}
DESCRIPTION: {{description}}
USER DETAILS: {{user_details_json}}
COMMENTS: {{comments_as_text}}

SIMILAR RESOLVED TICKETS (same SOP category, for reference):
{{resolved_tickets_formatted}}

[screenshots passed as vision content array]
```

---

### 8.3 n8n Gemini API Request Body (Step 2)

```json
{
  "contents": [
    {
      "role": "user",
      "parts": [
        { "text": "{{full_prompt_text}}" },
        {
          "inline_data": {
            "mime_type": "image/jpeg",
            "data": "{{base64_screenshot_1}}"
          }
        }
      ]
    }
  ],
  "systemInstruction": {
    "parts": [{ "text": "{{system_prompt}}" }]
  },
  "generationConfig": {
    "temperature": 0.2,
    "responseMimeType": "application/json"
  }
}
```

**Note:** `temperature: 0.2` keeps outputs deterministic and consistent. `responseMimeType: application/json` enforces JSON-only output from Gemini.

---

## 9. ClickUp Integration

### 9.1 Webhook Setup
- In ClickUp, create a webhook on the space/list where ROTA tickets live
- Event: `taskTagUpdated`
- Payload will include `task_id` and the tag that was added
- In n8n, filter to only proceed if the specific QA tag was added (e.g. tag name = `rota-ai-review`)

### 9.2 Fetching Task Details
```
GET https://api.clickup.com/api/v2/task/{task_id}
Headers: { "Authorization": "{CLICKUP_API_KEY}" }

GET https://api.clickup.com/api/v2/task/{task_id}/comment
Headers: { "Authorization": "{CLICKUP_API_KEY}" }
```

### 9.3 Posting Comment (Workflow 2)
```
POST https://api.clickup.com/api/v2/task/{task_id}/comment
Headers: {
  "Authorization": "{CLICKUP_API_KEY}",
  "Content-Type": "application/json"
}
Body: {
  "comment_text": "{{final_actionable}}",
  "notify_all": false
}
```

---

## 10. Redash Integration

### 10.1 Parameterized Query Setup
In Redash, create a query that accepts `phone_number` as a parameter:
```sql
SELECT
  id, name, email, phone, plan, account_status,
  created_at, last_login, payment_status
FROM users
WHERE phone = '{{ phone_number }}'
LIMIT 1;
```

### 10.2 Three-Step API Flow in n8n

**Step 1 — Trigger query execution:**
```
POST https://{redash-instance}/api/queries/{query_id}/results
Headers: { "Authorization": "Key {REDASH_API_KEY}" }
Body: { "parameters": { "phone_number": "{{extracted_phone}}" } }
Response: { "job": { "id": "job_id", "status": 1 } }
```

**Step 2 — Poll job status (after 2s wait):**
```
GET https://{redash-instance}/api/jobs/{job_id}
Response: { "job": { "status": 3, "query_result_id": 42 } }
-- status 3 = success
```

**Step 3 — Fetch results:**
```
GET https://{redash-instance}/api/query_results/{query_result_id}
Response: { "query_result": { "data": { "rows": [ {...user...} ] } } }
```

### 10.3 Phone Number Extraction Regex (n8n Code Node)
```javascript
const text = `${ticket.description} ${comments.map(c => c.comment_text).join(' ')}`;
const match = text.match(/(\+?\d[\d\s\-]{8,14}\d)/);
const extracted_phone = match ? match[0].replace(/[\s\-]/g, '') : null;
return { extracted_phone };
```

---

## 11. Data Flow Diagrams

### 11.1 Happy Path (Solvable Ticket)
```
Tag added → n8n triggers
         → phone extracted ✓
         → Redash returns user details ✓
         → Gemini Step 1: "Subscription Sync Fix"
         → JSON files: 3 past resolved tickets found
         → Gemini Step 2: classification=solvable, confidence=high
         → Express writes to JSON files
         → React dashboard shows ticket in queue
         → QA reviews, clicks "Approve & Post"
         → Express triggers n8n Workflow 2
         → ClickUp comment posted
         → resolved_tickets row inserted
         → Ticket removed from queue
```

### 11.2 Phone Not Found Path
```
Tag added → n8n triggers
         → phone extraction fails (null)
         → user_details_available = false
         → Gemini proceeds without user details
         → Dashboard shows warning: "User details unavailable"
         → QA can still review and post
```

### 11.3 Investigate Path
```
Gemini Step 2: classification=investigate
→ actionable_steps contains debugging steps
→ Dashboard shows "Investigate" badge (amber)
→ QA reviews debugging steps, may edit
→ Posts to ClickUp as debugging plan
```

---

## 12. Environment Variables

### Backend `.env`
```
PORT=3001
# Optional: custom directory for JSON data files (default: backend/data)
# DATA_DIR=/path/to/data
N8N_WORKFLOW2_WEBHOOK=https://your-n8n.com/webhook/outbound
```

### Frontend `.env`
```
REACT_APP_API_URL=https://your-express-server.com
```

### n8n Credentials (stored in n8n credential store)
```
CLICKUP_API_KEY
GEMINI_API_KEY
REDASH_API_KEY
REDASH_INSTANCE_URL
REDASH_QUERY_ID
EXPRESS_INBOUND_URL
```

---

## 13. Project Structure

```
/rota-qa-automation
  /backend
    /src
      /routes
        tickets.js
      /controllers
        ticketsController.js
      /lib
        db.js                 ← JSON file read/write helpers
    /data
      tickets.json            ← auto-created on first write
      ticket_context.json
      ai_output.json
      resolved_tickets.json
    index.js
    package.json
    .env

  /frontend
    /src
      /components
        TicketQueue.jsx
        TicketDetail.jsx
        AIOutputPanel.jsx
        ActionableEditor.jsx
        UserDetailsCard.jsx
        ScreenshotGallery.jsx
        CommentsThread.jsx
        StatusBadge.jsx
      /hooks
        useTickets.js
        useTicketDetail.js
      /lib
        api.js
      /pages
        Dashboard.jsx
      App.jsx
      index.js
    package.json
    .env

  /n8n-exports
    workflow1-inbound.json    ← exported n8n workflow JSON
    workflow2-outbound.json   ← exported n8n workflow JSON

  /docs
    DESIGN.md                 ← this file
```

---

## 14. Implementation Order

Follow this order to avoid blockers:

### Phase 1 — Foundation
1. Set up Express project → install deps → create db.js (JSON file helpers) → stub all 5 routes
2. Test that JSON files are created in backend/data/ on first API call

### Phase 2 — Pipeline
3. Set up n8n → create ClickUp credential + Gemini HTTP credential
4. Build n8n Workflow 1 node by node → test with a real ClickUp ticket
5. Verify data lands in backend/data/*.json via Express `/api/tickets/inbound`

### Phase 3 — Frontend
6. Create React app → install axios
7. Build `useTickets` hook (with polling) → `TicketQueue` component → verify queue populates
8. Build `TicketDetail` + `AIOutputPanel` + `UserDetailsCard` + `ScreenshotGallery`
9. Build `ActionableEditor` with approve/edit/reject buttons

### Phase 4 — Close the Loop
10. Wire `POST /api/tickets/:id/post` in Express
11. Build n8n Workflow 2 → test ClickUp comment posting
12. Verify `resolved_tickets.json` update → verify ticket disappears from queue

### Phase 5 — Polish
13. Add error states on dashboard (user details unavailable warning, API errors)
14. Add loading skeletons for ticket detail fetch
15. Test full end-to-end with 3–4 real ROTA ticket scenarios

---

*Document version: 1.0 — MVP scope*
*Last updated: March 2026*