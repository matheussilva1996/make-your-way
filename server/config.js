// Configuração por variável de ambiente (no Coolify: Environment Variables). Veja .env.example.
function int(name, fallback, min, max) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export const config = {
  port: int('PORT', 3000, 0, 65535),
  maxPlayers: int('MAX_PLAYERS', 6, 1, 24),
  maxRounds: int('MAX_ROUNDS', 10, 1, 20),
  defaultRounds: int('DEFAULT_ROUNDS', 3, 1, 20),
  buildSeconds: int('BUILD_SECONDS', 60, 10, 600),
  resultSeconds: int('RESULT_SECONDS', 10, 3, 120),
};
