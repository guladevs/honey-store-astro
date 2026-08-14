import { env } from "cloudflare:workers";
import { CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL } from "astro:env/server";

export interface ContactMessage {
  nombre: string;
  apellido: string;
  email: string;
  mensaje: string;
}

// El subject es una cabecera del mail: un salto de línea en el nombre podría
// partirla en dos. Normalizar los espacios es barato y cierra la puerta.
function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

// CONTACT_FROM_EMAIL viene como "Nombre <direccion@dominio>" (el mismo formato
// que usa un header From). El binding de Cloudflare pide el nombre y la
// dirección por separado (o solo la dirección, sin nombre), así que lo
// partimos acá en vez de duplicar el secreto en dos variables.
function parseFromAddress(
  value: string,
): string | { email: string; name: string } {
  const match = value.match(/^(.*)<(.+)>$/);
  if (!match) return value.trim();

  return {
    name: match[1].trim().replace(/^"|"$/g, ""),
    email: match[2].trim(),
  };
}

export async function sendContactEmail(message: ContactMessage): Promise<void> {
  const senderName = singleLine(`${message.nombre} ${message.apellido}`);
  const from = parseFromAddress(CONTACT_FROM_EMAIL);

  await env.EMAIL.send({
    to: CONTACT_TO_EMAIL,
    from,
    // Con esto respondés desde tu bandeja y le llega al visitante. El "from"
    // no puede ser su dirección: el dominio no es nuestro y SPF lo rebota.
    replyTo: message.email,
    subject: `Consulta de ${senderName}`,
    // Solo texto plano. En HTML habría que escapar el mensaje del visitante
    // para que no inyecte markup en nuestra bandeja; no vale la pena.
    text: [
      `Nombre: ${senderName}`,
      `Email: ${message.email}`,
      "",
      message.mensaje,
    ].join("\n"),
  });
}
