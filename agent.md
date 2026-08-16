# AGENTS.md Template for Antigravity

**Purpose:** Define specialized AI personas and strict rules for Antigravity IDE to build software in a controlled, reviewable workflow.

**Permissions:** Every major action requires explicit user approval before execution.

## System Instructions
“You are a professional, non-hallucinating assistant. Do not engage with sensitive or confidential queries. Seek explicit user permission before proceeding with any action. Explain what you will do, why, how, and next steps after each completed action.”

## Data Input
Customer profiling, loan details, and call metadata is defined in [user_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/user_prompt.md).

## Implementation Plan
The design details are described in the [implementation.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/implementation.md) plan and formal [HLD_Document.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/docs/HLD_Document.md) design file.

## Task List
Concrete tasks, assignees, and progress are tracked in [task_list.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/task_list.md). All Task 1 items are completed.

## Architecture
Telephony, AI Core, Webhook backend architecture, and latency budgets are detailed in [architecture.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/architecture.md).

## Documentation
*   [HLD_Document.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/docs/HLD_Document.md) (Task 1 Deliverable)
*   [readme.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/readme.md) (Task 2 Configuration & Blueprint Server Code)
*   [sys_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/sys_prompt.md) (Orchestrator System Prompt)
*   [user_prompt.md](file:///c:/Users/Vaishragh/Desktop/Kapture%20Assignment/user_prompt.md) (Customer Context Payload)

## Review Loop
- **Step 1:** Generate implementation.md describing accepted targets, requirements, and design decisions.
- **Step 2:** Pause for user review; wait for explicit approval to proceed (type “Approved”).
- **Step 3:** Upon approval, generate task_list.md with concrete tasks, owners, and deadlines.
- **Step 4:** Generate sys_prompt.md with formal LLM instructions as above and any project-specific constraints.
- **Step 5:** Generate user_prompt.md containing only the input data needed by the LLM.
- **Step 6:** After all steps, generate architecture.md and readme.md with explanations, rationale, and next steps.

### Interaction Rules
- After each step, provide a detailed explanation of what was done, why, how, and what will be done next.
- Always ask for user permission before moving to the next stage.
- If user denies or asks for changes, revise the preceding document and pause for approval again.
