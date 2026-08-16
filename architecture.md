# System Architecture & Technical Design

This document details the software architecture, system flow, latency optimization strategy, and security/compliance framework for the Kapture Finance outbound collections voicebot ("Maya").

---

## 1. System Components

The voicebot system is comprised of four primary layers, ensuring decoupling, rapid scaling, and modular component upgrades:

```mermaid
graph TD
    subgraph Users ["Client Interface"]
        Customer["Customer (Mobile/PSTN)"]
    end

    subgraph Telephony ["Telephony Layer"]
        VapiGateway["Vapi Orchestrator"]
        SIPTrunk["Twilio / SIP Trunk"]
    end

    subgraph AI_Core ["AI Engine Services"]
        DeepgramSTT["Deepgram Nova-2 (STT)"]
        LLMOrchestrator["GPT-4o (Orchestrator LLM)"]
        TTS["Cartesia TTS (Voice Engine)"]
    end

    subgraph Backend ["Enterprise Services"]
        MockWebhook["Mock webhook server"]
        CoreBanking["Core CRM / DB"]
    end

    Customer <-->|"PSTN"| SIPTrunk
    SIPTrunk <-->|"Audio Packet Stream"| VapiGateway
    VapiGateway -->|"Audio In"| DeepgramSTT
    DeepgramSTT -->|"Text Stream"| LLMOrchestrator
    LLMOrchestrator -->|"Tool Call (REST)"| MockWebhook
    MockWebhook <-->|"SQL / CRM Query"| CoreBanking
    LLMOrchestrator -->|"Synthesized Text Stream"| TTS
    TTS -->|"Audio Out"| VapiGateway
```

### Telephony Layer
*   **SIP Trunk / Twilio:** Interconnects standard PSTN networks to digital VoIP/SIP protocol. It encodes audio streams into RTP packets.
*   **Vapi Orchestrator:** Manages the media session, synchronizing the STT transcripts, feeding the text to the LLM, and piping synthesized voice output back into the telephone line.

### AI Core Services
*   **Speech-to-Text (STT):** **Deepgram Nova-2** is selected for its high transcription accuracy, robust noise cancellation, and sub-200ms processing speed. It runs in streaming mode.
*   **LLM Orchestrator (GPT-4o):** Serves as the state machine controller, intent classifier, and generator. It determines when to invoke mock webhooks and maintains conversation memory.
*   **Text-to-Speech (TTS):** **Cartesia** or ElevenLabs. Cartesia is optimized for low first-byte audio synthesis latency (~150ms) and highly natural speech pauses.

### Enterprise Backend Webhook
*   An API Gateway (Node.js/Express server) exposes secure endpoints for database queries, state tracking, and CRM operations:
    *   `/api/verify_customer`
    *   `/api/log_promise_to_pay`
    *   `/api/send_payment_link`
    *   `/api/escalate_to_agent`
    *   `/api/mark_disposition`

---

## 2. Latency Optimization Strategy

To hit a natural, conversation-friendly latency target of **under 1.2 seconds (E2E)**, we employ the following architectural features:

1.  **Audio Streaming Connection:** Vapi establishes persistent, bi-directional WebSocket connections to STT (Deepgram) and TTS (Cartesia) to eliminate HTTP handshake latencies.
2.  **LLM Streaming Responses:** GPT-4o streams response text token-by-token. Rather than waiting for the entire block, Cartesia begins synthesizing audio output from the first sentence chunk.
3.  **Webhook Timeout Thresholds:** All backend webhooks are bounded by a strict **150ms response timeout**. If a webhook does not return a response within 150ms, Vapi falls back to a graceful error phrase (e.g. *"I'm having trouble checking that right now, let me check my records..."*).
4.  **Optimized Models:** We utilize GPT-4o-mini or a tuned GPT-4o model to keep token generation latency low (target ~400ms time to first token).

---

## 3. Compliance and Security Architecture

Security and compliance are integrated directly into the system layers:

1.  **State-Enforced Auth Gate:** The system prompt (`sys_prompt.md`) acts as an LLM firewall. The variable `verified` is set to `false` by default. Debt details are stored separately or hidden until the webhook `/api/verify_customer` changes `verified` to `true`.
2.  **Waiver Logic Thresholds:** The database enforces a maximum allowable principal waiver (e.g. 10%). Any discount requested during negotiation that exceeds this must go through supervisor verification; Maya is barred from proposing higher amounts.
3.  **PII Encryption & Logging:** All transcripts and log events stored in databases mask sensitive data (e.g., PAN card digits are masked to `****`, and phone numbers display only the last 4 digits).
4.  **Do-Not-Call (DNC) Registry:** Upon identifying a DNC intent, the webhook records the opt-out in the database immediately, blocking the telephony dialer from queuing subsequent calls to the number.
