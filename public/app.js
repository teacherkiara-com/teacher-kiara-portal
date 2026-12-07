const paths = {
  logo:'<path d="M12 5c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v14"/><path d="M6 8h2m8 0h2"/>',
  home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  lessons:'<path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14M8 7h8m-8 4h6"/>',
  homework:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-6 7h6m-6 5h6"/>',
  materials:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9H3z"/>',
  progress:'<path d="M4 4v16h16M8 15l4-4 3 2 5-6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  external:'<path d="M7 17 17 7M7 7h10v10"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const date = value => new Intl.DateTimeFormat('en-GB', { day:'numeric', month:'short', timeZone:'UTC' }).format(new Date(value + 'T00:00:00Z'));
const pages = { overview:'Overview', lessons:'My lessons', homework:'Homework', materials:'Materials', progress:'Progress', booking:'Book a lesson' };
const pageIcons = { overview:'home', lessons:'lessons', homework:'homework', materials:'materials', progress:'progress', booking:'calendar' };
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
let student;
let loginOnly = false;
let mobileOpen = false;
const currentPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
const logo = `<a href="#overview" class="brand"><span class="brand-icon">${icon('logo')}</span><span>Teacher Kiara<small>STUDENT PORTAL</small></span></a>`;
const complete = item => student.completedHomework.includes(item.id);
const initials = () => student.name.split(/\s+/).slice(0, 2).map(part => part[0]).join('');
async function request(path, data) {
  const response = await fetch('/api/' + path, data === undefined ? undefined : {
    method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Unable to complete your request.');
  return result;
}
const button = (label, href, glyph = 'arrow') => `<a class="button" href="${href}">${label}${icon(glyph)}</a>`;
const progress = (value, label) => `<progress value="${value}" max="100" aria-label="${escape(label)}"></progress>`;
const sessionPercent = () => Math.min(100, Math.round(100 * student.completedLessons / (student.totalLessons || 1)));
function stats() {
  const total = student.homework.filter(item => !complete(item)).length;
  return `<div class="stats">
    <article class="card stat"><span class="tile">${icon('lessons')}</span><span>Lessons remaining</span><strong>${Math.max(0, student.totalLessons - student.completedLessons)}</strong><small>of ${student.totalLessons} lessons in your package</small></article>
    <article class="card stat"><span class="tile sand">${icon('homework')}</span><span>Open homework</span><strong>${total}</strong><small>${total === 1 ? 'assignment to complete' : 'assignments to complete'}</small></article>
    <article class="card stat"><span class="tile mint">${icon('progress')}</span><span>Lesson progress</span><strong>${sessionPercent()}<em>%</em></strong>${progress(sessionPercent(), 'Lessons completed')}</article>
  </div>`;
}
function homeworkRows() {
  return student.homework.map(item => `<button class="row" data-assignment="${escape(item.id)}"><span class="tile sand">${icon(complete(item) ? 'check' : 'homework')}</span><span class="row-copy"><b>${escape(item.title)}</b><small>${escape(item.lesson)}</small></span><span class="due">${complete(item) ? 'Complete' : 'Due ' + date(item.due)}</span>${icon('chevron')}</button>`).join('') || '<p class="empty">You have no assignments yet.</p>';
}
function materialRows() {
  return student.materials.map(item => `<a class="row" href="/api/materials/${encodeURIComponent(item.id)}" download aria-label="Download ${escape(item.title)}"><span class="tile mint">${icon('file')}</span><span class="row-copy"><b>${escape(item.title)}</b><small>${escape(item.detail)} · ${escape(item.filename.split('.').pop().toUpperCase())}</small></span>${icon('download')}</a>`).join('') || '<p class="empty">Your lesson materials will appear here.</p>';
}
function nextLesson() {
  const lesson = student.nextLesson;
  return `<section class="card next"><div class="section-head"><h2>Next lesson</h2><span class="tile">${icon('calendar')}</span></div>
    ${lesson ? `<div class="lesson"><div class="date"><b>${Number(lesson.date.slice(-2))}</b><small>${date(lesson.date).split(' ').at(-1).toUpperCase()}</small></div><div><b>${escape(lesson.title)}</b><small>${icon('clock')} ${escape(lesson.time)}</small></div></div>` : '<p class="empty">You have no upcoming lessons.</p>'}
    ${button('Manage booking', '#booking', 'external')}</section>`;
}
const heading = (title, href) => `<div class="section-head"><h2>${title}</h2>${href ? `<a class="text-link" href="${href}">View all ${icon('arrow')}</a>` : ''}</div>`;
function overview() {
  return `<section class="hero"><div><p class="eyebrow"><span></span> YOUR LEARNING SPACE</p><h1>Welcome back, ${escape(student.name.split(/\s+/)[0])}.</h1><p>Pick up where you left off and see what’s next in your lessons.</p></div></section>
  ${stats()}
  <div class="dashboard-grid">
    ${nextLesson()}
    <section class="card panel">${heading('Homework','#homework')}${homeworkRows()}</section>
    <section class="card panel">${heading('Teaching materials','#materials')}${materialRows()}</section>
    <section class="card panel">${heading('Your progress','#progress')}<p class="level">Current level <b>${escape(student.level)}</b></p>${student.skills.slice(0,2).map(skillRow).join('')}</section>
  </div>`;
}
function skillRow(skill) {
  return `<div class="skill"><div><span>${escape(skill.name)}</span><b>${escape(skill.value)}%</b></div>${progress(skill.value, skill.name)}</div>`;
}
function bookingLink() {
  try {
    const url = new URL(student.bookingUrl);
    if (['https:', 'http:'].includes(url.protocol)) return `<a class="button primary" href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">Open booking calendar ${icon('external')}</a>`;
  } catch {}
  return '<p class="empty">Your booking link will appear here once Teacher Kiara adds it.</p>';
}
function pageBody(page) {
  if (page === 'overview') return overview();
  let body;
  if (page === 'lessons') body = `${stats()}<div class="detail">${nextLesson()}</div>`;
  if (page === 'homework') body = `<section class="card panel detail">${heading('Assignments')}${homeworkRows()}</section>`;
  if (page === 'materials') body = `<section class="card panel detail">${heading('Your downloads')}${materialRows()}</section>`;
  if (page === 'progress') body = `<section class="card panel detail">${heading('Lesson package')}<p class="level"><b>${student.completedLessons} of ${student.totalLessons}</b> lessons completed</p>${progress(sessionPercent(), 'Lessons completed')}</section>
    <section class="card panel detail">${heading('Language skills')}<p class="level">Current level <b>${escape(student.level)}</b></p>${student.skills.map(skillRow).join('')}</section>`;
  if (page === 'booking') body = `<section class="card panel detail">${heading('Booking calendar')}<p>Schedule or manage your lessons with Teacher Kiara.</p>${bookingLink()}</section>`;
  return `<h1 class="page-title">${pages[page]}</h1>${body}`;
}
function render() {
  if (!student || loginOnly) {
    app.innerHTML = `<main class="login"><div class="card login-card">${logo}<h1>Student sign in</h1><p>Access your lessons and learning materials.</p><form id="login"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><p class="error" role="alert"></p><button class="button primary">Sign in ${icon('arrow')}</button></form>${student?.demo ? '<p class="demo-info">Demo account · sophie@example.com<br>Password · WelcomeKiara!</p><button class="text-link" data-action="demo">Back to demo</button>' : ''}</div></main>`;
    return;
  }
  const page = currentPage();
  const nav = key => `<a href="#${key}" ${key === page ? 'aria-current="page"' : ''}>${icon(pageIcons[key])}${pages[key]}${key === 'booking' ? icon('external') : ''}</a>`;
  app.innerHTML = `<div class="layout"><aside class="sidebar ${mobileOpen ? 'open' : ''}">${logo}<nav aria-label="Student portal"><p>WORKSPACE</p>${['overview','lessons','homework','materials','progress'].map(nav).join('')}<p class="nav-break">SCHEDULING</p>${nav('booking')}</nav>
  <div class="sidebar-foot"><a href="https://teacherkiara.com">teacherkiara.com ${icon('external')}</a></div></aside>
  <div class="workspace"><header class="topbar"><div><button class="menu" data-action="menu" aria-label="Toggle navigation" aria-expanded="${mobileOpen}">${icon('menu')}</button><span>Student portal</span>${icon('chevron')}<b>${pages[page]}</b></div>
  <button class="account" data-action="account"><span class="avatar">${escape(initials())}</span><span><b>${escape(student.name)}</b><small>${student.signedIn ? 'Student' : 'Demo student'}</small></span>${icon('chevron')}</button></header>
  <main class="content" id="main">${pageBody(page)}</main></div></div>`;
}
async function load() {
  try { student = await request('session'); } catch { student = null; }
  render();
}
function showDialog(content) {
  dialog.innerHTML = `<div class="modal">${content}<button class="close" data-action="close" aria-label="Close">×</button></div>`;
  if (!dialog.open) dialog.showModal();
}
app.addEventListener('submit', async event => {
  if (event.target.id !== 'login') return;
  event.preventDefault();
  const form = event.target;
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    await request('login', Object.fromEntries(new FormData(form)));
    loginOnly = false;
    await load();
  } catch (error) {
    form.querySelector('.error').textContent = error.message;
    submit.disabled = false;
  }
});
function showAssignment(item) {
  showDialog(`<p class="eyebrow">${escape(item.lesson)} · DUE ${date(item.due)}</p><h2>${escape(item.title)}</h2><p>${escape(item.instructions)}</p><p class="error" role="alert"></p><button class="button primary" data-action="complete" data-id="${escape(item.id)}">${complete(item) ? 'Mark as incomplete' : 'Mark as complete'} ${icon('check')}</button>`);
}
document.addEventListener('click', async event => {
  const target = event.target.closest('[data-action], [data-assignment], nav a');
  if (!target) return;
  if (target.matches('nav a')) {
    if (mobileOpen) { mobileOpen = false; render(); }
    return;
  }
  if (target.dataset.assignment) return showAssignment(student.homework.find(item => item.id === target.dataset.assignment));
  const action = target.dataset.action;
  if (action === 'menu') { mobileOpen = !mobileOpen; render(); app.querySelector('.menu').focus(); }
  if (action === 'demo') { loginOnly = false; render(); }
  if (action === 'account') showDialog(`<h2>${escape(student.name)}</h2><p>${escape(student.signedIn ? student.email : 'You’re viewing the sample student account.')}</p><p class="error" role="alert"></p><button class="button primary" data-action="${student.signedIn ? 'logout' : 'signin'}">${student.signedIn ? 'Sign out' : 'Sign in'} ${icon('arrow')}</button>`);
  if (action === 'close') dialog.close();
  if (action === 'signin') { dialog.close(); loginOnly = true; render(); }
  if (action === 'logout') {
    target.disabled = true;
    try {
      await request('logout', {});
      dialog.close();
      loginOnly = true;
      await load();
    } catch (error) { dialog.querySelector('.error').textContent = error.message; target.disabled = false; }
  }
  if (action === 'complete') {
    const item = student.homework.find(assignment => assignment.id === target.dataset.id);
    const value = !complete(item);
    target.disabled = true;
    try {
      if (student.signedIn) await request('homework', { id:item.id, complete:value });
      student.completedHomework = value ? [...student.completedHomework, item.id] : student.completedHomework.filter(id => id !== item.id);
      dialog.close();
      render();
      [...app.querySelectorAll('[data-assignment]')].find(row => row.dataset.assignment === item.id)?.focus();
    } catch (error) { dialog.querySelector('.error').textContent = error.message; target.disabled = false; }
  }
});
window.addEventListener('hashchange', () => { mobileOpen = false; render(); window.scrollTo(0, 0); });
load();
