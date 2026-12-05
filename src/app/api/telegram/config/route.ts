/** Public config for authenticated app pages (no secrets). */
export async function GET() {
  return Response.json({
    botUsername: process.env.TELEGRAM_BOT_USERNAME || null,
  });
}
