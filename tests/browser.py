"""Use with a dedicated, seeded local demo database only."""
import os, re
from playwright.sync_api import sync_playwright
from uuid import uuid4

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page=browser.new_page(viewport={'width':1360,'height':970})
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r: print(r.status,r.url) if r.status>=400 else None)
    # Demo opens side by side; this suite drives the single view.
    page.add_init_script("localStorage.relayLayout='single'")
    page.goto('http://localhost:3012')
    page.wait_for_selector('.title',timeout=45000)
    page.screenshot(path='/tmp/overview.png')
    for width in (320,375,620,768,801,1024,1280):
        page.set_viewport_size({'width':width,'height':890})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        if width==375:page.screenshot(path='/tmp/mobile.png')
    def click(name):
        page.get_by_role('button',name=name,exact=True).first.click()
    click('How it works')
    page.get_by_text('Review the submission').wait_for()
    click('Close')
    click('Dark mode')
    page.reload()
    page.wait_for_selector('.title')
    assert page.locator('html').get_attribute('data-theme')=='dark'
    page.screenshot(path='/tmp/nightview.png')
    click('Light mode')
    title='Trial '+str(uuid4())[:6]
    click('New request')
    page.get_by_label('Title',exact=True).fill(title)
    page.get_by_label('Description',exact=True).fill('Equipment for design team')
    click('Close')
    click('New request')
    assert page.get_by_label('Title',exact=True).input_value()==title
    click('Save draft')
    click('Edit draft')
    page.get_by_label('Title',exact=True).fill(title+' revised')
    click('Save changes')
    page.locator('dialog h2').get_by_text(title+' revised').wait_for()
    click('Submit request')
    click('Confirm submit')
    page.wait_for_selector('dialog',state='hidden')
    page.locator('.profile').click()
    page.locator('dialog .person').filter(has_text='Jamie Lee').click()
    page.locator('.profile').get_by_text('Jamie Lee').wait_for()
    page.locator('output').wait_for(state='hidden')
    page.screenshot(path='/tmp/reviewer.png')
    page.get_by_placeholder('Search requests…').fill(title)
    page.locator('.title').filter(has_text=title+' revised').first.click()
    click('Reject request')
    assert page.get_by_text('Confirm reject',exact=True).is_disabled()
    page.locator('dialog textarea').fill('Please include the quotation.')
    page.screenshot(path='/tmp/detail.png')
    click('Confirm reject')
    page.wait_for_selector('dialog',state='hidden')
    assert page.get_by_placeholder('Search requests…').input_value()==title
    page.get_by_text('No matching requests').wait_for()
    page.set_viewport_size({'width':390,'height':844})
    click('Dark mode')
    click('Menu')
    click('How it works')
    page.locator('dialog').get_by_role('button',name='Switch role',exact=True).click()
    page.locator('dialog .person').filter(has_text='Alex Morgan').click()
    page.get_by_text('My requests',exact=True).wait_for()
    for action in ('Cancel','Approve'):
        click('New request')
        task=action+' '+title
        page.get_by_label('Title',exact=True).fill(task)
        page.get_by_label('Description',exact=True).fill('Test a mobile decision.')
        click('Submit for review')
        page.locator('dialog .badge').filter(has_text='Awaiting approval').wait_for()
        click('Close')
        page.wait_for_selector('dialog',state='hidden')
        if action=='Approve':
            page.locator('.profile').click()
            page.locator('dialog .person').filter(has_text='Jamie Lee').click()
            page.get_by_role('heading',name='Pending approvals').first.wait_for()
        page.get_by_placeholder('Search requests…').fill(task)
        if action=='Approve':
            page.locator('.submission').filter(has_text=task).get_by_role('button',name='Approve',exact=True).click()
        else:
            page.locator('.title').filter(has_text=task).first.click()
            click(action+' request')
        click('Confirm '+action.lower())
        page.wait_for_selector('dialog',state='hidden')
        page.get_by_role('status').filter(has_text='Cancelled' if action=='Cancel' else 'Approved').first.wait_for()
    assert not errors,errors
    print('Passed workflow, recovery, review, filtering and responsive layout')
