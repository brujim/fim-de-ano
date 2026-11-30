/**
 * Sorteio do amigo secreto.
 *
 * Embaralha os participantes (Fisher–Yates com crypto) e liga cada um ao
 * próximo da fila, fechando um ciclo único. Isso garante que:
 *  - ninguém tira a si mesmo;
 *  - todo mundo dá e recebe exatamente um presente;
 *  - não há "pares fechados" (A↔B) quando há 3+ pessoas.
 */
export function drawPairs(userIds: string[]): { giverId: string; receiverId: string }[] {
  if (new Set(userIds).size !== userIds.length) {
    throw new Error("Participantes duplicados");
  }
  if (userIds.length < 3) {
    throw new Error("São necessárias pelo menos 3 pessoas para o sorteio");
  }
  const shuffled = [...userIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.map((giverId, i) => ({
    giverId,
    receiverId: shuffled[(i + 1) % shuffled.length],
  }));
}

function randomInt(maxExclusive: number): number {
  // rejeição para evitar viés de módulo
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let n: number;
  do {
    crypto.getRandomValues(buf);
    n = buf[0];
  } while (n >= limit);
  return n % maxExclusive;
}
