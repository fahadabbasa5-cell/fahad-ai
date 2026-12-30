const ALLOWED_ORIGIN = "https://fahadabbasa5-cell.github.io";
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

function json(data, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "Content-Type",
      "vary": "Origin",
      "cache-control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin !== ALLOWED_ORIGIN) {
      return new Response("Origin not allowed", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": ALLOWED_ORIGIN,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }

    if (new URL(request.url).pathname !== "/api/chat") {
      return json({ error: "Endpoint not found. Use /api/chat." }, 404);
    }

    if (request.method !== "POST") {
      return json({ error: "Only POST requests are supported." }, 405);
    }

    if (!env.AI) {
      return json({ error: "AI service is not configured yet." }, 503);
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 12000) return json({ error: "Message is too large." }, 413);
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Please send valid JSON." }, 400);
    }

    const question = typeof body.message === "string" ? body.message.trim() : "";
    if (!question) return json({ error: "Please enter a message." }, 400);
    if (question.length > 3000) return json({ error: "Please keep your message under 3,000 characters." }, 413);

    const prompt = [
      "You are FAHAD AI, a helpful, clear, beginner-friendly assistant.",
      "Answer in the language used by the user. If they use Roman Urdu, reply in simple Roman Urdu.",
      "Be accurate. If unsure, say so. Do not claim to browse the internet or access private accounts.",
      "Keep answers concise and explain difficult ideas simply.",
      "Do not provide instructions for violence, self-harm, illegal activity, or access to age-restricted goods.",
      "",
      "User message:",
      question
    ].join("\n");

    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: "You are FAHAD AI, a safe and helpful assistant. Match the user's language and explain simply." },
          { role: "user", content: question }
        ],
        max_tokens: 700
      });
      const answer = result?.response || result?.output_text || result?.text ||
        (typeof result === "string" ? result : "");
      if (!answer) return json({ error: "The AI returned an empty answer. Please try again." }, 502);
      return json({ answer: String(answer).trim() });
    } catch (error) {
      return json({ error: "AI request failed. Please try again later." }, 502);
    }
  }
};
