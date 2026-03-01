# Hire Request Email Setup

This portfolio uses `/.netlify/functions/hire-request` to send Hire Us form submissions by email.

## Required Netlify environment variables

- `RESEND_API_KEY` - API key from Resend.
- `HIRE_TO_EMAIL` - your private destination email (kept server-side).
- `HIRE_FROM_EMAIL` - sender address (optional, defaults to `KOAIDER <phoneboothv2@gmail.com>`).

## Notes

- Do not put these values in frontend files.
- The form works securely after deployment with Netlify Functions.
