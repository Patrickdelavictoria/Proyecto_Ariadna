// Cabeceras y respuestas JSON que comparten app.js y las piezas de /api.
export const headers = { "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" };
export const json = (data, status = 200) => Response.json(data, { headers, status });
export const fail = (error, status = 400) => json({ error }, status);
