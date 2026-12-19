/* ============================================================
   화면 연결 스모크 테스트 (검증 전용)
   dom_shim.js 로 만든 가짜 document 위에서 assets/app.js 를 실행한 뒤,
   실제로 화면 값이 채워지는지 확인합니다.
   실행: python3 tests/run_dom_test.py
   ============================================================ */
(function () {
  'use strict';

  var OUT = [];
  var passed = 0;
  var failed = 0;

  function log(s) { OUT.push(s); }
  function $(id) { return document.getElementById(id); }
  function txt(id) {
    var el = $(id);
    return el ? String(el.textContent) : '(요소 없음: ' + id + ')';
  }
  function ok(cond, label, extra) {
    if (cond) {
      passed += 1;
      log('  ✓ ' + label + (extra ? ' → ' + extra : ''));
    } else {
      failed += 1;
      log('  ✗ ' + label + (extra ? ' → ' + extra : ''));
    }
  }
  function eq(actual, expected, label) {
    ok(String(actual) === String(expected), label, actual + ' (기대 ' + expected + ')');
  }
  function setVal(id, value) {
    var el = $(id);
    el.value = String(value);
    __fire(el, 'input');
  }
  function tipTexts() {
    var list = $('tip-list');
    var out = [];
    for (var i = 0; i < list.children.length; i++) {
      var li = list.children[i];
      var strong = null;
      var span = null;
      for (var j = 0; j < li.children.length; j++) {
        if (li.children[j].tagName === 'STRONG') strong = li.children[j];
        if (li.children[j].tagName === 'SPAN') span = li.children[j];
      }
      out.push({
        className: li.className || '',
        title: strong ? String(strong.textContent) : '',
        text: span ? String(span.textContent) : ''
      });
    }
    return out;
  }
  function hasTip(list, needle) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].title.indexOf(needle) >= 0) return true;
    }
    return false;
  }

  log('');
  log('[1] 초기 렌더링 (입력 없음)');
  eq(txt('r-total'), '0', '예상 환급액 0');
  eq(txt('r-total-label'), '예상 환급액', '결과 제목');
  ok(txt('r-summary').indexOf('총급여를 입력하면') >= 0, '안내 문구 표시', txt('r-summary'));
  eq($('tip-list').children.length, 1, '안내 팁 1개');
  eq(txt('tip-count'), '1가지', '팁 개수 표시');
  ok($('credit-cap-note').hidden === true, '세액공제 한도 경고 기본 숨김');
  ok($('no-tax-note').hidden === true, '세금 0원 안내 기본 숨김');
  ok($('f-sample-status').hidden === true, '샘플 안내 기본 숨김');
  ok($('f-auto-insurance').checked === true, '4대보험 자동 추정 기본 켜짐');
  ok($('f-social-insurance').disabled === true, '자동 추정 중 직접 입력 비활성');

  log('');
  log('[2] 직장인 샘플 불러오기');
  __fire($('f-sample'), 'click');
  eq($('f-gross').value, '62000000', '총급여 입력');
  eq($('f-withheld').value, '1000000', '기납부세액 입력');
  eq($('f-dependents').value, '3', '부양가족 수');
  eq($('f-children').value, '2', '자녀 수');
  eq($('f-child-eligible').value, '1', '자녀세액공제 대상');
  eq($('f-rent').value, '8400000', '월세');
  eq($('f-pension').value, '3000000', '연금저축');
  eq($('f-irp').value, '1800000', 'IRP');
  eq($('f-edu-k12-count').value, '1', '초중고 자녀 수');
  eq($('f-edu-k12').value, '3600000', '초중고 교육비');
  ok($('f-sample-status').hidden === false, '샘플 안내 표시', txt('f-sample-status-text'));
  eq(txt('r-total'), '587,849', '예상 환급액');
  eq(txt('r-total-label'), '예상 환급액', '결과 제목');
  eq(txt('r-determined'), '465,592원', '결정세액');
  eq(txt('r-withheld'), '1,000,000원', '기납부세액');
  eq(txt('r-taxbase'), '34,050,616원', '과세표준');
  eq(txt('r-calctax'), '3,847,592원', '산출세액');
  ok(txt('r-summary').indexOf('534,408') >= 0 && txt('r-summary').indexOf('53,441') >= 0,
    '소득세·지방소득세 내역', txt('r-summary'));
  eq(txt('r-gross'), '62,000,000', '표 — 총급여');
  eq(txt('r-earned'), '12,850,000', '표 — 근로소득공제');
  eq(txt('r-labor-income'), '49,150,000', '표 — 근로소득금액');
  eq(txt('r-basic'), '6,000,000', '표 — 기본공제');
  eq(txt('r-si'), '6,024,384', '표 — 공적보험료');
  eq(txt('r-card'), '3,075,000', '표 — 카드 소득공제');
  ok(txt('r-card-note').indexOf('15,500,000') >= 0 && txt('r-card-note').indexOf('4,000,000') >= 0,
    '카드 한도 안내', txt('r-card-note'));
  eq(txt('r-ded-total'), '15,099,384', '표 — 소득공제 합계');
  eq(txt('r-taxbase-row'), '34,050,616', '표 — 과세표준');
  eq(txt('r-rate'), '15%', '적용 세율');
  eq(txt('r-labor-cr'), '660,000', '근로소득세액공제');
  eq(txt('r-child-cr'), '250,000', '자녀세액공제');
  eq(txt('r-pension-cr'), '576,000', '연금계좌 세액공제');
  eq(txt('r-medical-cr'), '96,000', '의료비 세액공제');
  eq(txt('r-edu-cr'), '450,000', '교육비 세액공제');
  eq(txt('r-donation-cr'), '90,000', '기부금 세액공제');
  eq(txt('r-rent-cr'), '1,260,000', '월세 세액공제');
  eq(txt('r-standard-cr'), '0', '표준세액공제');
  eq(txt('r-credit-total'), '3,382,000', '세액공제 합계');
  eq(txt('r-determined-row'), '465,592', '결정세액 행');
  eq(txt('r-diff-row'), '534,408 (환급)', '차감징수세액');
  eq(txt('r-local-row'), '53,441', '지방소득세');
  eq(txt('r-settle-row'), '587,849 (환급)', '최종 정산');
  ok($('credit-cap-note').hidden === true, '세액공제 한도 경고 숨김');
  ok($('no-tax-note').hidden === true, '세금 0원 안내 숨김');

  log('');
  log('[3] 샘플 — 절세 팁');
  var tips = tipTexts();
  eq(tips.length, 11, '팁 개수');
  eq(txt('tip-count'), '11가지', '팁 개수 표시');
  ok(tips[0].title.indexOf('4,200,000') >= 0 && tips[0].title.indexOf('554,400') >= 0,
    '연금저축·IRP 잔여 한도 팁', tips[0].title);
  ok(hasTip(tips, '카드 소득공제 기본한도가 925,000원 남았습니다'), '카드 잔여 한도 팁', tips[1].title);
  ok(hasTip(tips, '월세 세액공제 한도까지 1,600,000원'), '월세 잔여 한도 팁');
  ok(hasTip(tips, '고향사랑기부금 20만원이면 14만 4,000원'), '고향사랑기부금 팁');
  ok(hasTip(tips, '12월 31일 전에 확인하세요'), '마감 체크리스트 팁');

  log('');
  log('[4] 기납부세액 0 → 추가 납부액 표시');
  setVal('f-withheld', '0');
  eq(txt('r-total-label'), '예상 추가 납부액', '제목이 추가 납부액으로 변경');
  eq(txt('r-total'), '512,151', '추가 납부액');
  eq(txt('r-settle-row'), '-512,151 (추납)', '최종 정산 음수 표시');
  eq(txt('r-diff-row'), '-465,592 (추납)', '차감징수세액 음수');

  log('');
  log('[5] 초기화 → 총급여 4,000만 (표준세액공제 13만)');
  __fire($('f-reset'), 'click');
  eq($('f-gross').value, '', '총급여 비움');
  eq($('f-dependents').value, '0', '부양가족 0');
  ok($('f-sample-status').hidden === true, '샘플 안내 숨김');
  eq(txt('r-total'), '0', '초기화 후 0원');
  setVal('f-gross', '40000000');
  eq(txt('r-taxbase'), '23,363,248원', '과세표준');
  eq(txt('r-calctax'), '2,244,487원', '산출세액');
  eq(txt('r-standard-cr'), '130,000', '표준세액공제 13만');
  ok(txt('r-standard-note').indexOf('13만원 미만') >= 0, '표준세액공제 사유', txt('r-standard-note'));
  eq(txt('r-total'), '1,573,536', '추가 납부액');
  eq(txt('r-total-label'), '예상 추가 납부액', '제목');
  eq(txt('r-settle-row'), '-1,573,536 (추납)', '최종 정산');
  var stdTips = tipTexts();
  ok(hasTip(stdTips, '신용카드') || hasTip(stdTips, '카드 사용액'), '카드 문턱 안내 팁');
  ok(hasTip(stdTips, '의료비가 총급여 3% 문턱보다') || hasTip(stdTips, '월세를 낸다면'), '의료비·월세 안내 팁');

  log('');
  log('[6] 4대보험 직접 입력');
  setVal('f-gross', '62000000');
  $('f-auto-insurance').checked = false;
  __fire($('f-auto-insurance'), 'change');
  ok($('f-social-insurance').disabled === false, '직접 입력 활성화');
  setVal('f-social-insurance', '3000000');
  eq(txt('r-si'), '3,000,000', '공적보험료 표에 직접 입력값');
  ok(txt('r-si-note').indexOf('직접 입력') >= 0, '직접 입력 안내', txt('r-si-note'));

  log('');
  log('[7] 교육비 자녀 수 0 경고 팁');
  __fire($('f-reset'), 'click');
  setVal('f-gross', '50000000');
  setVal('f-edu-k12', '3600000');
  var warnTips = tipTexts();
  ok(hasTip(warnTips, '취학 전·초중고 자녀 수가 0'), '교육비 경고 팁');
  var hasWarnClass = false;
  for (var w = 0; w < warnTips.length; w++) {
    if (warnTips[w].className === 'tip--warn') hasWarnClass = true;
  }
  ok(hasWarnClass, '경고 팁 스타일 적용');
  setVal('f-edu-k12-count', '1');
  eq(txt('r-edu-cr'), '450,000', '자녀 수 입력 후 교육비 세액공제');

  log('');
  log('[8] 세액공제가 산출세액을 넘는 경우');
  __fire($('f-reset'), 'click');
  setVal('f-gross', '25000000');
  setVal('f-pension', '9000000');
  ok($('credit-cap-note').hidden === false, '세액공제 한도 경고 표시');
  eq(txt('r-credit-total'), '724,252', '세액공제 합계 = 산출세액');
  eq(txt('r-determined'), '0원', '결정세액 0원');
  eq(txt('r-standard-cr'), '130,000', '표준세액공제 13만');

  globalThis.__DOM_TEST = {
    output: OUT.join('\n'),
    passed: passed,
    failed: failed
  };
})();
