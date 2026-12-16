import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const STUB = `
export function createClient(){
  const key='fake.session'; const sess=()=>localStorage.getItem(key)?{access_token:'tok',user:{email:'asha@example.com'}}:null;
  return { auth:{
    getSession:async()=>({data:{session:sess()}}),
    onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
    signInWithOtp:async({email})=>{ window.__otpEmail=email; return {error:null}; },
    verifyOtp:async({token})=>{ if(token!=='123456') return {data:null,error:{message:'Token has expired or is invalid'}}; localStorage.setItem(key,'1'); return {data:{session:sess()},error:null}; },
    signInWithOAuth:async()=>({error:null}),
    signOut:async()=>{ localStorage.removeItem(key); return {error:null}; } } };
}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
await page.route('**/@supabase/**', (r) => r.fulfill({ contentType: 'text/javascript', body: STUB }));
await page.route('**/fonts.g*/**', (r) => r.abort());
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const base = 'http://localhost:5173/index.html';

await page.goto(base);
await page.waitForSelector('h1');
ok((await page.textContent('h1')).includes('business mentor'), 'welcome renders (en)');
await page.click('.lang-btn[lang="hi"]');
ok((await page.textContent('h1')).includes('बिज़नेस मेंटर'), 'switch to Hindi');
ok(await page.getAttribute('html', 'lang') === 'hi', 'html lang=hi');
await page.click('.lang-btn[lang="ur"]');
ok(await page.getAttribute('html', 'dir') === 'rtl', 'Urdu sets dir=rtl');
ok((await page.textContent('.lang-note')).includes('اردو'), 'fallback note for Urdu');
await page.click('.lang-btn[lang="en"]');
await page.fill('#idea', 'I want to open a tea stall');
await page.click('#tab-email');
await page.fill('#em', 'bad'); await page.click('text=Send 6-digit code');
ok((await page.textContent('#pnl-email .field-error')).includes('valid email'), 'email validation');
await page.fill('#em', 'asha@example.com'); await page.click('text=Send 6-digit code');
await page.waitForSelector('#otp');
await page.fill('#otp', '000000'); await page.click('text=Verify and sign in');
await page.waitForSelector('#pnl-email .field-error:not(:empty)');
ok((await page.textContent('#pnl-email .field-error')).includes('invalid'), 'wrong code shows error');
await page.fill('#otp', '123456'); await page.click('text=Verify and sign in');
await page.waitForSelector('text=Tell us about you');
ok(page.url().endsWith('#/onboarding'), 'new user -> onboarding');
ok((await page.textContent('.idea-banner')).includes('tea stall'), 'saved idea shown');
await page.click('text=Save and continue');
ok((await page.textContent('.field-error')).includes('name'), 'name required');
await page.fill('input[name=fullName]', 'Asha Devi'); await page.fill('input[name=age]', '34'); await page.selectOption('select[name=gender]', 'FEMALE');
await page.click('text=Save and continue');
await page.waitForSelector('dialog[open]');
ok((await page.inputValue('dialog textarea[name=description]')).includes('tea stall'), 'idea prefills new project');
await page.click('dialog button[type=submit]');
ok((await page.textContent('dialog .field-error')).includes('name'), 'project name required');
await page.fill('dialog input[name=name]', 'Chai Corner'); await page.fill('dialog input[name=estimatedBudget]', '100000'); await page.selectOption('dialog select[name=category]', 'FOOD');
await page.click('dialog button[type=submit]');
await page.waitForSelector('h1:has-text("Chai Corner")');
ok(page.url().includes('#/projects/'), 'created -> project detail');
await page.waitForSelector('.chat-log .empty');
// mentor
await page.fill('#chat-input', 'How much money?'); await page.click('.send-btn');
await page.waitForSelector('.msg-bot');
ok((await page.textContent('.banner-slot')).includes('AI is resting'), 'LOCAL_FALLBACK note');
ok((await page.textContent('.msg-bot')).includes('Simplified'), 'source label on reply');
await page.fill('#chat-input', 'FAIL please'); await page.click('.send-btn');
await page.waitForSelector('.status-error');
ok((await page.inputValue('#chat-input')) === 'FAIL please', 'failed message kept for retry');
await page.fill('#chat-input', '');
// plan
await page.click('#ptab-plan');
await page.waitForSelector('text=No plan yet');
ok(page.url().includes('tab=plan'), 'tab in URL');
await page.click('text=Generate plan'); await page.waitForSelector('.plan-section');
ok(await page.locator('.plan-section').count() === 8, '8 plan sections');
ok(await page.locator('.capital-group .plan-section').count() === 3, 'capital trio grouped');
ok(await page.locator('.badge-assume').count() > 0, 'ASSUMPTION label shown');
await page.fill('textarea[name=risks]', 'My own risks'); 
ok(await page.locator('.is-edited').count() === 1, 'edited flag');
await page.click('.plan-head >> text=Save changes'); await page.waitForSelector('.plan .status-saved');
ok((await page.locator('.plan-section:has(textarea[name=risks]) .badge').textContent()) === 'Founder-provided', 'saved -> founder label');
// tasks
await page.click('#ptab-tasks'); await page.waitForSelector('.add-task');
await page.fill('.task-form input[name=title]', 'Buy a used freezer'); await page.fill('.task-form input[name=dueDate]', '2020-01-01'); await page.click('.task-form button[type=submit]');
await page.waitForSelector('.task');
ok((await page.textContent('.task')).includes('overdue'), 'overdue flagged');
await page.fill('.task-form input[name=title]', 'Get FSSAI'); await page.click('.task-form button[type=submit]');
await page.waitForFunction(() => document.querySelectorAll('.task').length === 2);
await page.locator('.task:has-text("Buy a used") .big-check').click();
await page.waitForSelector('.group-DONE .task');
ok(await page.locator('.group-DONE .task').count() === 1, 'task done persists in DONE group');
await page.click('.group-DONE >> text=Reopen'); await page.waitForSelector('.group-TODO .task:nth-child(2)');
ok(await page.locator('.group-DONE .task').count() === 0, 'reopen works');
// slides
await page.click('#ptab-slides'); await page.waitForSelector('.slide');
const sl = await page.textContent('.slide-progress');
ok(/Slide 1 of \d+/.test(sl), 'slides progress: ' + sl);
await page.keyboard.press('ArrowRight'); 
ok((await page.textContent('.slide-progress')).startsWith('Slide 2'), 'arrow key advances');
await page.click('.slide-controls >> text=Next'); await page.click('.slide-controls >> text=Next'); await page.click('.slide-controls >> text=Next'); await page.click('.slide-controls >> text=Next');
await page.waitForSelector('.slide-task');
await page.click('text=Mark done'); await page.waitForTimeout(500);
ok(await page.locator('.slide-task').count() === 1, 'next task slide after done');
ok((await page.textContent('.slides .hint[role=status]')).length > 0, 'honest voice note shown');
// suppliers/schemes/legal
await page.click('.nav-link:has-text("Prices")'); await page.waitForSelector('.supplier-card');
await page.click('.prices-details summary'); await page.waitForSelector('table.stack');
ok((await page.textContent('table.stack')).includes('Community submitted'), 'price source label');
ok((await page.textContent('table.stack')).includes('₹3,200'), 'INR en-IN format');
await page.click('.add-price summary'); await page.fill('.price-form input[name=material]', 'Rice'); await page.fill('.price-form input[name=unit]', 'per quintal'); await page.fill('.price-form input[name=price]', '3150');
await page.click('.price-form button[type=submit]'); await page.waitForFunction(() => document.querySelectorAll('table.stack tbody tr').length === 2);
ok(true, 'price submitted -> 2 rows');
ok(await page.locator('a[href^="tel:"]').count() === 1, 'call link');
await page.click('.nav-link:has-text("Loans")'); await page.waitForSelector('.scheme-card');
await page.fill('input[name=amount]', '20000'); await page.waitForFunction(() => document.querySelectorAll('.scheme-card').length === 1);
ok(true, 'amount filter');
await page.click('text=Explain simply'); await page.waitForSelector('.explain');
ok((await page.textContent('.explain')).includes('Simplified'), 'scheme explain labelled local');
await page.click('.nav-link:has-text("Licences")'); await page.selectOption('select[name=structure]', 'PRIVATE_LIMITED'); await page.fill('input[name=state]', 'Maharashtra'); await page.click('text=Show checklist');
await page.waitForSelector('.legal-item');
ok((await page.textContent('.legal-list')).includes('FSSAI'), 'legal checklist');
ok((await page.textContent('main')).includes('from server'), 'server disclaimer shown');
ok(await page.locator('a[href^="javascript"]').count() === 0, 'javascript: URL not rendered as link');
ok((await page.textContent('main')).includes('Maharashtra are not included'), 'state limitation shown');
// profile + language persist
await page.click('.nav-link:has-text("Profile")'); await page.waitForSelector('input[name=fullName]');
await page.selectOption('.lang-select', 'hi');
await page.waitForSelector('h1:has-text("आपकी प्रोफ़ाइल")');
ok(true, 'header language switch -> Hindi profile');
// mobile layout
const sw = await page.evaluate(() => document.documentElement.scrollWidth);
ok(sw <= 392, 'no horizontal overflow at 390px (' + sw + ')');
await page.screenshot({ path: '/tmp/shot-profile.png' });
// reload keeps session
await page.reload(); await page.waitForSelector('input[name=fullName]');
ok(page.url().endsWith('#/profile'), 'reload keeps session + route');
// sign out
await page.click('text=साइन आउट'); await page.click('dialog .btn-danger'); await page.waitForSelector('.panel-signin');
ok(page.url().endsWith('#/welcome'), 'signed out -> welcome');
// projects list screenshot at desktop
await ctx.close();
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } }); const p2 = await ctx2.newPage();
await p2.route('**/@supabase/**', (r) => r.fulfill({ contentType: 'text/javascript', body: STUB })); await p2.route('**/fonts.g*/**', (r) => r.abort());
await p2.goto(base); await p2.waitForSelector('h1'); await p2.waitForTimeout(700); await p2.screenshot({ path: '/tmp/shot-welcome-desktop.png' });
await p2.evaluate(() => localStorage.setItem('fake.session', '1')); await p2.goto(base + '#/projects'); await p2.reload(); await p2.waitForSelector('.project-card'); await p2.waitForTimeout(700); await p2.screenshot({ path: '/tmp/shot-projects-desktop.png' });
await p2.goto(base + '#/projects/' + (await p2.getAttribute('.card-link', 'href')).split('/').pop() + '?tab=slides'); await p2.waitForSelector('.slide'); await p2.waitForTimeout(700); await p2.screenshot({ path: '/tmp/shot-slides-desktop.png' });
console.log('console errors:', errors);
await browser.close();
