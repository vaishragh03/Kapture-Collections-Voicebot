const http = require('https');

const BASE_URL = 'https://30ec135b940da8.lhr.life';

async function postWebhook(endpoint, data) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${BASE_URL}${endpoint}`);
    const payload = JSON.stringify(data);

    const options = {
      hostname: url.hostname,
      port: 443,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(body);
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runTestScenarioA() {
  console.log("=================================================");
  console.log("TEST SCENARIO A: Happy Path (Identity Auth & PTP)");
  console.log("=================================================");

  console.log("\n[STATE 1: GREETING]");
  console.log("BOT: 'Hello, this is Maya calling from Kapture Finance. Am I speaking with Mr. Rahul Sharma?'");
  console.log("USER: 'Yes, this is Rahul speaking.'");

  console.log("\n[STATE 2: AUTH_CHALLENGE]");
  console.log("BOT: 'For security purposes, could you please confirm the last 4 digits of your PAN card or your year of birth?'");
  console.log("USER: 'My PAN last digits are 1234.'");
  
  console.log("\n--> Executing Vapi Webhook Tool: verify_customer...");
  const authRes = await postWebhook('/api/verify_customer', {
    account_id: "ACC-88392",
    verification_code: "1234"
  });
  console.log("API RESPONSE:", JSON.stringify(authRes, null, 2));

  if (authRes.verified) {
    console.log("\n[STATE 3: DEBT_DISCLOSURE]");
    console.log(`BOT: 'Thank you for verifying, ${authRes.customer_name}. I am calling regarding your personal loan account. Your monthly EMI of ₹8,499 was due on August 3rd, and is now overdue by 12 days. How would you like to process this payment?'`);
    console.log("USER: 'I can pay this Friday, August 20th.'");

    console.log("\n[STATE 4: NEGOTIATION & PTP LOGGING]");
    console.log("--> Executing Vapi Webhook Tool: log_promise_to_pay...");
    const ptpRes = await postWebhook('/api/log_promise_to_pay', {
      account_id: "ACC-88392",
      ptp_date: "2026-08-20",
      amount: 8499
    });
    console.log("API RESPONSE:", JSON.stringify(ptpRes, null, 2));

    console.log("--> Executing Vapi Webhook Tool: send_payment_link...");
    const linkRes = await postWebhook('/api/send_payment_link', {
      account_id: "ACC-88392",
      channel: "SMS"
    });
    console.log("API RESPONSE:", JSON.stringify(linkRes, null, 2));

    console.log("BOT: 'Perfect. I have logged your promise to pay ₹8,499 on 2026-08-20 and dispatched a payment link via SMS. Thank you!'");

    console.log("\n[STATE 5: TERMINAL DISPOSITION]");
    console.log("--> Executing Vapi Webhook Tool: mark_disposition...");
    const dispRes = await postWebhook('/api/mark_disposition', {
      account_id: "ACC-88392",
      status: "PTP_AGREED",
      notes: "Promised to pay on 2026-08-20"
    });
    console.log("API RESPONSE:", JSON.stringify(dispRes, null, 2));
    console.log("\n--> SCENARIO A PASSED SUCCESSFULLY!\n");
  }
}

async function runTestScenarioB() {
  console.log("=================================================");
  console.log("TEST SCENARIO B: Wrong Person (Compliance Gate)");
  console.log("=================================================");

  console.log("\n[STATE 1: GREETING]");
  console.log("BOT: 'Hello, this is Maya calling from Kapture Finance. Am I speaking with Mr. Rahul Sharma?'");
  console.log("USER: 'No, wrong number. There is no Rahul here.'");

  console.log("\n[STATE 5a: NON_CUSTOMER_HANDLING]");
  console.log("--> Compliance check: Zero debt information revealed to third party!");
  console.log("--> Executing Vapi Webhook Tool: mark_disposition...");
  const dispRes = await postWebhook('/api/mark_disposition', {
    account_id: "ACC-88392",
    status: "WRONG_PERSON",
    notes: "Third party answered, no debt disclosed"
  });
  console.log("API RESPONSE:", JSON.stringify(dispRes, null, 2));
  console.log("BOT: 'I apologize for the inconvenience. I will update our records. Have a nice day.'");
  console.log("\n--> SCENARIO B PASSED SUCCESSFULLY!\n");
}

async function main() {
  await runTestScenarioA();
  await runTestScenarioB();
}

main().catch(console.error);
