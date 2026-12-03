/*
 * Separa objetos JSON completos de un texto que llega en pedazos, sin depender de los saltos
 * de línea: sirve aunque la IA los escriba en varias líneas, entre ``` o separados por comas.
 */
export class JsonObjects {
  private buf = "";
  private depth = 0;
  private inStr = false;
  private esc = false;
  private start = -1;
  private pos = 0;

  push(chunk: string): string[] {
    this.buf += chunk;
    const out: string[] = [];
    for (; this.pos < this.buf.length; this.pos++) {
      const c = this.buf[this.pos];
      if (this.inStr) {
        if (this.esc) this.esc = false;
        else if (c === "\\") this.esc = true;
        else if (c === '"') this.inStr = false;
        continue;
      }
      if (c === '"') { if (this.depth > 0) this.inStr = true; }
      else if (c === "{") { if (this.depth === 0) this.start = this.pos; this.depth++; }
      else if (c === "}" && this.depth > 0) {
        this.depth--;
        if (this.depth === 0 && this.start >= 0) { out.push(this.buf.slice(this.start, this.pos + 1)); this.start = -1; }
      }
    }
    // Descartar lo ya leído para no acumular
    const keep = this.depth > 0 && this.start >= 0 ? this.start : this.pos;
    this.buf = this.buf.slice(keep); this.pos -= keep; if (this.start >= 0) this.start -= keep;
    return out;
  }
}
