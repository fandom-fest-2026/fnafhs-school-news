// La web ya no usa Supabase: los datos vienen de la API propia en /api (PHP + MySQL en Hostinger).
// Las variables SUPABASE_* se mantienen solo porque el código las revisa antes de crear el cliente;
// no son claves de nada. Las credenciales de la base viven solo en el servidor.
window.SUPABASE_URL='api';
window.SUPABASE_ANON_KEY='no-key';
window.SUPABASE_STORAGE_BUCKET = 'article-images';
