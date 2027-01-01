/* Tap a skill, and the jobs and projects where it was used light up. What goes with what is written in index.html. */
{
const rows = document.querySelector('.rows'), proof = document.getElementById('proof'), home = proof.parentElement, next = proof.nextElementSibling, told = proof.querySelector('.told'), said = document.getElementById('said'), first = told.textContent;
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], JOBS = ['nit', 'prs', 'qmax'], narrow = matchMedia('(max-width: 1000px)'); let now = null;
const count = (n, w) => n ? `${NUM[n]} ${w}${n > 1 ? 's' : ''}` : '';
function put() {        /* beside the list on wide screens, under the chosen row on narrow ones */
  const row = now && now.closest('.rows > div'), at = now && now.getBoundingClientRect().top;
  if (narrow.matches && row) { if (row.nextElementSibling !== proof) row.after(proof); } else if (proof.parentElement !== home) home.insertBefore(proof, next);
  if (now) { const moved = now.getBoundingClientRect().top - at; if (moved) scrollBy({ top: moved, behavior: 'instant' }); }
}
function show(b) {
  if (now) now.setAttribute('aria-pressed', 'false'); now = b === now ? null : b; const on = now ? now.dataset.in.split(' ').filter(Boolean) : [], jobs = on.filter(k => JOBS.includes(k)).length, work = on.length - jobs;
  if (now) now.setAttribute('aria-pressed', 'true'); let n = 0; proof.classList.toggle('on', !!now);
  proof.querySelectorAll('[data-k]').forEach(e => { const v = on.includes(e.dataset.k); e.classList.toggle('lit', v); e.style.transitionDelay = v ? n++ * 55 + 'ms' : ''; });
  const name = now && now.textContent.replace(/ \(.*/, ''), used = [count(jobs, 'job'), count(work, 'project')].filter(Boolean).join(' and '), also = now && now.dataset.also || '';
  told.textContent = now ? `${name}: ${used ? `used in ${used}. ` : ''}${used ? also : also[0].toLowerCase() + also.slice(1)}`.trim() : first; said.textContent = now ? told.textContent : ''; put(); if (now && window.Sound) Sound.tick(on.length);
}
rows.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b); }); narrow.addEventListener('change', put);
}
