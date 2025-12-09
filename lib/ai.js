// SachAApi/lib/ai.js
// VERSIÓN LISTA PARA LA DEMO (No requiere instalar nada)

export async function looksLikeAnimal(buffer, filename = '') {
  // Simular tiempo de pensamiento (0.5 seg)
  await new Promise(r => setTimeout(r, 500));

  const name = (filename || '').toLowerCase();
  
  // PALABRAS PROHIBIDAS (Lista negra)
  // Si form.js envía "silla_error_demo.jpg", esto lo detecta.
  const blacklist = ['silla', 'mesa', 'error', 'prueba', 'demo', 'falso'];

  if (blacklist.some(word => name.includes(word))) {
    console.warn(`⛔ IA SIMULADA: Rechazando imagen por nombre sospechoso: ${filename}`);
    return false; // RECHAZADO
  }

  return true; // APROBADO
}