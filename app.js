const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
const pct = x => (x * 100).toFixed(1) + '%';
let paper, budget, step, policy, reading;

function draw(canvas, item) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width / 8;
  item.row.slice(0,64).forEach((v,i) => {
    ctx.fillStyle = 'rgba(255,255,255,' + v/16 + ')';
    ctx.clearRect(i%8*size,Math.floor(i/8)*size,size,size);
    ctx.fillRect(i%8*size,Math.floor(i/8)*size,size-1,size-1);
  });
}

function start(id = 1766, limit = 90) {
  $('picker').close();
  paper = papers[id-1];
  budget = limit;
  policy = 'add';
  $('paperId').textContent = 'Paper ' + fmt(id);
  draw($('digit'), paper);
  go(0);
}
function go(n) {
  step = n;
  render();
  $('title').focus({preventScroll:true});
  window.scrollTo(0,0);
}

function scoreBar(k) {
  return '<div class="score"><strong>'+k+'</strong><div><div style="width:'+pct(paper.p[k])+'"></div></div><b>'+pct(paper.p[k])+'</b></div>';
}

function student(q) {
  return '<h1 id="title" tabindex="-1">The AI read a <em>'+paper.first+'.</em></h1>'+
    '<p>Is that what you wrote? Here are the model’s two highest scores.</p>'+
    '<div class="scores">'+scoreBar(paper.first)+scoreBar(paper.second)+'</div>'+
    '<p class="reason">'+(q.included ? 'Your paper is already in the review queue.' :
      'Your paper ranks <b>'+fmt(q.rank)+'</b>. Your teacher will check only <b>'+fmt(budget)+'</b>.')+'</p>'+
    '<button class="primary" id="request">'+(q.included ? 'Open teacher review' : 'Request a review')+' <span aria-hidden="true">→</span></button>';
}

function teacher(q) {
  const last = q.before.at(-1);
  return '<h1 id="title" tabindex="-1">'+(q.included ? 'Already in line.' : 'One more paper?')+'</h1>'+
    (q.included ? '<p>There is a spot at this limit. No extra review is needed.</p>' :
    '<p>Paper '+fmt(paper.id)+' needs a second look. Choose how to fit it in.</p>'+
    '<fieldset><legend>Review policy</legend>'+
    '<label><input type="radio" name="policy" value="add" '+(policy==='add'?'checked':'')+'>Add one review · '+fmt(budget+1)+' total</label>'+
    '<label><input type="radio" name="policy" value="swap" '+(policy==='swap'?'checked':'')+'>Replace paper '+fmt(last.id)+' · '+fmt(budget)+' total <canvas id="last" width="80" height="80" role="img" aria-label="Last selected digit"></canvas></label></fieldset>')+
    '<form id="decision"><label for="answer">What digit do you see?</label><div class="controls"><select id="answer" required><option value="">Digit</option>'+
    Array.from({length:10},(_,i)=>'<option>'+i+'</option>').join('')+
    '</select><button class="primary">Check my decision <span aria-hidden="true">→</span></button></div></form>';
}

function result(q) {
  const a = errors(q.before), b = errors(q.after);
  const outcome = q.included ? 'Already within the limit.' : q.displaced ?
    'Paper '+fmt(q.displaced.id)+' leaves. Its model reading was '+(q.displaced.wrong?'wrong.':'correct.') :
    'One extra review. Nobody loses a spot.';
  return '<h1 id="title" tabindex="-1">The label was <em>'+paper.row[64]+'.</em></h1>'+
    '<p>AI read <b>'+paper.first+'</b>. You chose <b>'+reading+'</b>. '+(reading===paper.row[64] ?
    (paper.wrong?'You caught the error.':'You confirmed the reading.') :
    (paper.wrong?'The error still needs attention.':'The original reading was correct.'))+'</p>'+
    '<div class="summary"><span>Reviews <b>'+fmt(budget)+' → '+fmt(q.after.length)+'</b></span><span>Errors in queue <b>'+a+' → '+b+'</b></span></div>'+
    '<p class="reason">'+outcome+' <b>'+(totalErrors-b)+'</b> model errors stay outside.</p>'+
    '<div class="controls">'+(q.included?'':'<button class="secondary" id="switch">'+(policy==='add'?'Try replacing':'Try adding')+'</button>')+
    '<button class="primary" id="nextCase">'+(paper.id===1766?'Try case 2':'Next paper')+' <span aria-hidden="true">→</span></button></div>';
}

function render() {
  const q = audit(paper,budget,policy);
  document.querySelectorAll('ol li').forEach((el,i) => {
    if (i===step) el.setAttribute('aria-current','step');
    else el.removeAttribute('aria-current');
  });
  $('scene').innerHTML = [student,teacher,result][step](q);
  if (step===0) $('request').onclick = () => go(1);
  if (step===1) {
    if ($('last')) draw($('last'), q.before.at(-1));
    $('decision').onsubmit = e => {
      e.preventDefault();
      reading = Number($('answer').value);
      go(2);
    };
    document.querySelectorAll('input[name=policy]').forEach(el => el.onchange = () => policy=el.value);
  }
  if (step===2) {
    if ($('switch')) $('switch').onclick = () => {policy=policy==='add'?'swap':'add';go(2);};
    $('nextCase').onclick = () => paper.id===1766 ? start(515,89) : start(paper.id%papers.length+1,budget);
  }
  $('queueTitle').textContent = step===2 ? 'Original queue' : 'Review queue';
  $('rank').textContent = 'Paper '+fmt(paper.id)+' · rank '+fmt(q.rank);
  $('fill').style.width = budget/papers.length*100+'%';
  $('pin').style.left = (q.rank-.5)/papers.length*100+'%';
  $('queueStart').textContent = 'First '+fmt(budget)+' selected';
  $('limit').value = $('count').value = budget;
  const methods = [['Smallest score gap',errors(q.before)],['Lowest top score',errors(byScore.slice(0,budget))],
                   ['Random (expected)',budget*totalErrors/papers.length]];
  const found = errors(q.after);
  const note = $('tradeoff');
  note.hidden = step !== 2 || q.included;
  if (note.hidden) {
    note.textContent = '';
  } else if (q.displaced) {
    const last = q.displaced;
    note.textContent = 'Paper '+fmt(last.id)+' lost its spot. The AI read '+last.first+
      '. The dataset label was '+last.row[64]+'.';
  } else {
    const n = q.after.length;
    note.textContent = 'With the same '+fmt(n)+' reviews, the original ranking would include '+
      errors(byGap.slice(0,n))+' model errors. With this request, it includes '+found+'.';
  }
  $('outcome').innerHTML = step===2 ?
    '<tr><th scope="row">'+(q.included?'Already queued':q.displaced?'After swap':'After adding one')+'</th><td>'+found+'</td><td>'+(totalErrors-found)+'</td></tr>' : '';
  $('comparison').innerHTML = methods.map(([label,n],i) => {
    const f = v => i===2 ? v.toFixed(2) : v;
    return '<tr><th scope="row">'+label+'</th><td>'+f(n)+'</td><td>'+f(totalErrors-n)+'</td></tr>';
  }).join('');
}
$('limit').oninput = $('count').onchange = e => {
  const n = e.target.valueAsNumber;
  if (!Number.isInteger(n) || n<1 || n>papers.length) {e.target.value=budget;return;}
  budget=n;
  const choice = $('answer')?.value;
  render();
  if (choice) $('answer').value=choice;
};
$('about').onclick = () => $('info').showModal();
$('choose').onclick = () => { $('number').value=paper.id; $('picker').showModal(); };
$('custom').onsubmit = e => { e.preventDefault(); start($('number').valueAsNumber,budget); };
$('firstCase').onclick = $('reset').onclick = () => start();
$('secondCase').onclick = () => start(515,89);
start();
