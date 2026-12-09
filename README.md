# Rolagem Final

Jogo de masmorra cooperativo inspirado em D&D 5e e one-shots, em que o jogo é o mestre.

**Jogar:** https://joaoweos.github.io/rolagem-final/ (no mesmo aparelho ou em sala online com convite por link).

```
npm install
npm run dev     # abre em http://localhost:8765
npm run sim     # simulação de balanceamento
```

A sala online usa o Supabase Realtime fora do Claude e a room do artifact dentro dele (`game/rede.js`). Cada push na `main` publica a pasta `game/` no GitHub Pages. Veja `CLAUDE.md` para a arquitetura completa.
