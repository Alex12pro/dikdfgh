import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const MAX_DIM = 1800;
const topStatus = document.getElementById('topStatus');
const homeView = document.getElementById('homeView');
const editorView = document.getElementById('editorView');
const goHomeBtn = document.getElementById('goHomeBtn');
const goEditorBtn = document.getElementById('goEditorBtn');
const authStatePill = document.getElementById('authStatePill');
const signedOutView = document.getElementById('signedOutView');
const signedInView = document.getElementById('signedInView');
const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const avatar = document.getElementById('avatar');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const signupEmail = document.getElementById('signupEmail');
const signupPassword = document.getElementById('signupPassword');
const loginBtn = document.getElementById('loginBtn');
const googleBtn = document.getElementById('googleBtn');
const signupBtn = document.getElementById('signupBtn');
const signOutBtn = document.getElementById('signOutBtn');
const tabs = [...document.querySelectorAll('.tab')];
const loginPanel = document.getElementById('loginPanel');
const signupPanel = document.getElementById('signupPanel');
const newProjectBtn = document.getElementById('newProjectBtn');
const demoProjectBtn = document.getElementById('demoProjectBtn');
const projectSearch = document.getElementById('projectSearch');
const projectsGrid = document.getElementById('projectsGrid');
const saveStatePill = document.getElementById('saveStatePill');
const projectNameInput = document.getElementById('projectNameInput');
const saveProjectBtn = document.getElementById('saveProjectBtn');
const deleteProjectBtn = document.getElementById('deleteProjectBtn');
const imageInput = document.getElementById('imageInput');
const replaceImageBtn = document.getElementById('replaceImageBtn');
const fitBtn = document.getElementById('fitBtn');
const actualBtn = document.getElementById('actualBtn');
const exportPngBtn = document.getElementById('exportPngBtn');
const toolPill = document.getElementById('toolPill');
const imagePill = document.getElementById('imagePill');
const projectIdPill = document.getElementById('projectIdPill');
const toggleMaskBtn = document.getElementById('toggleMaskBtn');
const clearMaskBtn = document.getElementById('clearMaskBtn');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');
const resetBtn = document.getElementById('resetBtn');
const sizeRange = document.getElementById('sizeRange');
const strengthRange = document.getElementById('strengthRange');
const falloffRange = document.getElementById('falloffRange');
const sharpRange = document.getElementById('sharpRange');
const sizeVal = document.getElementById('sizeVal');
const strengthVal = document.getElementById('strengthVal');
const falloffVal = document.getElementById('falloffVal');
const sharpVal = document.getElementById('sharpVal');
const canvasWrap = document.getElementById('canvasWrap');
const stage = document.getElementById('stage');
const mainCanvas = document.getElementById('mainCanvas');
const overlayCanvas = document.getElementById('overlayCanvas');
const brush = document.getElementById('brush');
const ctx = mainCanvas.getContext('2d', { willReadFrequently: true });
const octx = overlayCanvas.getContext('2d');
const toolBtns = [...document.querySelectorAll('.toolBtn')];

const state = {
  supabase: null,
  session: null,
  currentProjectId: null,
  tool: 'push',
  scale: 1,
  hasImage: false,
  originalDataUrl: null,
  maskCanvas: document.createElement('canvas'),
  showMask: true,
  hasMaskPixels: false,
  isDragging: false,
  lastPos: null,
  undo: [],
  redo: [],
  autosaveTimer: null,
  projects: []
};
const maskCtx = state.maskCanvas.getContext('2d', { willReadFrequently: true });

function notify(message, isError = false) {
  topStatus.textContent = message;
  topStatus.style.borderColor = isError ? 'rgba(255,111,125,.36)' : 'rgba(114,168,255,.22)';
  topStatus.style.background = isError ? 'rgba(255,111,125,.12)' : 'rgba(114,168,255,.1)';
}

function slug(s) {
  return String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function setAuthTab(name) {
  tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.authTab === name));
  loginPanel.classList.toggle('hidden', name !== 'login');
  signupPanel.classList.toggle('hidden', name !== 'signup');
}

tabs.forEach(tab => tab.addEventListener('click', () => setAuthTab(tab.dataset.authTab)));

function setTool(tool) {
  state.tool = tool;
  toolPill.textContent = `Tool: ${({ push:'Push', smear:'Smear', twirl:'Twirl', pinch:'Pinch', bulge:'Bulge', mask:'Mask Paint', eraseMask:'Erase Mask' }[tool]) || tool}`;
  toolBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.tool === tool));
}

toolBtns.forEach(btn => btn.addEventListener('click', () => setTool(btn.dataset.tool)));

function updateBrushUI() {
  sizeVal.textContent = sizeRange.value;
  strengthVal.textContent = Number(strengthRange.value).toFixed(2);
  falloffVal.textContent = Number(falloffRange.value).toFixed(2);
  sharpVal.textContent = Number(sharpRange.value).toFixed(2);
  const px = Number(sizeRange.value) * state.scale;
  brush.style.width = `${px}px`;
  brush.style.height = `${px}px`;
}
[sizeRange, strengthRange, falloffRange, sharpRange].forEach(el => el.addEventListener('input', updateBrushUI));
updateBrushUI();

function showHome() {
  homeView.classList.remove('hidden');
  editorView.classList.add('hidden');
  goEditorBtn.classList.toggle('hidden', !state.currentProjectId);
  renderProjects();
}

function showEditor() {
  homeView.classList.add('hidden');
  editorView.classList.remove('hidden');
  goEditorBtn.classList.remove('hidden');
  setTimeout(fitView, 30);
}

goHomeBtn.addEventListener('click', showHome);
goEditorBtn.addEventListener('click', showEditor);

function requireConfig() {
  const cfg = window.SUPABASE_CONFIG || {};
  return Boolean(cfg.url && cfg.anonKey);
}

async function initSupabase() {
  if (!requireConfig()) {
    notify('Add your Supabase URL and anon key to config.js', true);
    authStatePill.textContent = 'Setup needed';
    return;
  }

  state.supabase = createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  const { data: { session } } = await state.supabase.auth.getSession();
  state.session = session;
  renderAuth();
  await refreshProjects();

  state.supabase.auth.onAuthStateChange(async (_event, session) => {
    state.session = session;
    renderAuth();
    await refreshProjects();
  });
}

function renderAuth() {
  if (state.session?.user) {
    authStatePill.textContent = 'Signed in';
    signedOutView.classList.add('hidden');
    signedInView.classList.remove('hidden');
    profileName.textContent = state.session.user.user_metadata?.full_name || state.session.user.email?.split('@')[0] || 'User';
    profileEmail.textContent = state.session.user.email || '';
    avatar.textContent = profileName.textContent.charAt(0).toUpperCase();
    notify('Ready');
  } else {
    authStatePill.textContent = 'Signed out';
    signedOutView.classList.remove('hidden');
    signedInView.classList.add('hidden');
    notify(requireConfig() ? 'Ready' : 'Add Supabase config', !requireConfig());
  }
}

async function signIn() {
  try {
    notify('Signing in');
    const { error } = await state.supabase.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });
    if (error) throw error;
    notify('Signed in');
  } catch (err) {
    notify(err.message || 'Could not sign in', true);
  }
}

async function signUp() {
  try {
    notify('Creating account');
    const { error } = await state.supabase.auth.signUp({
      email: signupEmail.value.trim(),
      password: signupPassword.value
    });
    if (error) throw error;
    notify('Account created. Check your email if confirmation is enabled.');
  } catch (err) {
    notify(err.message || 'Could not create account', true);
  }
}

async function signInWithGoogle() {
  try {
    notify('Opening Google sign in');
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await state.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) throw error;
  } catch (err) {
    notify(err.message || 'Could not start Google sign in', true);
  }
}

async function signOut() {
  try {
    const { error } = await state.supabase.auth.signOut();
    if (error) throw error;
    state.projects = [];
    state.currentProjectId = null;
    renderProjects();
    showHome();
    notify('Signed out');
  } catch (err) {
    notify(err.message || 'Could not sign out', true);
  }
}

loginBtn.addEventListener('click', signIn);
signupBtn.addEventListener('click', signUp);
googleBtn.addEventListener('click', signInWithGoogle);
signOutBtn.addEventListener('click', signOut);

async function refreshProjects() {
  if (!state.session?.user || !state.supabase) {
    state.projects = [];
    renderProjects();
    return;
  }
  const { data, error } = await state.supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    notify(error.message, true);
    return;
  }

  state.projects = data || [];
  renderProjects();
}

function renderProjects() {
  const term = projectSearch.value.trim().toLowerCase();
  const projects = state.projects.filter(p => !term || (p.name || '').toLowerCase().includes(term));

  if (!state.session?.user) {
    projectsGrid.innerHTML = `<div class="project-card"><div class="meta"><h3>Sign in to use cloud projects</h3><div class="muted">Your saved edits will appear here after you sign in.</div></div></div>`;
    return;
  }

  if (!projects.length) {
    projectsGrid.innerHTML = `<div class="project-card"><div class="meta"><h3>No projects yet</h3><div class="muted">Create a new project to start editing.</div></div></div>`;
    return;
  }

  projectsGrid.innerHTML = '';
  projects.forEach(project => {
    const card = document.createElement('div');
    card.className = 'project-card';
    card.innerHTML = `
      <div class="thumb">${project.image_data_url ? `<img src="${project.image_data_url}" alt="">` : 'No preview'}</div>
      <div class="meta">
        <h3>${escapeHtml(project.name || 'Untitled project')}</h3>
        <div class="muted">Updated ${new Date(project.updated_at).toLocaleString()}</div>
        <div class="row wrap" style="margin-top:12px">
          <button class="btn small open-project" data-id="${project.id}">Open</button>
          <button class="btn small duplicate-project" data-id="${project.id}">Duplicate</button>
        </div>
      </div>`;
    projectsGrid.appendChild(card);
  });

  projectsGrid.querySelectorAll('.open-project').forEach(btn => btn.addEventListener('click', () => openProject(btn.dataset.id)));
  projectsGrid.querySelectorAll('.duplicate-project').forEach(btn => btn.addEventListener('click', () => duplicateProject(btn.dataset.id)));
}

projectSearch.addEventListener('input', renderProjects);

function blankCanvasState() {
  mainCanvas.width = 1;
  mainCanvas.height = 1;
  overlayCanvas.width = 1;
  overlayCanvas.height = 1;
  stage.style.width = '1px';
  stage.style.height = '1px';
  maskCtx.clearRect(0, 0, state.maskCanvas.width, state.maskCanvas.height);
  state.maskCanvas.width = 1;
  state.maskCanvas.height = 1;
  ctx.clearRect(0, 0, 1, 1);
  octx.clearRect(0, 0, 1, 1);
  state.hasImage = false;
  imagePill.textContent = 'No image';
}

function pushHistory() {
  if (!state.hasImage) return;
  try {
    state.undo.push(mainCanvas.toDataURL('image/png'));
    if (state.undo.length > 12) state.undo.shift();
    state.redo.length = 0;
  } catch {}
}

function recomputeMaskFlag() {
  const data = maskCtx.getImageData(0, 0, state.maskCanvas.width, state.maskCanvas.height).data;
  state.hasMaskPixels = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) { state.hasMaskPixels = true; break; }
  }
}

function clearMask() {
  maskCtx.clearRect(0, 0, state.maskCanvas.width, state.maskCanvas.height);
  state.hasMaskPixels = false;
  drawOverlay();
}

function drawOverlay() {
  octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  if (state.showMask && state.hasMaskPixels) {
    octx.save();
    octx.globalAlpha = 0.22;
    octx.drawImage(state.maskCanvas, 0, 0);
    octx.globalCompositeOperation = 'source-atop';
    octx.fillStyle = '#6da7ff';
    octx.fillRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    octx.restore();
  }
}

function syncStage() {
  const w = mainCanvas.width * state.scale;
  const h = mainCanvas.height * state.scale;
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  [mainCanvas, overlayCanvas].forEach(c => {
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
  });
  updateBrushUI();
}

function fitView() {
  if (!state.hasImage) return;
  const maxW = canvasWrap.clientWidth - 50;
  const maxH = canvasWrap.clientHeight - 50;
  state.scale = Math.max(0.05, Math.min(maxW / mainCanvas.width, maxH / mainCanvas.height));
  syncStage();
}

function clientToCanvas(e) {
  const rect = mainCanvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / state.scale, y: (e.clientY - rect.top) / state.scale };
}

function updateBrushCursor(e) {
  if (!state.hasImage) return;
  const rect = stage.getBoundingClientRect();
  brush.style.display = 'block';
  brush.style.left = `${e.clientX - rect.left}px`;
  brush.style.top = `${e.clientY - rect.top}px`;
}
stage.addEventListener('mousemove', updateBrushCursor);
stage.addEventListener('mouseenter', () => { if (state.hasImage) brush.style.display = 'block'; });
stage.addEventListener('mouseleave', () => { brush.style.display = 'none'; });

function downscaleToSafeCanvas(img, maxDim) {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function loadDataUrl(dataUrl, resetOriginal = true) {
  notify('Loading image');
  const img = await loadImage(dataUrl);
  const safe = downscaleToSafeCanvas(img, MAX_DIM);
  mainCanvas.width = safe.width;
  mainCanvas.height = safe.height;
  overlayCanvas.width = safe.width;
  overlayCanvas.height = safe.height;
  stage.style.width = `${safe.width}px`;
  stage.style.height = `${safe.height}px`;
  state.maskCanvas.width = safe.width;
  state.maskCanvas.height = safe.height;
  ctx.clearRect(0, 0, safe.width, safe.height);
  ctx.drawImage(safe, 0, 0);
  state.hasImage = true;
  state.undo = [];
  state.redo = [];
  state.originalDataUrl = resetOriginal ? safe.toDataURL('image/png') : (state.originalDataUrl || safe.toDataURL('image/png'));
  pushHistory();
  fitView();
  drawOverlay();
  imagePill.textContent = `${safe.width} × ${safe.height}`;
  notify('Ready');
}

function paintMask(x, y, erase = false) {
  const r = Number(sizeRange.value);
  maskCtx.save();
  maskCtx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  maskCtx.fillStyle = 'rgba(255,255,255,1)';
  maskCtx.beginPath();
  maskCtx.arc(x, y, r, 0, Math.PI * 2);
  maskCtx.fill();
  maskCtx.restore();
  state.hasMaskPixels = true;
  if (erase) recomputeMaskFlag();
  drawOverlay();
}

function maskAllowed(x, y) {
  if (!state.hasMaskPixels) return true;
  if (x < 0 || y < 0 || x >= state.maskCanvas.width || y >= state.maskCanvas.height) return false;
  return maskCtx.getImageData(x | 0, y | 0, 1, 1).data[3] > 0;
}

function sampleMixed(data, width, height, x, y, sharp) {
  x = Math.max(0, Math.min(width - 1, x));
  y = Math.max(0, Math.min(height - 1, y));
  const rx = Math.round(x), ry = Math.round(y);
  const ni = (ry * width + rx) * 4;
  const nearest = [data[ni], data[ni + 1], data[ni + 2], data[ni + 3]];
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
  const tx = x - x0, ty = y - y0;
  const i00 = (y0 * width + x0) * 4;
  const i10 = (y0 * width + x1) * 4;
  const i01 = (y1 * width + x0) * 4;
  const i11 = (y1 * width + x1) * 4;
  const out = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const a = data[i00 + c] * (1 - tx) + data[i10 + c] * tx;
    const b = data[i01 + c] * (1 - tx) + data[i11 + c] * tx;
    const bil = a * (1 - ty) + b * ty;
    out[c] = bil * (1 - sharp) + nearest[c] * sharp;
  }
  return out;
}

function applyTool(cx, cy, dx, dy) {
  const radius = Number(sizeRange.value);
  const strength = Number(strengthRange.value);
  const falloff = Number(falloffRange.value);
  const sharp = Number(sharpRange.value);
  const minX = Math.max(0, Math.floor(cx - radius - 3));
  const minY = Math.max(0, Math.floor(cy - radius - 3));
  const maxX = Math.min(mainCanvas.width - 1, Math.ceil(cx + radius + 3));
  const maxY = Math.min(mainCanvas.height - 1, Math.ceil(cy + radius + 3));
  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  if (boxW <= 0 || boxH <= 0) return;

  const srcImage = ctx.getImageData(minX, minY, boxW, boxH);
  const src = srcImage.data;
  const outImage = ctx.createImageData(boxW, boxH);
  outImage.data.set(src);
  const out = outImage.data;
  const dragMag = Math.hypot(dx, dy);

  for (let y = 0; y < boxH; y++) {
    for (let x = 0; x < boxW; x++) {
      const gx = minX + x;
      const gy = minY + y;
      const rx = gx - cx;
      const ry = gy - cy;
      const d = Math.hypot(rx, ry);
      if (d > radius) continue;
      if (!maskAllowed(gx, gy)) continue;
      let t = 1 - d / radius;
      t = Math.pow(t, 1 + (1 - falloff) * 2.5);
      let sx = x, sy = y;
      if (state.tool === 'push') {
        sx = x - dx * strength * t * 1.25;
        sy = y - dy * strength * t * 1.25;
      } else if (state.tool === 'smear') {
        const s = Math.min(2.1, 0.85 + dragMag * 0.22);
        sx = x - dx * strength * t * s;
        sy = y - dy * strength * t * s;
      } else if (state.tool === 'twirl') {
        const a = Math.atan2(ry, rx);
        const rot = t * strength * 1.7;
        sx = (cx - minX) + Math.cos(a - rot) * d;
        sy = (cy - minY) + Math.sin(a - rot) * d;
      } else if (state.tool === 'pinch') {
        const p = 1 - (0.40 * strength * t);
        sx = (cx - minX) + (gx - cx) / p;
        sy = (cy - minY) + (gy - cy) / p;
      } else if (state.tool === 'bulge') {
        const b = 1 + (0.46 * strength * t);
        sx = (cx - minX) + (gx - cx) / b;
        sy = (cy - minY) + (gy - cy) / b;
      } else {
        continue;
      }
      const rgba = sampleMixed(src, boxW, boxH, sx, sy, sharp);
      const i = (y * boxW + x) * 4;
      out[i] = rgba[0];
      out[i + 1] = rgba[1];
      out[i + 2] = rgba[2];
      out[i + 3] = rgba[3];
    }
  }

  ctx.putImageData(outImage, minX, minY);
}

mainCanvas.addEventListener('mousedown', e => {
  if (!state.hasImage) return;
  state.isDragging = true;
  state.lastPos = clientToCanvas(e);
  pushHistory();
  if (state.tool === 'mask' || state.tool === 'eraseMask') {
    paintMask(state.lastPos.x, state.lastPos.y, state.tool === 'eraseMask');
    scheduleSave();
  }
});

window.addEventListener('mouseup', () => {
  state.isDragging = false;
  state.lastPos = null;
});

mainCanvas.addEventListener('mousemove', e => {
  if (!state.isDragging || !state.hasImage) return;
  const pos = clientToCanvas(e);
  if (state.tool === 'mask' || state.tool === 'eraseMask') {
    paintMask(pos.x, pos.y, state.tool === 'eraseMask');
    state.lastPos = pos;
    scheduleSave();
    return;
  }
  const dx = pos.x - state.lastPos.x;
  const dy = pos.y - state.lastPos.y;
  applyTool(pos.x, pos.y, dx, dy);
  state.lastPos = pos;
  scheduleSave();
});

replaceImageBtn.addEventListener('click', () => imageInput.click());
imageInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async ev => {
    await loadDataUrl(ev.target.result, true);
    await scheduleSave();
  };
  reader.readAsDataURL(file);
});

fitBtn.addEventListener('click', fitView);
actualBtn.addEventListener('click', () => { if (state.hasImage) { state.scale = 1; syncStage(); } });

toggleMaskBtn.addEventListener('click', () => {
  state.showMask = !state.showMask;
  drawOverlay();
});
clearMaskBtn.addEventListener('click', async () => {
  clearMask();
  await scheduleSave();
});
undoBtn.addEventListener('click', () => {
  if (state.undo.length <= 1) return;
  const current = state.undo.pop();
  state.redo.push(current);
  restoreHistory(state.undo[state.undo.length - 1]);
});
redoBtn.addEventListener('click', () => {
  if (!state.redo.length) return;
  const next = state.redo.pop();
  state.undo.push(next);
  restoreHistory(next);
});
resetBtn.addEventListener('click', async () => {
  if (!state.originalDataUrl) return;
  await loadDataUrl(state.originalDataUrl, false);
  clearMask();
  await scheduleSave();
});
exportPngBtn.addEventListener('click', () => {
  if (!state.hasImage) return;
  const a = document.createElement('a');
  a.href = mainCanvas.toDataURL('image/png');
  a.download = `${slug(projectNameInput.value || 'distorted-image')}.png`;
  a.click();
});

function restoreHistory(url) {
  loadImage(url).then(img => {
    ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
    ctx.drawImage(img, 0, 0, mainCanvas.width, mainCanvas.height);
    drawOverlay();
    scheduleSave();
  });
}

async function createProject(name, imageDataUrl = null) {
  if (!state.session?.user) {
    notify('Sign in first', true);
    return;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const payload = {
    id,
    user_id: state.session.user.id,
    name,
    image_data_url: imageDataUrl,
    original_data_url: imageDataUrl,
    mask_data_url: null,
    created_at: now,
    updated_at: now
  };
  const { error } = await state.supabase.from('projects').insert(payload);
  if (error) {
    notify(error.message, true);
    return;
  }
  await refreshProjects();
  await openProject(id);
}

async function duplicateProject(id) {
  const source = state.projects.find(p => p.id === id);
  if (!source) return;
  const now = new Date().toISOString();
  const copy = {
    ...source,
    id: crypto.randomUUID(),
    name: `${source.name} Copy`,
    created_at: now,
    updated_at: now
  };
  const { error } = await state.supabase.from('projects').insert(copy);
  if (error) {
    notify(error.message, true);
    return;
  }
  await refreshProjects();
}

async function openProject(id) {
  const project = state.projects.find(p => p.id === id);
  if (!project) return;
  state.currentProjectId = project.id;
  projectNameInput.value = project.name || '';
  projectIdPill.textContent = `Project: ${project.id.slice(0, 8)}`;
  showEditor();
  if (project.image_data_url) {
    await loadDataUrl(project.image_data_url, false);
  } else {
    blankCanvasState();
  }
  state.originalDataUrl = project.original_data_url || project.image_data_url || null;
  if (project.mask_data_url) {
    const maskImg = await loadImage(project.mask_data_url);
    maskCtx.clearRect(0, 0, state.maskCanvas.width, state.maskCanvas.height);
    maskCtx.drawImage(maskImg, 0, 0, state.maskCanvas.width, state.maskCanvas.height);
    recomputeMaskFlag();
  } else {
    clearMask();
  }
  drawOverlay();
}

async function saveCurrentProject(force = false) {
  if (!state.currentProjectId || !state.session?.user) return;
  const payload = {
    id: state.currentProjectId,
    user_id: state.session.user.id,
    name: projectNameInput.value.trim() || 'Untitled project',
    image_data_url: state.hasImage ? mainCanvas.toDataURL('image/png') : null,
    original_data_url: state.originalDataUrl,
    mask_data_url: state.hasImage && state.hasMaskPixels ? state.maskCanvas.toDataURL('image/png') : null,
    updated_at: new Date().toISOString()
  };
  const { error } = await state.supabase.from('projects').upsert(payload, { onConflict: 'id' });
  if (error) {
    notify(error.message, true);
    return;
  }
  saveStatePill.textContent = force ? 'Saved' : 'Autosaved';
  setTimeout(() => { saveStatePill.textContent = 'Autosave on'; }, 1100);
  await refreshProjects();
}

function scheduleSave() {
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(() => saveCurrentProject(false), 450);
}

saveProjectBtn.addEventListener('click', () => saveCurrentProject(true));
projectNameInput.addEventListener('input', scheduleSave);

deleteProjectBtn.addEventListener('click', async () => {
  if (!state.currentProjectId) return;
  if (!confirm('Delete this project?')) return;
  const { error } = await state.supabase.from('projects').delete().eq('id', state.currentProjectId);
  if (error) {
    notify(error.message, true);
    return;
  }
  state.currentProjectId = null;
  projectIdPill.textContent = 'Project: none';
  await refreshProjects();
  showHome();
});

newProjectBtn.addEventListener('click', async () => {
  const name = prompt('Project name:', 'Untitled project');
  if (name === null) return;
  await createProject(name, null);
});

demoProjectBtn.addEventListener('click', async () => {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 800;
  const cctx = c.getContext('2d');
  const g = cctx.createLinearGradient(0,0,1200,800);
  g.addColorStop(0, '#253555'); g.addColorStop(1, '#110f18');
  cctx.fillStyle = g; cctx.fillRect(0,0,c.width,c.height);
  cctx.fillStyle = '#f0d6ca'; cctx.beginPath(); cctx.ellipse(600,360,170,210,0,0,Math.PI*2); cctx.fill();
  cctx.fillStyle = '#7b523f'; cctx.beginPath(); cctx.ellipse(600,250,180,110,0,0,Math.PI*2); cctx.fill();
  cctx.fillStyle = '#161d31'; cctx.fillRect(420,550,360,170);
  cctx.fillStyle = '#fff'; cctx.font = '700 46px Inter, Arial'; cctx.fillText('Demo Portrait', 485, 725);
  await createProject('Demo Project', c.toDataURL('image/png'));
});

window.addEventListener('resize', () => { if (state.hasImage) fitView(); });

blankCanvasState();
showHome();
initSupabase();
