// Only the 64 pixel counts enter the classifier. Labels are for evaluation.
function classify(row, i) {
  const logits = digits.weights.map((w, c) =>
    w.reduce((z, weight, k) => z + weight * row[k] / 16, digits.bias[c]));
  const max = Math.max(...logits);
  const exp = logits.map(z => Math.exp(z - max));
  const sum = exp.reduce((a,b) => a+b);
  const p = exp.map(x => x / sum);
  const [first, second] = p.map((_,k) => k).sort((a,b) => p[b]-p[a]);
  return {id:i+1, row, p, first, second, score:p[first], gap:p[first]-p[second], wrong:first !== row[64]};
}

const papers = digits.rows.map(classify);
const byGap = [...papers].sort((a,b) => a.gap-b.gap);
const byScore = [...papers].sort((a,b) => a.score-b.score);
const errors = list => list.filter(x => x.wrong).length;
const totalErrors = errors(papers);
function audit(paper, budget, policy) {
  const before = byGap.slice(0,budget);
  const included = before.includes(paper);
  const displaced = !included && policy === 'swap' ? before[budget-1] : null;
  const after = included ? before : [...before.slice(0, budget - Number(!!displaced)), paper];
  return {before, after, displaced, included, rank:byGap.indexOf(paper)+1};
}
