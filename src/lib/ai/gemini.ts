/*
 * Google Gemini (plan gratuito de Google AI Studio para empezar).
 *   GEMINI_API_KEY  clave de https://aistudio.google.com (secreto del servidor)
 *   GEMINI_MODEL    opcional; si no se indica o no existe en la cuenta, se prueban modelos gratuitos
 *                   conocidos en orden (Google cambia los nombres seguido).
 * Usa streamGenerateContent con eventos SSE para ir mostrando el itinerario mientras se arma.
 * Los errores se devuelven con un código (AIError) para mostrar un mensaje claro.
 */
import { AIError, type AIProvider } from "./index";

const FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"];

export function geminiProvider(): AIProvider {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  const preferred = (process.env.GEMINI_MODEL || "").trim();
  const models = [...new Set([preferred, ...FALLBACK_MODELS].filter(Boolean))];
  const provider: AIProvider = {
    name: "gemini",
    async *stream({ system, prompt, signal }) {
      if (!key) throw new AIError("NO_KEY", "Falta GEMINI_API_KEY en el servidor.");
      let res: Response | null = null;
      for (const model of models) {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
          {
            method: "POST",
            signal,
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.7, maxOutputTokens: 30000 },
            }),
          },
        );
        if (res.ok && res.body) { provider.name = "gemini:" + model; break; }
        const text = await res.text().catch(() => "");
        console.error(`gemini ${model} → ${res.status}: ${text.slice(0, 300)}`);
        // Modelo inexistente o sin cupo en esta cuenta: probar el siguiente
        if (res.status === 404 || (res.status === 429 && models.indexOf(model) < models.length - 1)) { res = null; continue; }
        if (res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(text)) throw new AIError("BAD_KEY", "La clave de Gemini no es válida.");
        if (res.status === 403) throw new AIError("BAD_KEY", "La clave de Gemini no tiene permiso para la API.");
        if (res.status === 429) throw new AIError("QUOTA", "Se agotó el cupo gratuito.");
        throw new AIError("UPSTREAM", `Gemini respondió ${res.status}.`);
      }
      if (!res || !res.ok || !res.body) throw new AIError("NO_MODEL", "Ningún modelo de Gemini disponible para esta clave.");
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
  return provider;
}
