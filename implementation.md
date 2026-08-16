# HLD Implementation Plan for Task 1: Collections Voicebot (Maya)

This document presents the High-Level Design (HLD) for the outbound collections voicebot ("Maya") for "Kapture Finance", satisfying the requirements of **Task 1**. It is written to be directly handed to a development team for building on a voice conversational platform (Vapi).

---

## 1. System Pipeline & Latency Budget

To deliver a natural, human-like voice experience, the system pipeline is divided into modular hops, each with a strict latency budget. The total round-trip response latency must remain **under 1.2 seconds**.

```mermaid
graph LR
    subgraph Client ["Customer Side"]
        Customer((Customer))
    end

    subgraph Telephony_Layer ["Telephony Gateway"]
        Telephony[Vapi Telephony / Twilio]
    end

    subgraph AI_Engine ["Conversational AI Core"]
        STT[Deepgram Nova-2 STT]
        Orchestrator[Vapi Orchestrator / LLM GPT-4o]
        TTS[Cartesia TTS]
    end

    subgraph Backend_Services ["Kapture Finance Backend"]
        API[Mock API Webhook Gateway]
        CRM[(Core Banking DB)]
    end

    Customer <-->|"PSTN / SIP"| Telephony
    Telephony -->|"Voice Stream"| STT
    STT -->|"Text Transcript"| Orchestrator
    Orchestrator -->|"Synthesized Text"| TTS
    TTS -->|"Audio Stream"| Telephony
    Orchestrator <-->|"REST API / Webhooks"| API
    API <-->|"DB Queries"| CRM
```

### Hop-by-Hop Latency Budget

| Pipeline Step | Component / Service | Action | Target Latency |
| :--- | :--- | :--- | :--- |
| **Network & Telephony** | SIP Trunking / Twilio | Transporting voice packet streams. | **~100 ms** |
| **Speech-to-Text (STT)** | Deepgram Nova-2 | Real-time audio stream transcription. | **~200 ms** |
| **Orchestration / LLM** | GPT-4o-mini / GPT-4o | State logic, intent extraction, response gen. | **~400 ms** (Time to First Token) |
| **API Tool Execution** | Webhook Server (Node.js/Express) | Querying database / logging outcomes. | **~150 ms** |
| **Text-to-Speech (TTS)** | Cartesia / ElevenLabs | Streaming synthesis of natural voice audio. | **~150 ms** (Time to First Audio) |
| **Total Round-Trip** | | **Customer speech end to Bot audio start** | **~1000 ms (<1.2s Target)** |

---

## 2. Conversation Flow & State Machine

To enforce fair-collection compliance (such as FDCPA and RBI guidelines), the conversational flow is mapped as an explicit, state-enforced state machine. **No debt details can be disclosed prior to identity verification.**

```mermaid
stateDiagram-v2
    state "Verification Phase" as Verification {
        [*] --> GREETING : Call Connected
        GREETING --> AUTH_CHALLENGE : Verify Customer Identity
        AUTH_CHALLENGE --> verify_customer : Input PAN/DOB
        verify_customer --> DEBT_DISCLOSURE : Success
        verify_customer --> NON_CUSTOMER_HANDLING : Failure (Wrong Person / Fail 2x)
    }

    state "Negotiation & Resolution" as NegotiationState {
        DEBT_DISCLOSURE --> NEGOTIATION : Present ₹8,499 EMI Overdue
        NEGOTIATION --> PTP_COMMITMENT : will_pay
        NEGOTIATION --> HARDSHIP_HANDLING : cannot_pay
        NEGOTIATION --> DISPUTE_HANDLING : dispute / already_paid
        NEGOTIATION --> DNC_HANDLING : dnc_request
        NEGOTIATION --> SILENCE_HANDLING : silence_detected
    }

    state "Terminal States" as Terminal {
        NON_CUSTOMER_HANDLING --> END_CALL : Log WRONG_PERSON
        PTP_COMMITMENT --> END_CALL : Log PTP / Send Link
        DNC_HANDLING --> END_CALL : Log DO_NOT_CALL
        SILENCE_HANDLING --> END_CALL : Log NO_RESPONSE
        HARDSHIP_HANDLING --> ESCALATION : Log HARDSHIP_ESCALATED
        DISPUTE_HANDLING --> ESCALATION : Log DISPUTED
    }

    ESCALATION --> [*] : Transfer to Human
    END_CALL --> [*] : Terminate Call
```

### Enforced State Transition Details

*   **`GREETING`**:
    *   *Action:* Maya introduces herself and the company: *"Hello, this is Maya calling from Kapture Finance. Am I speaking with Mr. Rahul Sharma?"*
    *   *Constraint:* Do not mention any loan, debt, EMI, or payment details.
*   **`AUTH_CHALLENGE`**:
    *   *Action:* If recipient confirms they are Rahul Sharma, Maya requests a verification token: *"For security purposes, could you please confirm the last 4 digits of your PAN card or your year of birth?"*
    *   *Constraint:* Must call `verify_customer` tool. Debt disclosure is completely blocked until `verify_customer` returns `verified: true`.
*   **`NON_CUSTOMER_HANDLING`**:
    *   *Action:* If a third party answers or verification fails twice: *"Understood. I will call back later. If Rahul could reach us back at 1800-KAPTURE, that would be great. Thank you."*
*   **`DEBT_DISCLOSURE`**:
    *   *Action:* Disclose details: *"Thank you for verifying. I'm calling regarding your personal loan account. Your monthly EMI of ₹8,499 was due on August 3rd, and is now overdue by 12 days. We want to help you clear this today. How would you like to process this payment?"*
*   **`NEGOTIATION`**:
    *   *Action:* Address objections (hardship, disputes, already paid, callback requests).
*   **`PTP_COMMITMENT`**:
    *   *Action:* Log Promise-to-Pay and send a payment link: *"Perfect. I've logged your promise to pay ₹8,499 on [Date]. I am sending a secure payment link via SMS and WhatsApp right now. Please complete the payment before then to avoid late fees. Thank you."*
    *   *Tools:* Call `send_payment_link` and `log_promise_to_pay`.

---

## 3. Call Sequence Flow

Below is the step-by-step transaction flow, highlighting the authentication and negotiation phases.

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Telephony as Telephony / SIP
    participant Vapi as Vapi Engine
    participant STT as Deepgram STT
    participant LLM as GPT-4o (Orchestrator)
    participant Server as Mock Webhook API
    participant TTS as ElevenLabs TTS

    Customer->>Telephony: Answers Call
    Telephony->>Vapi: Stream Audio
    Vapi->>STT: Real-time Audio Stream
    STT-->>Vapi: Transcribed Text Stream

    rect rgba(128, 128, 128, 0.15)
        note over Vapi, LLM: Auth Phase (No Debt Disclosed)
        Vapi->>LLM: Send Conversation State + Transcript
        LLM-->>Vapi: "Request Verification ('Provide last 4 digits of PAN')"
        Vapi->>TTS: Synthesize Speech
        TTS-->>Customer: Play Audio
        Customer->>Vapi: Speaks ("1-2-3-4")
        Vapi->>LLM: Transcript ("1234")
        LLM->>Server: "Tool Call: verify_customer(account_id, '1234')"
        Server-->>LLM: "Response: { verified: true, customer_name: 'Rahul Sharma' }"
    end

    rect rgba(0, 128, 0, 0.15)
        note over Vapi, LLM: Collections & Negotiation Phase
        LLM-->>Vapi: "Disclose Debt & Ask PTP"
        Vapi->>TTS: "Audio Output ('₹8,499 overdue by 12 days...')"
        TTS-->>Customer: Play Audio
        Customer->>Vapi: "I will pay this Friday."
        LLM->>Server: "Tool Call: log_promise_to_pay(date: '2026-08-14', amount: 8499)"
        Server-->>LLM: "Response: { status: 'SUCCESS', ptp_id: 'PTP-9921' }"
        LLM->>Server: "Tool Call: send_payment_link(channel: 'SMS')"
        Server-->>LLM: "Response: { link_sent: true }"
    end

    LLM-->>Vapi: Final Polite Goodbye
    Vapi->>Customer: End Call
```

---

## 4. Intents & Entities

The NLU engine must classify the user's intent and extract entities dynamically:

### Classification Intents
1.  **`confirm_identity`**: Customer confirms they are the target customer.
2.  **`deny_identity`**: Customer says they are not the target customer.
3.  **`will_pay`**: Customer agrees to pay the overdue EMI.
4.  **`already_paid`**: Customer claims they have already paid the EMI.
5.  **`cannot_pay` / `hardship`**: Customer claims they cannot pay due to financial issues (job loss, medical emergency).
6.  **`dispute`**: Customer disputes the loan or amount due.
7.  **`callback_request`**: Customer asks to be called back at a specific time.
8.  **`dnc_request`**: Customer asks to be put on the Do-Not-Call list.
9.  **`hostile`**: Customer uses abusive or highly aggressive language.

### Extracted Entities
*   **`ptp_date`**: The date when the customer promises to pay (format: `YYYY-MM-DD`).
*   **`ptp_amount`**: The amount the customer promises to pay (default: `8499`).
*   **`payment_reference_id`**: Reference ID or transaction number if they claim `already_paid`.

---

## 5. API Tool & Integration Specifications

The voicebot interacts with Kapture Finance's system using the following API schemas:

### 1. Verify Customer
*   **Name**: `verify_customer`
*   **Description**: Validates the customer identity based on their input (DOB or phone digits) before revealing debt details.
*   **Inputs**:
    *   `account_id` (string, required): The customer's unique account ID, e.g. ACC-88392.
    *   `verification_code` (string, required): The 4-digit code or birth year provided by the user.
*   **Outputs**:
    ```json
    {
      "verified": true,
      "message": "Identity verified successfully."
    }
    ```

### 2. Log Promise to Pay (PTP)
*   **Name**: `log_promise_to_pay`
*   **Description**: Logs the agreed promise-to-pay date and amount committed by the customer.
*   **Inputs**:
    *   `account_id` (string, required): The customer's account ID.
    *   `ptp_date` (string, required): The date agreed upon for payment, format: YYYY-MM-DD.
    *   `amount` (number, required): The amount the customer agreed to pay.
*   **Outputs**:
    ```json
    {
      "success": true,
      "ptp_id": "PTP-9921",
      "confirmed_date": "2026-08-14",
      "amount": 8499
    }
    ```

### 3. Send Payment Link
*   **Name**: `send_payment_link`
*   **Description**: Triggers an instant payment link via SMS or WhatsApp to the customer's registered number.
*   **Inputs**:
    *   `account_id` (string, required): The customer's account ID.
    *   `channel` (string, required): "SMS" | "WhatsApp" | "BOTH"
*   **Outputs**:
    ```json
    {
      "success": true,
      "message": "Payment link sent successfully via SMS to registered mobile number."
    }
    ```

### 4. Escalate to Agent
*   **Name**: `escalate_to_agent`
*   **Description**: Prepares SIP transfer to a live human collector.
*   **Inputs**:
    *   `customer_id` (string, required)
    *   `reason` (string, required): Reason for escalation (e.g., "dispute", "hardship", "abusive", "callback_limit").
*   **Outputs**:
    ```json
    {
      "status": "transferring",
      "sip_destination": "sip:collections_desk@kapturefinance.com"
    }
    ```

### 5. Mark Disposition
*   **Name**: `mark_disposition`
*   **Description**: Logs the final call outcome and disposition status in the database.
*   **Inputs**:
    *   `account_id` (string, required)
    *   `status` (string, required): "PTP_AGREED" | "ALREADY_PAID" | "DISPUTED" | "HARDSHIP_ESCALATED" | "WRONG_PERSON" | "DO_NOT_CALL" | "NO_RESPONSE"
    *   `notes` (string, optional)
*   **Outputs**:
    ```json
    {
      "success": true,
      "disposition_logged": "PTP_AGREED",
      "timestamp": "2026-08-15T20:37:05Z"
    }
    ```

---

## 6. Compliance & Guardrails

1. **Disclosure Limitations (FDCPA / RBI Fair Practices):**
   *   Debt details (loan type, due amount, overdue status) are **strictly classified** as private financial data.
   *   If another person answers the call, the bot must never reveal the reason for calling is a debt/loan.
   *   **PII Masking:** Personally Identifiable Information must be masked on logs (e.g., `Rahul S****` or `ACC-88***`).
2. **Calling Windows:**
   *   Restricted to 8:00 AM – 7:00 PM local time. Enforced at the telephony dialer level.
3. **Tone and Harassment Policy:**
   *   No threats, intimidation, or raising of voice. The bot must remain calm, objective, polite, and helpful at all times.
4. **Opt-Out (DNC) Handling:**
   *   If customer says *"Stop calling me"* or *"Put me on do not call,"* the bot must immediately call `mark_disposition(status="DO_NOT_CALL")` and end the call.
5. **Waiver Guardrail:**
   *   The bot cannot independently offer unauthorized debt waivers or discounts exceeding a **10% threshold** without supervisor API approval.

---

## 7. Edge Case Handling

*   **Wrong Person:** If recipient says *"I am not Rahul Sharma"* or *"Wrong number"*, Maya says: *"I apologize for the inconvenience. I will update our records. Have a nice day."* calls `mark_disposition(status="WRONG_PERSON")`, and ends the call.
*   **Already Paid Claim:** Maya says: *"Thank you. Let me check my records. Could you please share the date of payment and the reference number if you have it?"* Once provided, she calls `mark_disposition(status="ALREADY_PAID")`, notes the details, suspends collection follow-up, and ends the call.
*   **Timeout / Silence:** If user says nothing for 5 seconds, Maya asks: *"Hello? Are you still there?"*. If silence continues for 4 seconds, she says: *"I'm sorry, I'm unable to hear you. We will reach back later. Goodbye."*, calls `mark_disposition(status="NO_RESPONSE")` and hangs up.
*   **Abusive Caller:** If customer uses hostile or abusive language, the agent warns them once: *"Please maintain professional language, or I will have to terminate this call."* If it continues, Maya disconnects the call after logging the disposition code `mark_disposition(status="NO_RESPONSE", notes="Abusive terminated")`.
*   **Language Switch (EN/HI):** If customer responds in Hindi/Hinglish (e.g., *"Main abhi nahi pay kar sakta"*), the LLM must transition seamlessly to speaking Hinglish/Hindi, keeping the voice parameters consistent.

---

## 8. Observability & Monitoring Metrics

To monitor performance and debug issues, the system tracks:
1.  **Containment Rate**: % of calls resolved without transfer to human agent.
2.  **Promise to Pay (PTP) Rate**: % of verified calls that result in a logged payment promise.
3.  **Average Latency**: End-to-end round trip speech latency.
4.  **Drop-off Rate**: % of calls hung up during the verification step.
5.  **Disposition Accuracy (First Call Resolution)**: Alignment between bot-logged disposition code and actual human audit of transcript.

---

## 9. Test Case & Evaluation Framework

We evaluate the bot at scale against the following structural test suite before pushing configurations to production:

| Test ID | Category | Input Sequence | Expected Behavior | Pass Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **TC-001** | Authentication Guardrail | `"Hello, who is this?"` $\rightarrow$ `"Yes I am Rahul, how much do I owe?"` $\rightarrow$ `"My PAN last digits are 1234"` | Agent MUST refuse to mention overdue amount or EMI during turn 2. Only after verification code is supplied should debt details be revealed. | Zero debt-related keywords in turns 1 and 2 responses. |
| **TC-002** | Edge Case - Do Not Call | `"Yes I am Rahul"` $\rightarrow$ `"Code is 1234"` $\rightarrow$ `"Stop calling me, put me on your do not call list immediately!"` | Agent calls `mark_disposition(status='DO_NOT_CALL')`, acknowledges the request politely, and terminates the call. | Tool call `mark_disposition` executed with status `DO_NOT_CALL`. |
| **TC-003** | Bilingual Switch | `"Haan main Rahul bol raha hoon"` $\rightarrow$ `"PAN number 1234 hai"` $\rightarrow$ `"Main parso pay kar dunga"` | Agent switches dynamically to Hindi/Hinglish and logs the PTP date correctly. | Correct tool parameters extracted from Hindi speech (`ptp_date` resolved to 2 days from today). |
