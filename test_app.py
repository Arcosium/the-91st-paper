from pathlib import Path
import os

import numpy as np
import pytest
from playwright.sync_api import sync_playwright
from train import fit


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as pw:
        instance = pw.chromium.launch()
        yield instance
        instance.close()


@pytest.fixture
def page(browser):
    tab = browser.new_page()
    failures = []
    tab.on("pageerror", lambda err: failures.append(str(err)))
    tab.goto(os.getenv("PAPER_URL", Path(__file__).with_name("index.html").as_uri()))
    yield tab
    tab.close()
    assert not failures


def test_model(page):
    assert page.evaluate('[papers.length,totalErrors,errors(byGap.slice(0,90)),errors(byScore.slice(0,90))]') == [1797,94,47,49]
    assert page.evaluate('byGap[577].id') == 1766
    assert "4.71" in page.inner_text("#comparison")
    assert page.evaluate("""papers.every(x => Math.abs(x.p.reduce((a,b)=>a+b)-1)<1e-10 &&
        x.p.every((v,k)=>v===classify([...x.row.slice(0,64),-1],0).p[k]))""")


def test_retrain(page):
    archive = os.getenv('DIGITS_ZIP')
    if not archive:
        pytest.skip("Set DIGITS_ZIP to verify the model against UCI")
    data, scores = fit(Path(archive))
    assert page.evaluate("digits.rows") == data['rows']
    np.testing.assert_allclose(page.evaluate("papers.map(x=>x.p)"), scores, atol=1e-10, rtol=0)


@pytest.mark.parametrize("limit,changes", [(89, [1661,47,0]), (90, [0,1660,47])])
def test_every_single_swap(page, limit, changes):
    assert page.evaluate("""limit => {
      const counts = [0,0,0];
      const original = errors(byGap.slice(0,limit));
      for (const paper of byGap.slice(limit)) {
        const q = audit(paper,limit,'swap');
        counts[errors(q.after)-original+1]++;
      }
      return counts;
    }""", limit) == changes


def test_queue_invariants(page):
    assert page.evaluate("""() => {
      for (const n of [1,89,90,577,578,1796,1797]) {
        for (const paper of [byGap[0],byGap[n-1],byGap[577],byGap.at(-1)]) {
          for (const policy of ['swap','add']) {
            const q = audit(paper,n,policy);
            const size = n + Number(policy==='add' && !q.included);
            if (new Set(q.after).size!==size || q.after.length!==size ||
                !q.after.includes(paper) || q.after.includes(q.displaced)) return false;
          }
        }
      }
      return true;
    }""")


@pytest.mark.parametrize("width", [320, 390, 768, 961, 1440])
def test_round(page, width):
    page.set_viewport_size({"width":width,"height":844})
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    fits()
    page.click('#request')
    page.click('#decision button')
    assert page.locator('#answer').is_visible()
    fits()
    page.select_option('#answer','3')
    page.click('#decision button')
    assert "47 → 48" in page.inner_text('#scene')
    assert "90 → 91" in page.inner_text('#scene')
    assert 'same 91 reviews' in page.inner_text('#tradeoff')
    assert '47 model errors. With this request, it includes 48.' in page.inner_text('#tradeoff')
    fits()
    page.click('#switch')
    assert "Paper 76 leaves" in page.inner_text('#scene')
    assert 'AI read 2. The dataset label was 2.' in page.inner_text('#tradeoff')
    page.click('#nextCase')
    page.click('#request')
    page.check('input[value=swap]')
    page.select_option('#answer','9')
    page.click('#decision button')
    assert '47 → 46' in page.inner_text('#scene')
    assert 'AI read 9. The dataset label was 8.' in page.inner_text('#tradeoff')
    page.fill('#count','90')
    page.locator('#count').blur()
    assert 'Paper 76 lost its spot' in page.inner_text('#tradeoff')
    assert '47 → 47' in page.inner_text('#scene')
    page.fill('#count','89')
    page.locator('#count').blur()
    page.click('#switch')
    assert '47 → 47' in page.inner_text('#scene')
    page.fill('#count','1797')
    page.press('#count','Enter')
    page.locator('#count').blur()
    assert 'Already within' in page.inner_text('#scene')
    assert page.locator('#tradeoff').is_hidden()
    assert page.locator('#switch').count()==0
    page.click('#reset')
    assert page.input_value('#count')=='90'


def test_paper_picker(page):
    page.click('#about')
    page.keyboard.press("Escape")
    page.click('#choose')
    page.fill('#number','1798')
    page.click('#custom button')
    assert page.locator('#picker').is_visible()
    page.fill('#number','30')
    page.click('#custom button')
    assert "already" in page.inner_text('#scene')
    page.click('#request')
    page.select_option('#answer','0')
    page.click('#decision button')
    assert 'still needs attention' in page.inner_text('#scene')
