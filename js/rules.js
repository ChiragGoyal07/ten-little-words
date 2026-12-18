/* the one rule of the game. letters that match exactly are hearts first; then each
   remaining letter is honey only while the answer still has an unmatched copy of it. */
export function score(guess, answer) {
  const n = answer.length;
  const out = Array(n).fill('absent');
  const left = {};
  for (let i = 0; i < n; i++) {
    if (guess[i] === answer[i]) out[i] = 'correct';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < n; i++) {
    if (out[i] === 'correct') continue;
    if (left[guess[i]] > 0) {
      out[i] = 'present';
      left[guess[i]] -= 1;
    }
  }
  return out;
}
