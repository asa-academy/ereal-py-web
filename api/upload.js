import { handleUpload } from "@vercel/blob/client";
import { checkToken, json } from "./_auth.js";

// Subida directa de fotos y brochures desde la intranet (hasta 100 MB por archivo)
export async function POST(request) {
  const body = await request.json();
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!checkToken(clientPayload)) throw new Error("Sesión caducada. Vuelve a entrar.");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "application/pdf", "video/mp4"],
          maximumSizeInBytes: 100 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return json(result);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 400);
  }
}
