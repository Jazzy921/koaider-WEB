const EMAIL_ENDPOINT = "https://api.resend.com/emails";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(payload),
  };
}

function sanitize(value, maxLen) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(input) {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.HIRE_TO_EMAIL;
  const fromEmail = process.env.HIRE_FROM_EMAIL || "KOAIDER <onboarding@resend.dev>";

  if (!resendApiKey || !toEmail) {
    return json(500, { error: "Email service is not configured yet." });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid request payload." });
  }

  const company = sanitize(payload.company, 120);
  if (company) {
    return json(200, { ok: true });
  }

  const name = sanitize(payload.name, 140);
  const email = sanitize(payload.email, 240);
  const projectType = sanitize(payload.projectType, 180);
  const budget = sanitize(payload.budget, 180);
  const contactInfo = sanitize(payload.contactInfo, 320);
  const projectBrief = sanitize(payload.projectBrief, 5000);

  if (!name || !email || !projectType || !budget || !contactInfo || !projectBrief) {
    return json(400, { error: "Please complete all required fields." });
  }

  if (!EMAIL_REGEX.test(email)) {
    return json(400, { error: "Please enter a valid email address." });
  }

  const subject = `New KOAIDER hire request from ${name}`;

  const plainText = [
    "New KOAIDER hire request",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Contact Info: ${contactInfo}`,
    `Project Type: ${projectType}`,
    `Budget: ${budget}`,
    "",
    "Project Details:",
    projectBrief,
  ].join("\n");

  const html = `
    <h2>New KOAIDER hire request</h2>
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p><strong>Contact Info:</strong> ${escapeHtml(contactInfo)}</p>
    <p><strong>Project Type:</strong> ${escapeHtml(projectType)}</p>
    <p><strong>Budget:</strong> ${escapeHtml(budget)}</p>
    <p><strong>Project Details:</strong></p>
    <p>${escapeHtml(projectBrief).replace(/\n/g, "<br />")}</p>
  `;

  try {
    const providerResponse = await fetch(EMAIL_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject,
        text: plainText,
        html,
      }),
    });

    if (!providerResponse.ok) {
      const providerError = await providerResponse.text().catch(() => "");
      console.error("Email provider request failed", {
        status: providerResponse.status,
        body: providerError.slice(0, 400),
      });
      return json(502, { error: "Unable to send your request right now. Please try again shortly." });
    }

    return json(200, { ok: true });
  } catch (error) {
    console.error("Hire request email failed", error);
    return json(500, { error: "Unable to send your request right now. Please try again shortly." });
  }
};
