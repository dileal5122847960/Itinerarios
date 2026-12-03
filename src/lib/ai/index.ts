/*
 * Motor de IA intercambiable (decisión del dueño: arrancar con la gratuita y poder cambiar después).
 * Cada proveedor solo sabe hacer una cosa: devolver el texto de la respuesta en trozos (streaming).
 * Se elige con variables de entorno del servidor (nunca llegan al navegador):
 *   AI_PROVIDER = gemini | mock          (si no se indica: gemini si hay clave; si no, mock)
 *   GEMINI_API_KEY, GEMINI_MODEL         (ver gemini.ts)
 * Para sumar otro (Claude, OpenAI…), crear su archivo con la misma interfaz y agregarlo aquí.
 */
import { geminiProvider } from "./gemini";
import { mockProvider } from "./mock";

/** Error con código, para mostrarle al viajero un mensaje claro sin detalles técnicos. */
export class AIError extends Error {
  constructor(public code: "NO_KEY" | "BAD_KEY" | "NO_MODEL" | "QUOTA" | "UPSTREAM", message: string) { super(message); }
}

export interface AIProvider {
  name: string;
  /** Devuelve la respuesta en trozos de texto, a medida que se genera. */
  stream(input: { system: string; prompt: string; signal?: AbortSignal }): AsyncIterable<string>;
}

export function getProvider(): AIProvider {
  const choice = (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? "gemini" : "mock")).toLowerCase();
  if (choice === "gemini") return geminiProvider();
  return mockProvider();
}
