// Configuração pública do site. Só a URL do projeto Supabase e a chave publishable (anon):
// essa chave foi feita para ficar no navegador e só dá acesso ao Realtime em canais públicos.
// NUNCA coloque aqui a service_role nem outra chave secreta.
// Sem estes valores, fora do artifact do Claude o modo online some e só o "mesmo aparelho" aparece.
window.RF_CONFIG={
  SUPABASE_URL:'https://uuqhioxibixmpjonjybx.supabase.co',
  SUPABASE_KEY:'sb_publishable_tPA7pEdDtJJTpDdaYERGrA_A-EU8OHO'
};
