// =====================================================
//  CONEXIÓN CON SUPABASE
//  Los dos datos se copian de Supabase:
//  Project Settings > Data API (URL)  y  Project Settings > API Keys (anon / publishable)
//  ⚠️ Usar SOLO la llave "anon" o "publishable", NUNCA la "service_role".
// =====================================================
const SUPABASE_URL = "https://pruzdcscbmsbhfpxnilo.supabase.co";
const SUPABASE_KEY = "sb_publishable_qZcHnBCPqAFCrld0AOSn8g_chW5mgq8";

// Se crea el cliente que se usa en todos los demás archivos .js
// (la sesión se guarda en el navegador, por eso no pide la contraseña cada vez)
const supabaseCliente = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Nombres usados en la base de datos
const TABLA = "mitzi_soriano_vasquez";
const BUCKET = "documentos";
