import { describe, expect, it } from 'vitest';
import { itemLevel, listenProgress, listenWords, mcOrder, mcPick, mcStart, nextListenLevel, resultFor, spokenMatch, typedMatch } from '../listening';

describe('listening', () => {
  it('rates results by number of listens', () => {
    expect(resultFor(1, false)).toBe('perfect');
    expect(resultFor(2, false)).toBe('great');
    expect(resultFor(3, false)).toBe('good');
    expect(resultFor(2, true)).toBe('nice');
    // 다시 듣기를 다 써서 뜻이 보인 뒤에는 맞혀도 Nice Try
    expect(resultFor(4, false)).toBe('nice');
  });

  it('moves the listening level like the real app (+2 / 0 / -3)', () => {
    expect(nextListenLevel(41, 'perfect')).toBe(43);
    expect(nextListenLevel(41, 'great')).toBe(41);
    expect(nextListenLevel(41, 'good')).toBe(38);
    expect(nextListenLevel(2, 'nice')).toBe(1);
    expect(nextListenLevel(50, 'perfect')).toBe(50);
  });

  it('splits sentences into comparable words', () => {
    expect(listenWords("I heard that Jones is running again.").map((w) => w.key)).toEqual(['i', 'heard', 'that', 'jones', 'is', 'running', 'again']);
    expect(listenWords("Don't worry!")[0]).toMatchObject({ show: "Don't", key: "don't", type: 'dont', btn: "don't" });
    expect(listenWords("I'd rather not.").map((w) => w.btn)).toEqual(["I'd", 'rather', 'not']);
    expect(listenWords('Never regret it.').map((w) => w.btn)).toEqual(['never', 'regret', 'it']);
  });

  it('shuffles the choices only inside groups of four', () => {
    for (let n = 1; n <= 13; n++) {
      const ws = Array.from({ length: n }, (_, i) => ({ key: `w${i}` }));
      const order = mcOrder(ws);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      // 묶음(넷씩) 안에서만 섞인다
      order.forEach((w, k) => expect(Math.floor(w / 4)).toBe(Math.floor(k / 4)));
    }
  });

  it('gives a repeated word one button that stays until its last use', () => {
    // 실측 2026-12-24: 처음의 he 칸은 다섯째 낱말까지 그대로 남고, 그동안 나머지 세 칸에 둘째 묶음의 낱말 셋이 들어온다
    const ws = listenWords('He got so angry, he smashed his beer bottle on the bar.');
    const noShuffle = () => 0.999;
    expect(mcOrder(ws, noShuffle).map((i) => ws[i].btn)).toEqual(['he', 'got', 'so', 'angry', 'smashed', 'his', 'beer', 'bottle', 'on', 'the', 'bar']);
    let st = mcStart(ws, noShuffle);
    const btns = () => st.slots.map((s) => (s == null ? null : ws[s].btn));
    const pick = (done: number) => {
      const slot = st.slots.findIndex((s) => s != null && ws[s].key === ws[done].key);
      expect(slot).toBeGreaterThanOrEqual(0);
      st = mcPick(ws, st, slot, done);
    };
    [0, 1, 2, 3].forEach(pick);
    expect(btns()).toEqual(['he', 'smashed', 'his', 'beer']);
    pick(4);
    expect(btns()).toEqual(['bottle', 'smashed', 'his', 'beer']);
    [5, 6, 7, 8, 9, 10].forEach(pick);
    expect(btns()).toEqual([null, null, null, 'bar']);
    pick(11);
    expect(btns()).toEqual([null, null, null, null]);
  });

  it('always keeps the next word among the four choices', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 14);
      const kinds = 1 + Math.floor(rnd() * 9);
      const ws = Array.from({ length: n }, () => ({ key: `w${Math.floor(rnd() * kinds)}` }));
      let st = mcStart(ws, rnd);
      for (let done = 0; done < n; done++) {
        const slot = st.slots.findIndex((s) => s != null && ws[s].key === ws[done].key);
        expect(slot).toBeGreaterThanOrEqual(0);
        // 같은 낱말이 두 칸에 있지 않다
        const shown = st.slots.filter((s) => s != null).map((s) => ws[s as number].key);
        expect(new Set(shown).size).toBe(shown.length);
        st = mcPick(ws, st, slot, done);
      }
      expect(st.slots.every((s) => s == null)).toBe(true);
      expect(st.queue).toEqual([]);
    }
  });

  it('fills the progress bar by letters with a short lead', () => {
    const ws = listenWords('I always need subtitles when I watch foreign films.');
    expect(listenProgress(ws, 0)).toBe(0);
    expect(listenProgress(ws, 9)).toBe(1);
    // 실측: 4낱말 뒤 138 / 269.67, 8낱말 뒤 239.67 / 269.67
    expect(listenProgress(ws, 4) * 269.67).toBeCloseTo(138, -1);
    expect(listenProgress(ws, 8) * 269.67).toBeCloseTo(239.67, -1);
  });

  it('accepts a typed word the moment it is complete', () => {
    const ws = listenWords("That's a chapter of my life I'd rather not talk about.");
    expect(typedMatch(ws, 0, 'that')).toEqual({ take: 0, rest: 'that' });
    expect(typedMatch(ws, 0, 'thats')).toEqual({ take: 1, rest: '' });
    expect(typedMatch(ws, 6, 'id')).toEqual({ take: 1, rest: '' });
    expect(typedMatch(ws, 1, 'xb')).toEqual({ take: 0, rest: 'xb' });
    // 붙여 쓴 글자도 낱말마다 잘라 받는다
    expect(typedMatch(ws, 1, 'achap')).toEqual({ take: 1, rest: 'chap' });
    // 하이픈으로 이은 낱말은 하이픈 없이 친다
    const h = listenWords('She is an up-and-coming star.');
    expect(typedMatch(h, 3, 'upandcoming')).toEqual({ take: 1, rest: '' });
  });

  it('counts spoken words in order from the current word', () => {
    const ws = listenWords('Mom bought two giant bottles.');
    expect(spokenMatch(ws, 0, 'mom bought too giant')).toBe(2);
    expect(spokenMatch(ws, 2, 'two giant bottles')).toBe(3);
    expect(spokenMatch(ws, 2, 'mom bought two giant')).toBe(2);
    expect(spokenMatch(ws, 0, 'hello')).toBe(0);
  });

  it('maps word levels to 1~50', () => {
    expect(itemLevel(1, 4)).toBe(1);
    expect(itemLevel(30, 14)).toBe(50);
    expect(itemLevel(10, 6)).toBe(14);
  });
});
