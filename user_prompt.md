# Input Customer Data (User Prompt Context)

This file contains the runtime input data for the LLM Orchestrator to conduct the outbound call.

```json
{
  "customer_profile": {
    "account_id": "ACC-88392",
    "customer_name": "Rahul Sharma",
    "primary_phone": "+91-9876543210",
    "verification_token": {
      "pan_last_4": "1234",
      "birth_year": "1990"
    }
  },
  "loan_details": {
    "product_type": "Personal Loan",
    "overdue_emi_amount": 8499,
    "due_date": "2026-08-03",
    "days_overdue": 12,
    "total_outstanding_balance": 104500
  },
  "call_metadata": {
    "call_id": "CALL-773821",
    "direction": "outbound",
    "timestamp": "2026-08-16T16:52:52+05:30",
    "max_verification_attempts": 2
  }
}
```
