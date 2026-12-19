/* ============================================================
   2026 연말정산 계산기 — 계산 검증 스크립트
   실행 (Node):    node tests/calc.test.js
   실행 (Python):  python3 tests/run_tests.py
   외부 패키지 없이 돌아갑니다.
   ============================================================ */
(function () {
  'use strict';

  var YT = (typeof require === 'function' && typeof module !== 'undefined')
    ? require('../assets/app.js')
    : globalThis.YT;

  var OUT = [];
  var passed = 0;

  function log(line) {
    OUT.push(line);
    if (typeof console !== 'undefined' && console.log) console.log(line);
  }

  function fail(message) {
    var err = new Error(message);
    throw err;
  }

  function show(v) {
    if (Array.isArray(v)) return JSON.stringify(v);
    if (v === null) return 'null';
    return String(v);
  }

  function check(label, actual, expected) {
    var ok = (actual === expected);
    if (!ok) {
      fail(label + ': 기대값 ' + show(expected) + ', 실제값 ' + show(actual));
    }
    passed += 1;
    log('  ✓ ' + label + ' → ' + show(actual));
  }

  function group(name) {
    log('');
    log('[' + name + ']');
  }

  /* ------------------------------------------------------------
     1. 표시 도우미
     ------------------------------------------------------------ */
  group('표시 도우미');
  check('won(1234567)', YT.won(1234567), '1,234,567');
  check('won(0)', YT.won(0), '0');
  check('signedWon(-5000)', YT.signedWon(-5000), '-5,000');
  check('signedWon(5000)', YT.signedWon(5000), '5,000');

  /* ------------------------------------------------------------
     2. 근로소득공제 (소득세법 제47조)
     ------------------------------------------------------------ */
  group('근로소득공제');
  check('총급여 300만 → 70%', YT.earnedIncomeDeduction(3000000), 2100000);
  check('총급여 1,000만 → 350만 + 40%', YT.earnedIncomeDeduction(10000000), 5500000);
  check('총급여 3,000만 → 750만 + 15%', YT.earnedIncomeDeduction(30000000), 9750000);
  check('총급여 5,000만 → 1,200만 + 5%', YT.earnedIncomeDeduction(50000000), 12250000);
  check('총급여 8,000만', YT.earnedIncomeDeduction(80000000), 13750000);
  check('총급여 1억 2,000만 → 1,475만 + 2%', YT.earnedIncomeDeduction(120000000), 15150000);
  check('총급여 4억 → 한도 2,000만 원', YT.earnedIncomeDeduction(400000000), 20000000);
  check('총급여 0', YT.earnedIncomeDeduction(0), 0);

  /* ------------------------------------------------------------
     3. 세율 · 산출세액 (소득세법 제55조)
     ------------------------------------------------------------ */
  group('과세표준별 산출세액');
  check('과세표준 1,000만 (6%)', YT.taxFromBase(10000000), 600000);
  check('과세표준 1,400만 (6%)', YT.taxFromBase(14000000), 840000);
  check('과세표준 2,000만 (15%)', YT.taxFromBase(20000000), 1740000);
  check('과세표준 5,000만 (15%)', YT.taxFromBase(50000000), 6240000);
  check('과세표준 6,000만 (24%)', YT.taxFromBase(60000000), 8640000);
  check('과세표준 1억 (35%)', YT.taxFromBase(100000000), 19560000);
  check('과세표준 2억 (38%)', YT.taxFromBase(200000000), 56060000);
  check('과세표준 4억 (40%)', YT.taxFromBase(400000000), 134060000);
  check('과세표준 6억 (42%)', YT.taxFromBase(600000000), 216060000);
  check('과세표준 20억 (45%)', YT.taxFromBase(2000000000), 834060000);
  check('과세표준 0', YT.taxFromBase(0), 0);
  check('샘플 과세표준 34,050,616', YT.taxFromBase(34050616), 3847592);
  check('구간 라벨 15%', YT.taxBracket(34050616).label, '15%');

  /* ------------------------------------------------------------
     4. 근로소득세액공제 (소득세법 제59조)
     ------------------------------------------------------------ */
  group('근로소득세액공제');
  check('산출세액 90만 · 총급여 3,000만 → 55%', YT.laborTaxCredit(30000000, 900000).credit, 495000);
  check('산출세액 200만 · 총급여 6,000만 → 한도 66만', YT.laborTaxCredit(60000000, 2000000).credit, 660000);
  check('총급여 4,000만 한도 684,000', YT.laborTaxCredit(40000000, 2000000).cap, 684000);
  check('총급여 4,000만 공제액', YT.laborTaxCredit(40000000, 2000000).credit, 684000);
  check('총급여 4,300만 한도 66만', YT.laborTaxCredit(43000000, 2000000).credit, 660000);
  check('총급여 7,500만 한도 50만', YT.laborTaxCredit(75000000, 3000000).credit, 500000);
  check('총급여 1억 3,000만 한도 20만', YT.laborTaxCredit(130000000, 5000000).credit, 200000);

  /* ------------------------------------------------------------
     5. 4대보험료 추정 (2026년 요율)
     ------------------------------------------------------------ */
  group('4대보험료 추정');
  var si = YT.estimateSocialInsurance(62000000);
  check('국민연금 4.75% (월 516.6만)', si.pension, 2944620);
  check('건강보험 3.595%', si.health, 2228892);
  check('장기요양 = 건강보험료 × 13.14%', si.ltc, 292872);
  check('고용보험 0.9%', si.employment, 558000);
  check('합계', si.total, 6024384);
  check('국민연금 상한 (총급여 1.2억)', YT.estimateSocialInsurance(120000000).pension, 3756300);
  check('총급여 0 → 0', YT.estimateSocialInsurance(0).total, 0);

  /* ------------------------------------------------------------
     6. 신용카드 등 소득공제 (조세특례제한법 제126조의2)
     ------------------------------------------------------------ */
  group('신용카드 등 소득공제');
  var cardSample = YT.creditCardDeduction({
    gross: 62000000, children: 2, creditCard: 18000000, debitCash: 6000000,
    marketTransit: 1800000, culture: 600000
  });
  check('샘플 문턱 25% = 15,500,000', cardSample.threshold, 15500000);
  check('샘플 기본한도 300만 + 자녀 2명 100만', cardSample.limit, 4000000);
  check('샘플 공제액 3,075,000', cardSample.total, 3075000);

  check('문턱 미달 → 0',
    YT.creditCardDeduction({ gross: 40000000, children: 0, creditCard: 9000000 }).total, 0);
  check('자녀 0명 기본한도 300만',
    YT.creditCardDeduction({ gross: 60000000, children: 0, creditCard: 25000000 }).limit, 3000000);
  check('자녀 1명 기본한도 350만',
    YT.creditCardDeduction({ gross: 60000000, children: 1, creditCard: 25000000 }).limit, 3500000);
  check('신용카드 15% 계산',
    YT.creditCardDeduction({ gross: 60000000, children: 0, creditCard: 25000000 }).total, 1500000);
  check('7,000만 원 초과 자녀 0명 한도 250만',
    YT.creditCardDeduction({ gross: 80000000, children: 0, creditCard: 25000000 }).limit, 2500000);
  check('7,000만 원 초과 자녀 2명 한도 300만',
    YT.creditCardDeduction({ gross: 80000000, children: 2, creditCard: 25000000 }).limit, 3000000);
  check('7,000만 원 초과 문화체육 30% 미적용',
    YT.creditCardDeduction({ gross: 80000000, children: 2, creditCard: 40000000, culture: 5000000 }).cultureEligible, false);
  check('신용카드보다 체크카드 먼저 차감',
    YT.creditCardDeduction({ gross: 40000000, children: 0, creditCard: 4000000, debitCash: 8000000 }).total, 600000);
  check('기본한도 초과분 + 전통시장 추가공제',
    YT.creditCardDeduction({ gross: 60000000, children: 0, creditCard: 40000000, marketTransit: 2000000 }).total, 3800000);

  /* ------------------------------------------------------------
     7. 자녀세액공제 (소득세법 제59조의2)
     ------------------------------------------------------------ */
  group('자녀세액공제 (2026년 귀속 9세 이상)');
  check('0명', YT.childTaxCredit(0), 0);
  check('1명 25만', YT.childTaxCredit(1), 250000);
  check('2명 55만', YT.childTaxCredit(2), 550000);
  check('3명 95만', YT.childTaxCredit(3), 950000);
  check('4명 135만', YT.childTaxCredit(4), 1350000);

  /* ------------------------------------------------------------
     8. 연금계좌 세액공제 (소득세법 제59조의3)
     ------------------------------------------------------------ */
  group('연금계좌 세액공제');
  var penLow = YT.pensionCredit({ gross: 50000000, pensionSavings: 3000000, irp: 1800000 });
  check('총급여 5,000만 공제율 15%', penLow.rate, 0.15);
  check('연금저축 300만 + IRP 180만 → 72만', penLow.credit, 720000);
  var penOverPension = YT.pensionCredit({ gross: 60000000, pensionSavings: 7000000, irp: 0 });
  check('연금저축만 700만 → 600만 인정', penOverPension.totalEligible, 6000000);
  check('총급여 6,000만 공제율 12% → 72만', penOverPension.credit, 720000);
  var penIrp = YT.pensionCredit({ gross: 60000000, pensionSavings: 2000000, irp: 8000000 });
  check('연금저축 200만 + IRP 800만 → 합산 900만 인정', penIrp.totalEligible, 9000000);
  check('합산 900만 × 12% = 108만', penIrp.credit, 1080000);
  check('IRP만 900만', YT.pensionCredit({ gross: 50000000, pensionSavings: 0, irp: 9000000 }).credit, 1350000);

  /* ------------------------------------------------------------
     9. 의료비 세액공제
     ------------------------------------------------------------ */
  group('의료비 세액공제');
  var med1 = YT.medicalCredit({ gross: 50000000, general: 2500000, special: 0 });
  check('총급여 3% 문턱 150만', med1.threshold, 1500000);
  check('일반 의료비 250만 → 100만 × 15%', med1.credit, 150000);
  check('일반 의료비 한도 700만', YT.medicalCredit({ gross: 50000000, general: 10000000, special: 0 }).generalBase, 7000000);
  var med2 = YT.medicalCredit({ gross: 50000000, general: 1000000, special: 3000000 });
  check('문턱 미달분 50만은 특례 의료비에서 차감', med2.base, 2500000);
  check('특례 의료비 포함 공제액', med2.credit, 375000);
  check('일반+특례 합산', YT.medicalCredit({ gross: 50000000, general: 2000000, special: 1000000 }).credit, 225000);
  check('샘플 의료비 (문턱 186만·지출 250만)', YT.medicalCredit({ gross: 62000000, general: 2500000, special: 0 }).credit, 96000);

  /* ------------------------------------------------------------
     10. 교육비 세액공제
     ------------------------------------------------------------ */
  group('교육비 세액공제');
  check('취학전·초중고 360만 → 한도 300만 × 15%',
    YT.educationCredit({ k12Count: 1, k12Amount: 3600000 }).credit, 450000);
  check('취학전·초중고 2명 한도 600만',
    YT.educationCredit({ k12Count: 2, k12Amount: 8000000 }).base, 6000000);
  check('대학생 1명 1,000만 → 한도 900만 × 15%',
    YT.educationCredit({ collegeCount: 1, collegeAmount: 10000000 }).credit, 1350000);
  check('자녀 수 0이면 한도 0',
    YT.educationCredit({ k12Count: 0, k12Amount: 1000000 }).credit, 0);
  check('본인 교육비 200만 → 한도 없음', YT.educationCredit({ selfAmount: 2000000 }).credit, 300000);

  /* ------------------------------------------------------------
     11. 기부금 · 고향사랑기부금
     ------------------------------------------------------------ */
  group('기부금 세액공제');
  var don = YT.donationCredit({ amount: 600000, incomeAmount: 49150000 });
  check('기부금 60만 → 9만', don.credit, 90000);
  check('기부금 1,500만 (1,000만 초과분 30%)',
    YT.donationCredit({ amount: 15000000, incomeAmount: 100000000 }).credit, 3000000);
  var donCap = YT.donationCredit({ amount: 20000000, incomeAmount: 40000000 });
  check('소득금액 30% 한도 1,200만', donCap.applied, 12000000);
  check('한도 내 공제액', donCap.credit, 2100000);
  check('한도 초과분 이월', donCap.carryover, 8000000);

  group('고향사랑기부금 세액공제');
  check('10만 원 → 10만 원', YT.hometownCredit(100000), 100000);
  check('20만 원 → 14만 원', YT.hometownCredit(200000), 140000);
  check('30만 원 → 15만 5,000원', YT.hometownCredit(300000), 155000);
  check('0원', YT.hometownCredit(0), 0);

  /* ------------------------------------------------------------
     12. 보장성 보험료 · 월세 세액공제
     ------------------------------------------------------------ */
  group('보장성 보험료');
  check('부양가족 3명 → 1인당 100만 원 한도', YT.insuranceCredit({ amount: 5000000, dependents: 3 }).base, 4000000);
  check('보장성 보험료 12%', YT.insuranceCredit({ amount: 5000000, dependents: 3 }).credit, 480000);

  group('월세액 세액공제');
  check('총급여 5,200만 → 17%', YT.rentCredit({ gross: 52000000, rent: 8400000 }).credit, 1428000);
  check('총급여 6,200만 → 15%', YT.rentCredit({ gross: 62000000, rent: 8400000 }).credit, 1260000);
  check('월세 1,200만 → 한도 1,000만', YT.rentCredit({ gross: 62000000, rent: 12000000 }).credit, 1500000);
  check('총급여 8,000만 원 초과 → 대상 아님', YT.rentCredit({ gross: 80000001, rent: 8400000 }).credit, 0);
  check('총급여 8,000만 원 → 대상', YT.rentCredit({ gross: 80000000, rent: 8400000 }).credit, 1260000);

  /* ------------------------------------------------------------
     13. 전체 계산 — 직장인 샘플
     ------------------------------------------------------------ */
  group('전체 계산 — 직장인 샘플');
  var res = YT.calcYearEndTax(YT.SAMPLE_PRESET);
  check('근로소득금액 49,150,000', res.laborIncome, 49150000);
  check('기본공제 6,000,000 (본인+3명)', res.basicDeduction, 6000000);
  check('공적보험료 6,024,384', res.socialInsuranceTotal, 6024384);
  check('카드 소득공제 3,075,000', res.cardDeduction.total, 3075000);
  check('소득공제 합계 15,099,384', res.incomeDeductions, 15099384);
  check('과세표준 34,050,616', res.taxableBase, 34050616);
  check('산출세액 3,847,592', res.calculatedTax, 3847592);
  check('근로소득세액공제 660,000', res.credits.labor.credit, 660000);
  check('자녀세액공제 250,000', res.credits.child, 250000);
  check('연금계좌 세액공제 576,000 (12%)', res.credits.pension.credit, 576000);
  check('의료비 세액공제 96,000', res.credits.medical.credit, 96000);
  check('교육비 세액공제 450,000', res.credits.education.credit, 450000);
  check('기부금 세액공제 90,000', res.credits.donation.credit, 90000);
  check('월세 세액공제 1,260,000', res.credits.rent.credit, 1260000);
  check('표준세액공제 미적용', res.credits.standard, 0);
  check('세액공제 합계 3,382,000', res.credits.totalComputed, 3382000);
  check('결정세액 465,592', res.determinedTax, 465592);
  check('소득세 차감 534,408 (환급)', res.diffIncomeTax, 534408);
  check('지방소득세 53,441', res.localTax, 53441);
  check('최종 환급 587,849', res.totalSettlement, 587849);

  /* ------------------------------------------------------------
     14. 전체 계산 — 표준세액공제 · 한도 · 추납
     ------------------------------------------------------------ */
  group('전체 계산 — 표준세액공제 외');
  var std = YT.calcYearEndTax({ gross: 40000000 });
  check('과세표준 23,363,248', std.taxableBase, 23363248);
  check('산출세액 2,244,487', std.calculatedTax, 2244487);
  check('근로소득세액공제 684,000', std.credits.labor.credit, 684000);
  check('표준세액공제 130,000 적용', std.credits.standard, 130000);
  check('세액공제 합계 814,000', std.credits.totalComputed, 814000);
  check('결정세액 1,430,487', std.determinedTax, 1430487);

  var capped = YT.calcYearEndTax({ gross: 25000000, pensionSavings: 9000000 });
  check('세액공제가 산출세액 초과 → capped', capped.credits.capped, true);
  check('공제 적용액 = 산출세액 724,252', capped.credits.applied, 724252);
  check('결정세액 0', capped.determinedTax, 0);

  var pay = YT.calcYearEndTax({
    gross: 62000000, withheld: 0, dependents: 3, children: 2, childEligible: 1
  });
  check('기납부 0이면 차감징수세액 음수', pay.diffIncomeTax, -3268842);
  check('지방소득세 음수', pay.localTax, -326884);
  check('최종 추가 납부액', pay.totalSettlement, -3595726);

  var rentOver = YT.calcYearEndTax({ gross: 90000000, rent: 8400000, culture: 600000 });
  check('총급여 9,000만 월세 공제 0', rentOver.credits.rent.credit, 0);
  check('총급여 9,000만 문화체육 미적용', rentOver.cardDeduction.cultureEligible, false);

  var manualSi = YT.calcYearEndTax({ gross: 40000000, autoInsurance: false, socialInsuranceManual: 3000000 });
  check('공적보험료 직접 입력 3,000,000', manualSi.socialInsuranceTotal, 3000000);

  /* ------------------------------------------------------------
     15. 절세 팁
     ------------------------------------------------------------ */
  group('절세 팁');
  var tips = YT.buildTips(res);
  if (!(tips.length >= 6)) fail('팁 개수가 6개 미만: ' + tips.length);
  passed += 1;
  log('  ✓ 팁 개수 ' + tips.length + '개');
  var first = tips[0].title;
  if (first.indexOf('4,200,000') < 0 || first.indexOf('554,400') < 0) {
    fail('연금저축·IRP 팁 금액 불일치: ' + first);
  }
  passed += 1;
  log('  ✓ 연금저축·IRP 잔여 한도 팁: ' + first);
  var zeroTips = YT.buildTips(YT.calcYearEndTax({}));
  check('총급여 0일 때 안내 팁 1개', zeroTips.length, 1);
  var overTips = YT.buildTips(std);
  var hasStandardTip = false;
  for (var t = 0; t < overTips.length; t++) {
    if (overTips[t].title.indexOf('12월 31일') >= 0) hasStandardTip = true;
  }
  check('마감 체크리스트 팁 포함', hasStandardTip, true);

  globalThis.__YT_TEST = { output: OUT.join('\n'), passed: passed };
})();
