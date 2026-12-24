export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export async function sendVerificationEmail(
  to: string,
  code: string
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "Entropy <onboarding@resend.dev>";

  if (!apiKey) {
    return {
      success: false,
      error: "RESEND_API_KEY is not configured.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `${code} is your Entropy verification code`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0a0a0a; color:#f5f5f5; padding:32px; border-radius:12px; max-width:460px; margin:0 auto;">
            <h2 style="margin:0 0 12px; font-size:20px; color:#ffffff;">Verify your Entropy email</h2>
            <p style="margin:0 0 20px; font-size:14px; color:#a1a1aa; line-height:1.5;">
              Enter the 6-digit code below to finish setting up your account. This code expires in 10 minutes.
            </p>
            <div style="background:#161616; border-radius:10px; padding:16px; text-align:center; font-size:28px; font-weight:700; letter-spacing:6px; color:#ffffff;">
              ${code}
            </div>
            <p style="margin:20px 0 0; font-size:12px; color:#71717a;">
              If you didn't request this email, you can safely ignore it.
            </p>
          </div>
        `,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data?.message || `Resend returned ${res.status}`,
      };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}
