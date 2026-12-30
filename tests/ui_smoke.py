"""Drives a served build in a real browser: npm run build && npm run preview, then python tests/ui_smoke.py
Run some parts only by naming them: python tests/ui_smoke.py entry dashboard simulation manual limits mobile (live: awards names).
Needs Python playwright and Chrome or Chromium (CHROMIUM_PATH). Screenshots go to SHOTS if set."""
import json, os, sys
from playwright.sync_api import sync_playwright
URL = os.getenv('PREDICT_PI_URL', 'http://127.0.0.1:4173/')
SHOTS = os.getenv('SHOTS')
ROUTES = ['overview', 'simulation', 'batches', 'payments', 'review', 'controls', 'research', 'impact', 'audit', 'settings', 'home', 'framework', 'resources', 'login']
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/google-chrome'), headless=True)
    errors = []
    def new(width=1440, height=1000, signed_in=True):
        page = browser.new_context(viewport={'width': width, 'height': height}, accept_downloads=True).new_page()
        page.set_default_timeout(10000); page.on('pageerror', lambda e: errors.append(str(e))); page.goto(URL)
        if signed_in: page.goto(URL + '#overview'); page.get_by_label('Your name').fill('Test User'); page.get_by_role('button', name='Sign in', exact=True).click(); page.get_by_role('region', name='Where every payment stands').wait_for()
        return page
    def shot(page, name, full=True):
        if SHOTS: page.screenshot(path=f'{SHOTS}/{name}.png', full_page=full)
    button = lambda page, name, **k: page.get_by_role('button', name=name, **k)
    stored = lambda page: json.loads(page.evaluate("localStorage.getItem('predict-pi-v2')"))

    parts = sys.argv[1:] or ['entry', 'dashboard', 'simulation', 'manual', 'limits', 'mobile']
    # Landing page, examples, sign in, sign out, and the direct route into a simulation.
    if 'entry' in parts:
        page = new(signed_in=False); page.get_by_role('heading', name='Catch improper payments before the money leaves.').wait_for(); page.wait_for_timeout(500); shot(page, 'landing')
        for label, expected in [('Billed twice', 'Held for a person'), ('Split bill', 'Held for a person'), ('No paperwork', 'Held until the evidence'), ('Ordinary bill', 'Cleared for normal')]:
            button(page, label).click(); page.locator('.verdict').filter(has_text=expected).wait_for(); print(label, '|', page.locator('.voucher-checks').inner_text().replace('\n', ' / '), '|', page.locator('.verdict').inner_text().replace('\n', ' '))
        page.goto(URL + '#audit'); page.get_by_role('heading', name='Sign in to the demo').wait_for(); shot(page, 'login')
        assert page.evaluate("document.activeElement.tagName") != 'INPUT'; button(page, 'Sign in', exact=True).click(); page.get_by_text('Enter a name to continue.').wait_for()
        page.get_by_label('Your name').fill('Ada Obi'); page.get_by_label('Approver').check(); page.keyboard.press('Enter')
        page.get_by_role('heading', name='Audit & reports').wait_for(); page.get_by_text('Ada Obi opened the demo as Approver').wait_for(); page.reload(); page.get_by_role('heading', name='Audit & reports').wait_for()
        button(page, 'Sign out').click(); page.get_by_role('heading', name='Catch improper').wait_for(); page.goto(URL + '#payments'); page.get_by_role('heading', name='Sign in to the demo').wait_for()
        button(page, 'Back to home').click(); button(page, 'Watch it run').first.click(); page.get_by_label('Your name').fill('Ada Obi'); page.get_by_label('Risk analyst').check(); button(page, 'Sign in', exact=True).click()
        page.get_by_role('heading', name='Automatic run').wait_for(); page.get_by_text('Running').first.wait_for()
        page = new(390, 844, False); page.wait_for_timeout(500); shot(page, 'landing-mobile'); page.goto(URL + '#login'); page.wait_for_timeout(200); shot(page, 'login-mobile')

    # Dashboard: every number adds up, links filter, search works, and each role sees its own queue.
    if 'dashboard' in parts:
        page = new(); page.goto(URL + '#simulation'); button(page, 'Start simulation').click(); button(page, '5×').click(); page.wait_for_timeout(2600); button(page, 'Pause').first.click(); page.goto(URL + '#overview'); page.wait_for_timeout(700)
        n = lambda: [int(x.replace(',', '')) for x in page.locator('.d-stages strong').all_inner_texts()]
        c = n(); assert sum(c) == len(stored(page)['payments']), c; assert sum(int(x) for x in page.locator('.d-reasons b').all_inner_texts()) == c[-3] + c[-2]; shot(page, 'dash')
        page.locator('.map').scroll_into_view_if_needed(); dot = page.locator('.map circle').first.bounding_box(); page.mouse.move(dot['x'] + 5, dot['y'] + 5); page.locator('.map-tip').wait_for(); shot(page, 'dash-tip', False); page.mouse.click(dot['x'] + 5, dot['y'] + 5); page.locator('.drawer').wait_for(); page.keyboard.press('Escape')
        reason = page.locator('.d-reasons button').first; label, count = reason.locator('span').first.inner_text(), reason.locator('b').inner_text(); reason.click(); page.get_by_text(count + ' results').wait_for(); shot(page, 'workbench'); button(page, 'Clear filter: ' + label).click(); page.get_by_text(f'{c[-3] + c[-2]} results').wait_for()
        page.goto(URL + '#overview'); page.get_by_label('Find a payment').fill('university'); page.keyboard.press('Enter'); page.get_by_label('Search payments').wait_for(); page.wait_for_timeout(300); assert page.get_by_label('Search payments').input_value() == 'university'; assert all('UNIV' in x for x in page.locator('tbody tr').all_inner_texts())
        for role, title in [('Approver', 'Waiting for your decision'), ('Auditor', 'Latest decisions'), ('Payment operator', 'Highest risk on hold')]:
            page.goto(URL + '#settings'); page.get_by_label('Current role').select_option(role); page.goto(URL + '#overview'); page.get_by_role('heading', name=title).wait_for(); shot(page, 'dash-' + role.split()[0].lower())
        page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_timeout(300); assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'); shot(page, 'dash-mobile')

    # Simulation: start from the overview, pause, reload, resume, finish, remove.
    if 'simulation' in parts:
        page = new(); shot(page, 'overview')
        button(page, 'Start simulation').click(); page.get_by_role('heading', name='Automatic run').wait_for()
        page.wait_for_timeout(3300); button(page, 'Pause').first.click(); page.wait_for_timeout(700); shot(page, 'sim-running')
        before = stored(page); assert before['sim']['status'] == 'paused' and before['sim']['step'] >= 2, before['sim']['step']
        page.reload(); page.get_by_text('Paused').first.wait_for(); assert len(stored(page)['payments']) == len(before['payments'])
        button(page, 'Resume').first.click(); button(page, '5×').click()
        button(page, 'Overview').click(); page.get_by_role('region', name='Simulation controls').wait_for(); shot(page, 'dock', False); button(page, 'Open', exact=True).click()
        page.get_by_role('heading', name='Result', exact=True).wait_for(timeout=40000); page.wait_for_timeout(700); shot(page, 'sim-done')
        with page.expect_download() as d: button(page, 'Export result').click()
        result = json.load(open(d.value.path()))['results']; print('simulation', result); assert result['arrived'] == 500 and result['waiting'] == 0
        assert len(stored(page)['payments']) == 620
        button(page, 'Remove run records').click(); page.wait_for_timeout(700); assert len(stored(page)['payments']) == 120

    # Manual flow, two personas.
    if 'manual' in parts:
        page = new(); button(page, 'Add payments').click(); page.get_by_label('Record count (1–10,000)').fill('60')
        for _ in range(2): button(page, 'Generate batch').click()
        button(page, 'Screen all').click(); button(page, 'Review workbench').click()
        page.locator('tbody tr').first.get_by_role('button').first.click(); shot(page, 'drawer', False)
        assert page.evaluate("!!document.activeElement.closest('.drawer')"), 'focus did not move into the panel'
        page.get_by_label('Review rationale').fill('Analyst rationale.'); button(page, 'Submit recommendation').click(); button(page, 'Change demo persona').last.click()
        page.get_by_label('Current role').select_option('Approver'); button(page, 'Review workbench').click()
        page.get_by_label('Search payments').fill('In review'); page.locator('tbody tr').first.get_by_role('button').first.click()
        page.get_by_label('Review rationale').fill('Approver rationale.'); button(page, 'Record disposition').click(); page.get_by_text('Recorded outcome').wait_for()
        page.get_by_text('Analyst rationale.').wait_for(); button(page, 'Close payment assessment').click()
        button(page, 'Research lab').click(); shot(page, 'research-top'); button(page, 'Run benchmark').click(); page.get_by_role('heading', name='Benchmark metrics').wait_for(); shot(page, 'research')
        button(page, 'Impact simulator').click(); page.get_by_text('$250,000', exact=True).wait_for()
        button(page, 'Audit & reports').click()
        with page.expect_download() as d: button(page, 'Payment CSV').click()
        assert d.value.suggested_filename.endswith('.csv')

    # Auditor is read-only; a large batch survives a reload; damaged data does not blank the page.
    if 'limits' in parts:
        page = new(); page.goto(URL + '#settings'); page.get_by_label('Current role').select_option('Auditor'); shot(page, 'settings')
        page.goto(URL + '#overview'); assert button(page, 'Start simulation').is_disabled()
        page = new(); page.goto(URL + '#batches'); page.get_by_label('Record count (1–10,000)').fill('10000'); button(page, 'Generate batch').click(); button(page, 'Screen all').click()
        page.get_by_text('Re-screen').first.wait_for(timeout=20000); page.wait_for_timeout(1500); page.reload(); page.goto(URL + '#overview'); assert len(stored(page)['payments']) == 10120 and button(page, 'Not screened').count() == 0; shot(page, 'overview-large')
        page.evaluate("window.addEventListener('pagehide',()=>localStorage.setItem('predict-pi-v2','{\"v\":2,\"payments\":3}'))"); page.reload(); page.get_by_text('could not be read').wait_for()

    # No sideways overflow on a phone.
    if 'mobile' in parts:
        page = new(390, 844)
        for r in ROUTES:
            page.goto(URL + '#' + r); page.wait_for_timeout(80); assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'overflow on ' + r
        page.goto(URL + '#overview'); button(page, 'Start simulation').click(); page.wait_for_timeout(2500); shot(page, 'sim-mobile'); assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')

    # Real services.
    if 'awards' in parts:
        page = new(); page.goto(URL + '#batches'); button(page, 'Fetch from USAspending').click(); page.locator('.toast').filter(has_not_text='zzz').wait_for(timeout=65000); print(page.locator('.toast').inner_text()); assert page.get_by_text('Live from USAspending').count()
    if 'names' in parts:
        page = new(); page.goto(URL + '#payments'); page.locator('tbody tr').first.get_by_role('button').first.click(); button(page, 'Find similar payee names').click(); page.locator('.payee-context li, .bad, .payee-context p:has-text("No other payee")').first.wait_for(timeout=80000); print(page.locator('.drawer-header p').inner_text(), page.locator('.payee-context li').all_inner_texts()); shot(page, 'similar', False); assert not page.locator('.bad').count()
    assert not errors, errors
    browser.close()
print('passed:', *parts)
