import nodemailer from "nodemailer";

export function generateFourLetterCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
}

export async function sendRecoveryCodeEmail(
  toEmail: string,
  code: string
): Promise<{ sent: boolean }> {
  const fromAddress = process.env.SMTP_USER || "listingon4@gmail.com";
  const pass = process.env.SMTP_PASS;

  // Never expose recovery codes in the API response. If email is not
  // configured, recovery must simply fail instead of leaking the code.
  if (!pass) {
    return { sent: false };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: {
      user: fromAddress,
      pass,
    },
  });

  try {
    await transporter.sendMail({
      from: `"Zorith Commerce" <${fromAddress}>`,
      to: toEmail,
      subject: "Your Zorith Commerce 4-Letter Recovery Code",
      text: `Your unique 4-letter verification code is: ${code}\n\nEnter this code to access your store or reset your password. It expires in 15 minutes.`,
      html: `<div style="font-family:sans-serif;padding:20px;">
        <h2>Zorith Commerce Account Recovery</h2>
        <p>Use this unique 4-letter code to enter your store or reset your password:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:12px 20px;background:#f4f4f5;display:inline-block;border-radius:8px;">${code}</div>
        <p style="color:#71717a;font-size:12px;margin-top:16px;">Sent from ${fromAddress}</p>
      </div>`,
    });
    return { sent: true };
  } catch (err) {
    // Never include the code or SMTP credentials in the client response.
    console.error("Recovery email failed:", (err as Error).message);
    return { sent: false };
  }
}
