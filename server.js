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
