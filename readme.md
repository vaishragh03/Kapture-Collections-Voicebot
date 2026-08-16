# Kapture Finance Collections Voicebot ("Maya") - Task 2 Setup Guide

This repository contains the design, system prompt specifications, and mock API blueprints to construct and test the outbound collections voicebot ("Maya") for Kapture Finance.

---

## 1. Project Directory Structure

The workspace is organized as follows:
*   [agent.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/agent.md): Review loop definitions and project rules.
*   [task_list.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/task_list.md): Detailed task tracking log.
*   [implementation.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/implementation.md): Initial HLD implementation specifications.
*   [docs/HLD_Document.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/docs/HLD_Document.md): The official, compiled High-Level Design (HLD) document.
*   [sys_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/sys_prompt.md): System prompt instructions for the LLM orchestrator.
*   [user_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/user_prompt.md): Runtime inputs and customer profile details.
*   [architecture.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/architecture.md): Description of components and optimization.
*   [readme.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/readme.md): Setup, webhook code, configuration, and verification steps (this file).

---

## 2. Setting Up the Webhook Backend (Node.js/Express)

To support the tool calling from the Vapi agent, run a local Node.js Express server to mock Kapture Finance's backend services.

### Installation
1.  Initialize a node project:
    ```bash
    npm init -y
    ```
2.  Install Express and body-parser:
    ```bash
    npm install express body-parser
    ```

### Mock Server Code (`server.js`)
Create a `server.js` file with the following mock API endpoints:

```javascript
const express = require('express');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;

// Mock database record for Rahul Sharma
const mockDatabase = {
  "ACC-88392": {
    name: "Rahul Sharma",
    pan_last_4: "1234",
    birth_year: "1990",
    balance: 104500,
    overdue_amount: 8499,
    due_date: "2026-08-03",
    verified: false,
    disposition: null,
    ptp_logged: null
  }
};

// 1. Verify Customer Endpoint
app.post('/api/verify_customer', (req, res) => {
  console.log("--> Request: verify_customer", req.body);
  const { account_id, verification_code } = req.body;
  const customer = mockDatabase[account_id];

  if (!customer) {
    return res.status(404).json({ verified: false, message: "Account not found." });
  }

  // Allow match on last 4 digits of PAN OR birth year
  if (verification_code === customer.pan_last_4 || verification_code === customer.birth_year) {
    customer.verified = true;
    return res.json({ verified: true, message: "Identity verified successfully.", customer_name: customer.name });
  }

  return res.json({ verified: false, message: "Identity verification failed. Invalid code." });
});

// 2. Log Promise to Pay (PTP) Endpoint
app.post('/api/log_promise_to_pay', (req, res) => {
  console.log("--> Request: log_promise_to_pay", req.body);
  const { account_id, ptp_date, amount } = req.body;
  const customer = mockDatabase[account_id];

  if (!customer) {
    return res.status(404).json({ success: false, message: "Account not found." });
  }

  customer.ptp_logged = { date: ptp_date, amount: amount };
  console.log(`[PTP logged for ${customer.name}]: ₹${amount} on ${ptp_date}`);

  return res.json({
    success: true,
    ptp_id: `PTP-${Math.floor(1000 + Math.random() * 9000)}`,
    confirmed_date: ptp_date,
    amount: amount
  });
});

// 3. Send Payment Link Endpoint
app.post('/api/send_payment_link', (req, res) => {
  console.log("--> Request: send_payment_link", req.body);
  const { account_id, channel } = req.body;
  const customer = mockDatabase[account_id];

  if (!customer) {
    return res.status(404).json({ success: false, message: "Account not found." });
  }

  console.log(`[Payment link sent to ${customer.name}]: via ${channel}`);
  return res.json({
    success: true,
    message: `Payment link sent successfully via ${channel} to registered mobile number.`
  });
});

// 4. Escalate to Agent Endpoint
app.post('/api/escalate_to_agent', (req, res) => {
  console.log("--> Request: escalate_to_agent", req.body);
  const { customer_id, reason } = req.body;
  console.log(`[Escalating call for customer ${customer_id}]: Reason: ${reason}`);

  return res.json({
    status: "transferring",
    sip_destination: "sip:collections_desk@kapturefinance.com"
  });
});

// 5. Mark Disposition Endpoint
app.post('/api/mark_disposition', (req, res) => {
  console.log("--> Request: mark_disposition", req.body);
  const { account_id, status, notes } = req.body;
  const customer = mockDatabase[account_id];

  if (!customer) {
    return res.status(404).json({ success: false, message: "Account not found." });
  }

  customer.disposition = status;
  console.log(`[Call Disposition logged for ${customer.name}]: Status: ${status}, Notes: ${notes || 'none'}`);

  return res.json({
    success: true,
    disposition_logged: status,
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`Mock webhook server running on port ${PORT}`);
});
```

To expose this server to the web for Vapi integration, run a tunneling service like **ngrok**:
```bash
ngrok http 3000
```
Use the generated HTTPS URL as your base webhook URL on Vapi.

---

## 3. Configuring the Voice Agent on Vapi.ai

Follow these steps in your Vapi Dashboard to deploy the collections agent:

### 1. Create a New Assistant
*   Go to **Assistants** and select **Create Assistant**.
*   Select **Orchestrator Model**: `GPT-4o` or `GPT-4o-mini`.
*   Paste the content of [sys_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/sys_prompt.md) into the **System Prompt** textbox.

### 2. Configure Voice & Transcriber
*   **Transcriber (STT):** Select **Deepgram**, model **Nova-2**. Set the language model to English (and Hindi if bilingual switch is required).
*   **Voice (TTS):** Select **Cartesia** or **ElevenLabs** (e.g. natural female/male voice like *Rachel* or a professional Indian English voice). Set speed and stability parameters to standard.

### 3. Add Tools (Webhook Integrations)
Your mock server is currently live on port 3000 and publicly exposed via secure SSH tunnel at `https://30ec135b940da8.lhr.life`. 

Register each tool in the **Tools** tab in the Vapi console:

1.  **`verify_customer`**:
    *   **Method:** POST
    *   **URL:** `https://30ec135b940da8.lhr.life/api/verify_customer`
    *   **Parameters:**
        ```json
        {
          "account_id": "string (ACC-88392)",
          "verification_code": "string (the user's verification code)"
        }
        ```
2.  **`log_promise_to_pay`**:
    *   **Method:** POST
    *   **URL:** `https://30ec135b940da8.lhr.life/api/log_promise_to_pay`
    *   **Parameters:**
        ```json
        {
          "account_id": "string",
          "ptp_date": "string (format YYYY-MM-DD)",
          "amount": "number"
        }
        ```
3.  **`send_payment_link`**:
    *   **Method:** POST
    *   **URL:** `https://30ec135b940da8.lhr.life/api/send_payment_link`
    *   **Parameters:**
        ```json
        {
          "account_id": "string",
          "channel": "string (SMS | WhatsApp | BOTH)"
        }
        ```
4.  **`escalate_to_agent`**:
    *   **Method:** POST
    *   **URL:** `https://30ec135b940da8.lhr.life/api/escalate_to_agent`
    *   **Parameters:**
        ```json
        {
          "customer_id": "string",
          "reason": "string"
        }
        ```
5.  **`mark_disposition`**:
    *   **Method:** POST
    *   **URL:** `https://30ec135b940da8.lhr.life/api/mark_disposition`
    *   **Parameters:**
        ```json
        {
          "account_id": "string",
          "status": "string",
          "notes": "string (optional)"
        }
        ```

---

## 4. Verification and Live Testing

To run a test call through Vapi's console or phone gateway:
1.  Initiate the call.
2.  Follow the conversation script matching these test paths:

*   **Path A (Happy Path):** Confirm identity $\rightarrow$ verify with code `1234` $\rightarrow$ listen to debt disclosure $\rightarrow$ promise to pay on Friday $\rightarrow$ verify PTP and SMS link webhooks fire.
*   **Path B (Third-Party Opt-out):** State "I am not Rahul" $\rightarrow$ confirm wrong number $\rightarrow$ verify `mark_disposition` fires with status `WRONG_PERSON` and call terminates without revealing the loan amount.
*   **Path C (Disputed Loan):** Verify identity with code `1234` $\rightarrow$ dispute the amount due $\rightarrow$ verify the `escalate_to_agent` tool is called.
