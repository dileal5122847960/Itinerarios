/*
 * Google Gemini (plan gratuito de Google AI Studio para empezar).
 *   GEMINI_API_KEY  clave de https://aistudio.google.com (secreto del servidor)
 *   GEMINI_MODEL    por defecto "gemini-flash-lite-latest" (el de mayor cupo gratis); se puede
 *                   cambiar a "gemini-flash-latest" u otro sin tocar el código.
 * Usa streamGenerateContent con eventos SSE para ir mostrando el itinerario mientras se arma.
 */
import type { AIProvider } from "./index";

export function geminiProvider(): AIProvider {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  return {
    name: "gemini:" + model,
    async *stream({ system, prompt, signal }) {
      if (!key) throw new Error("Falta GEMINI_API_KEY en el servidor.");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 12000 },
          }),
        },
      );
      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => "");
        if (res.status === 429) throw new Error("QUOTA");
        throw new Error(`Gemini ${res.status}: ${text.slice(0, 200)}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line.startsWith("data:")) continue;
          try {
            const json = JSON.parse(line.slice(5));
            const parts = json?.candidates?.[0]?.content?.parts || [];
            for (const p of parts) if (typeof p.text === "string") yield p.text;
          } catch { /* trozo incompleto: se ignora */ }
        }
      }
    },
  };
}
