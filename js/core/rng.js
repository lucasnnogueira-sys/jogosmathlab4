/* =====================================================================
   js/core/rng.js — gerador pseudoaleatório com semente (PRNG)
   ---------------------------------------------------------------------
   Todos os jogos sorteiam SÓ por aqui. A semente é um texto, como
   "DAILY-2026-12-05" (desafio do dia) ou "PROF8492" (desafio do
   professor). O texto vira um número (hash) e o número alimenta o
   Mulberry32. Mesma semente = mesma sequência em qualquer aparelho,
   então o tabuleiro, as peças e os valores saem idênticos.
   ===================================================================== */
(function (JM) {
  'use strict';

  /** Texto → número de 32 bits (hash no estilo cyrb53, reduzido a 32 bits). */
  function hashSeed(text) {
    const str = String(text);
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h1 ^ h2) >>> 0;
  }

  /** Mulberry32: a mesma semente gera sempre a mesma sequência de números entre 0 e 1. */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Ferramentas de sorteio a partir de uma fonte de números. */
  function make(rnd = Math.random) {
    return {
      rnd,
      int: (min, max) => Math.floor(rnd() * (max - min + 1)) + min,
      pick: (list) => list[Math.floor(rnd() * list.length)],
      chance: (p = 0.5) => rnd() < p,
      shuffle(list) {                       // Fisher–Yates (embaralha no lugar)
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
      },
    };
  }

  /** Sorteio a partir de uma semente em texto. */
  const fromSeed = (text) => make(mulberry32(hashSeed(text)));

  /** Semente nova para uma partida comum (ex.: "R5K2F9QX"). */
  function randomSeed() {
    let n;
    try {
      n = crypto.getRandomValues(new Uint32Array(1))[0];
    } catch (e) {
      n = Math.floor(Math.random() * 4294967296);
    }
    return `R${n.toString(36).toUpperCase()}`;
  }

  JM.rng = { hashSeed, mulberry32, make, fromSeed, randomSeed, any: make() };
})(window.JM);
