/* ============================================================
   2026 연말정산 예상 환급액 계산기 — 계산 엔진 + 화면 연결
   외부 라이브러리 없음. 모든 계산은 브라우저 안에서만 이루어지며
   서버로 전송되는 값은 없습니다.

   기준 (2026년 귀속 · 2027년 1~2월 연말정산)
   - 소득세법 [시행 2026. 1. 1.] [법률 제21221호, 2025. 12. 23. 일부개정]
     · 제47조 근로소득공제, 제50조·제51조 기본공제·추가공제
     · 제55조 세율(6~45%), 제59조 근로소득세액공제, 제59조의2 자녀세액공제
     · 제59조의3 연금계좌세액공제, 제59조의4 특별세액공제·표준세액공제(13만원)
   - 조세특례제한법
     · 제126조의2 신용카드 등 사용금액 소득공제 (2026.1.1. 사용분,
       자녀등 1명당 기본한도 +50만원(총급여 7,000만원 이하) / +25만원(초과))
     · 제95조의2 월세액 세액공제 (한도 연 1,000만원, 15%/17%)
   - 2026년 1월 1일 이후 사용·지급·지출분 개정 반영
     · 카드 한도 자녀 수 가산, 자녀세액공제 대상 9세 이상(2016년생 이전),
       초등 저학년 예체능 학원비, 대학생 교육비 소득요건 폐지,
       고향사랑기부금 10~20만원 구간 40%, 표준세액공제 13만원
   - 2026년 12월 2일 국회 통과 개정안(월세 한도 1,400만원 등)은
     2027년 시행이므로 이 계산기(2026년 귀속)에는 반영하지 않습니다.

   ※ 화면의 '직장인 샘플'은 계산기를 체험하기 위한 가상의 예시입니다.
   ============================================================ */

(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.YT = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', api._boot);
    } else {
      api._boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------
     1. 2026년 귀속 기준값
     ------------------------------------------------------------ */
  var LIMITS = {
    basicPerPerson: 1500000,        // 기본공제 1인당 (본인 포함)
    earnedCap: 20000000,             // 근로소득공제 한도
    cardThresholdRate: 0.25,         // 총급여의 25% 초과분부터
    cardBaseLow: 3000000,            // 총급여 7,000만원 이하 기본한도
    cardBaseHigh: 2500000,           // 7,000만원 초과 기본한도
    cardChildBonusLow: 500000,       // 7,000만원 이하, 자녀등 1명당
    cardChildBonusHigh: 250000,      // 7,000만원 초과, 자녀등 1명당
    cardChildBonusMaxChildren: 2,    // 2명 이상은 같은 금액
    cardExtraCapLow: 3000000,        // 추가한도 (전통시장·대중교통+문화체육)
    cardExtraCapHigh: 2000000,       // 추가한도 (전통시장·대중교통)
    cardRateCredit: 0.15,
    cardRateDebit: 0.30,
    cardRateMarket: 0.40,
    cardRateCulture: 0.30,
    cardCultureIncomeLimit: 70000000,
    rentCap: 10000000,               // 월세액 연 1,000만원 한도
    rentRateLow: 0.17,               // 총급여 5,500만원 이하
    rentRateHigh: 0.15,              // 5,500만~8,000만원
    rentIncomeLimit: 80000000,
    pensionSavingsCap: 6000000,      // 연금저축 600만원
    pensionTotalCap: 9000000,        // 연금저축+IRP 900만원
    pensionRateLow: 0.15,            // 총급여 5,500만원 이하
    pensionRateHigh: 0.12,
    pensionIncomeThreshold: 55000000,
    medicalThresholdRate: 0.03,      // 총급여 3% 초과분
    medicalGeneralCap: 7000000,      // 일반 부양가족 의료비 700만원
    medicalRate: 0.15,
    eduK12Cap: 3000000,              // 취학전·초중고 1명당 300만원
    eduCollegeCap: 9000000,          // 대학생 1명당 900만원
    eduRate: 0.15,
    donationRate: 0.15,
    donationHighRate: 0.30,
    donationHighStart: 10000000,     // 1,000만원 초과분 30%
    donationLimitRate: 0.30,         // 소득금액 30% 한도
    hometownCap: 20000000,           // 고향사랑기부금 연 2,000만원
    insurancePerPerson: 1000000,     // 보장성 보험료 1인당 100만원
    insuranceRate: 0.12,
    standardCredit: 130000,          // 표준세액공제 13만원
    localTaxRate: 0.10,              // 지방소득세 = 소득세의 10%
    laborCreditThreshold: 1300000,   // 근로소득세액공제 55%/30% 경계
    laborCreditBase: 715000,         // 130만원 × 55%
    childCredit: { one: 250000, two: 550000, extra: 400000 }
  };

  /* 종합소득세 기본세율 (소득세법 제55조) */
  var TAX_BRACKETS = [
    { limit: 14000000,   rate: 0.06, progressive: 0,       label: '6%' },
    { limit: 50000000,   rate: 0.15, progressive: 1260000, label: '15%' },
    { limit: 88000000,   rate: 0.24, progressive: 5760000, label: '24%' },
    { limit: 150000000,  rate: 0.35, progressive: 15440000, label: '35%' },
    { limit: 300000000,  rate: 0.38, progressive: 19940000, label: '38%' },
    { limit: 500000000,  rate: 0.40, progressive: 25940000, label: '40%' },
    { limit: 1000000000, rate: 0.42, progressive: 35940000, label: '42%' },
    { limit: Infinity,   rate: 0.45, progressive: 65940000, label: '45%' }
  ];

  /* 2026년 4대보험 근로자 부담률 (국민연금공단·4대사회보험 정보연계센터) */
  var SOCIAL_INSURANCE = {
    pensionRate: 0.0475,            // 국민연금 9.5%의 근로자 부담
    pensionMaxBase: 6590000,         // 2026.7.1.~2027.6.30. 기준소득월액 상한
    pensionMinBase: 410000,
    healthRate: 0.03595,             // 건강보험 7.19%의 근로자 부담
    ltcRateOnHealth: 0.1314,         // 장기요양보험료 = 건강보험료 × 13.14%
    employmentRate: 0.009            // 고용보험 실업급여 근로자 부담 0.9%
  };

  /* ------------------------------------------------------------
     2. 공통 도우미
     ------------------------------------------------------------ */
  function num(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback || 0;
    var n = Number(v);
    if (!isFinite(n) || n < 0) return fallback || 0;
    return n;
  }

  function whole(v) {
    var n = Math.floor(num(v));
    return n < 0 ? 0 : n;
  }

  function won(n) {
    var v = Math.round(Number(n) || 0);
    var sign = v < 0 ? '-' : '';
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + s;
  }

  function signedWon(n) {
    var v = Math.round(Number(n) || 0);
    return (v < 0 ? '-' : '') + won(Math.abs(v));
  }

  /* ------------------------------------------------------------
     3. 소득 · 세율 계산
     ------------------------------------------------------------ */

  /* 근로소득공제 (소득세법 제47조) */
  function earnedIncomeDeduction(gross) {
    gross = num(gross);
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    d = Math.floor(d);
    return Math.min(d, LIMITS.earnedCap, gross);
  }

  function taxBracket(base) {
    base = num(base);
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (base <= TAX_BRACKETS[i].limit) return TAX_BRACKETS[i];
    }
    return TAX_BRACKETS[TAX_BRACKETS.length - 1];
  }

  /* 과세표준 → 산출세액 */
  function taxFromBase(base) {
    base = Math.max(0, num(base));
    if (base <= 0) return 0;
    var b = taxBracket(base);
    var t = base * b.rate - b.progressive;
    return Math.max(0, Math.floor(t));
  }

  /* 근로소득세액공제 (소득세법 제59조) */
  function laborTaxCredit(gross, calculatedTax) {
    gross = num(gross);
    calculatedTax = Math.max(0, num(calculatedTax));
    var raw;
    if (calculatedTax <= LIMITS.laborCreditThreshold) {
      raw = calculatedTax * 0.55;
    } else {
      raw = LIMITS.laborCreditBase + (calculatedTax - LIMITS.laborCreditThreshold) * 0.30;
    }
    var cap;
    if (gross <= 33000000) {
      cap = 740000;
    } else if (gross <= 70000000) {
      cap = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    } else if (gross <= 120000000) {
      cap = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    } else {
      cap = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    }
    cap = Math.floor(cap);
    return { raw: Math.floor(raw), cap: cap, credit: Math.min(Math.floor(raw), cap) };
  }

  /* ------------------------------------------------------------
     4. 소득공제 항목
     ------------------------------------------------------------ */

  /* 4대보험료 근로자 부담분 추정 (소득공제 전액) */
  function estimateSocialInsurance(gross) {
    gross = num(gross);
    if (gross <= 0) {
      return { pension: 0, health: 0, ltc: 0, employment: 0, total: 0, pensionBase: 0 };
    }
    var monthly = gross / 12;
    var pensionBase = Math.floor(monthly / 1000) * 1000; // 기준소득월액 천원 미만 절사
    if (pensionBase > SOCIAL_INSURANCE.pensionMaxBase) pensionBase = SOCIAL_INSURANCE.pensionMaxBase;
    if (pensionBase < SOCIAL_INSURANCE.pensionMinBase) pensionBase = SOCIAL_INSURANCE.pensionMinBase;
    var pensionMonthly = Math.floor(pensionBase * SOCIAL_INSURANCE.pensionRate);
    var healthMonthly = Math.floor(monthly * SOCIAL_INSURANCE.healthRate);
    var ltcMonthly = Math.floor(healthMonthly * SOCIAL_INSURANCE.ltcRateOnHealth);
    var employmentMonthly = Math.floor(monthly * SOCIAL_INSURANCE.employmentRate);
    var pension = pensionMonthly * 12;
    var health = healthMonthly * 12;
    var ltc = ltcMonthly * 12;
    var employment = employmentMonthly * 12;
    return {
      pensionBase: pensionBase,
      monthlyGross: monthly,
      pension: pension,
      health: health,
      ltc: ltc,
      employment: employment,
      total: pension + health + ltc + employment
    };
  }

  /* 신용카드 등 사용금액 소득공제 (조세특례제한법 제126조의2) */
  function creditCardDeduction(p) {
    p = p || {};
    var gross = num(p.gross);
    var children = Math.floor(num(p.children));
    var S = num(p.creditCard);      // 신용카드
    var D = num(p.debitCash);       // 체크카드·직불·선불·현금영수증
    var M = num(p.marketTransit);   // 전통시장 + 대중교통 (공제율 40%)
    var cultureEligible = gross <= LIMITS.cardCultureIncomeLimit;
    var C = cultureEligible ? num(p.culture) : 0; // 문화체육 (30%)
    var threshold = Math.floor(gross * LIMITS.cardThresholdRate);

    var low = gross <= LIMITS.cardCultureIncomeLimit;
    var baseLimit = low ? LIMITS.cardBaseLow : LIMITS.cardBaseHigh;
    var bonusPerChild = low ? LIMITS.cardChildBonusLow : LIMITS.cardChildBonusHigh;
    var childBonus = Math.min(children, LIMITS.cardChildBonusMaxChildren) * bonusPerChild;
    var limit = baseLimit + childBonus;
    var extraCap = low ? LIMITS.cardExtraCapLow : LIMITS.cardExtraCapHigh;
    var totalUsage = S + D + M + C;

    var out = {
      threshold: threshold,
      totalUsage: totalUsage,
      excessUsage: Math.max(0, totalUsage - threshold),
      baseLimit: baseLimit,
      childBonus: childBonus,
      limit: limit,
      extraCap: extraCap,
      cultureEligible: cultureEligible,
      computed: 0,
      main: 0,
      excess: 0,
      extra: 0,
      total: 0
    };
    if (gross <= 0 || totalUsage <= threshold) return out;

    /* 최저사용금액(총급여 25%)은 공제율이 낮은 결제수단부터 차감합니다. */
    var rem = threshold;
    var useS = Math.min(S, rem); rem -= useS;
    var useD = Math.min(D, rem); rem -= useD;
    var useM = Math.min(M, rem); rem -= useM;
    var useC = Math.min(C, rem); rem -= useC;

    var computed = Math.floor(
      (S - useS) * LIMITS.cardRateCredit +
      (D - useD) * LIMITS.cardRateDebit +
      (M - useM) * LIMITS.cardRateMarket +
      (C - useC) * LIMITS.cardRateCulture
    );
    out.computed = computed;
    out.main = Math.min(computed, limit);
    out.excess = Math.max(0, computed - limit);
    if (out.excess > 0) {
      var extraSource = Math.floor(M * LIMITS.cardRateMarket + C * LIMITS.cardRateCulture);
      out.extra = Math.min(out.excess, extraSource, extraCap);
    }
    out.total = out.main + out.extra;
    return out;
  }

  /* ------------------------------------------------------------
     5. 세액공제 항목
     ------------------------------------------------------------ */

  /* 자녀세액공제 (소득세법 제59조의2) — 2026년 귀속 대상: 9세 이상(2016년생 이전) */
  function childTaxCredit(eligibleChildren) {
    var n = Math.floor(num(eligibleChildren));
    if (n <= 0) return 0;
    if (n === 1) return LIMITS.childCredit.one;
    if (n === 2) return LIMITS.childCredit.two;
    return LIMITS.childCredit.two + (n - 2) * LIMITS.childCredit.extra;
  }

  /* 연금계좌 세액공제 (소득세법 제59조의3) */
  function pensionCredit(p) {
    p = p || {};
    var gross = num(p.gross);
    var pension = num(p.pensionSavings);
    var irp = num(p.irp);
    var pensionEligible = Math.min(pension, LIMITS.pensionSavingsCap);
    var irpEligible = Math.min(irp, Math.max(0, LIMITS.pensionTotalCap - pensionEligible));
    var totalEligible = pensionEligible + irpEligible;
    var rate = gross <= LIMITS.pensionIncomeThreshold ? LIMITS.pensionRateLow : LIMITS.pensionRateHigh;
    return {
      pension: pension,
      irp: irp,
      pensionEligible: pensionEligible,
      irpEligible: irpEligible,
      totalEligible: totalEligible,
      rate: rate,
      credit: Math.floor(totalEligible * rate),
      pensionCap: LIMITS.pensionSavingsCap,
      totalCap: LIMITS.pensionTotalCap
    };
  }

  /* 의료비 세액공제 (소득세법 제59조의4 제2항) */
  function medicalCredit(p) {
    p = p || {};
    var gross = num(p.gross);
    var general = num(p.general);   // 일반 부양가족 의료비 (3% 문턱, 연 700만원 한도)
    var special = num(p.special);   // 본인·6세 이하·65세 이상·장애인 등 (한도 없음)
    var threshold = Math.floor(gross * LIMITS.medicalThresholdRate);
    var generalBase = 0;
    var specialBase = 0;
    if (general >= threshold) {
      generalBase = Math.min(general - threshold, LIMITS.medicalGeneralCap);
      specialBase = special;
    } else {
      /* 일반 의료비가 3% 문턱에 미달하면 그 부족분을 특례 의료비에서 뺍니다. */
      var shortfall = threshold - general;
      specialBase = Math.max(0, special - shortfall);
    }
    var base = generalBase + specialBase;
    return {
      threshold: threshold,
      general: general,
      special: special,
      generalBase: generalBase,
      specialBase: specialBase,
      base: base,
      credit: Math.floor(base * LIMITS.medicalRate)
    };
  }

  /* 교육비 세액공제 (소득세법 제59조의4 제3항) */
  function educationCredit(p) {
    p = p || {};
    var k12Count = Math.floor(num(p.k12Count));
    var collegeCount = Math.floor(num(p.collegeCount));
    var k12 = num(p.k12Amount);
    var college = num(p.collegeAmount);
    var self = num(p.selfAmount);
    var k12Base = Math.min(k12, LIMITS.eduK12Cap * k12Count);
    var collegeBase = Math.min(college, LIMITS.eduCollegeCap * collegeCount);
    var base = k12Base + collegeBase + self;
    return {
      k12Count: k12Count,
      k12: k12,
      k12Base: k12Base,
      collegeCount: collegeCount,
      college: college,
      collegeBase: collegeBase,
      self: self,
      base: base,
      credit: Math.floor(base * LIMITS.eduRate)
    };
  }

  /* 기부금 세액공제 (소득세법 제59조의4 제4항) */
  function donationCredit(p) {
    p = p || {};
    var amount = num(p.amount);
    var incomeAmount = num(p.incomeAmount); // 종합소득금액 (근로소득만 있으면 근로소득금액)
    var limit = Math.floor(incomeAmount * LIMITS.donationLimitRate);
    var applied = Math.min(amount, limit);
    var credit;
    if (applied <= LIMITS.donationHighStart) {
      credit = Math.floor(applied * LIMITS.donationRate);
    } else {
      credit = Math.floor(LIMITS.donationHighStart * LIMITS.donationRate +
        (applied - LIMITS.donationHighStart) * LIMITS.donationHighRate);
    }
    return { amount: amount, limit: limit, applied: applied, credit: credit, carryover: Math.max(0, amount - applied) };
  }

  /* 고향사랑기부금 세액공제 (2026년: 10만원까지 100%, 10~20만원 40%, 20만원 초과 15%) */
  function hometownCredit(amount) {
    var a = num(amount);
    var h = Math.min(a, LIMITS.hometownCap);
    var c = Math.min(h, 100000) * 1.0;
    if (h > 100000) c += (Math.min(h, 200000) - 100000) * 0.40;
    if (h > 200000) c += (h - 200000) * 0.15;
    return Math.floor(c);
  }

  /* 보장성 보험료 세액공제 (1인당 연 100만원, 12%) */
  function insuranceCredit(p) {
    p = p || {};
    var amount = num(p.amount);
    var people = 1 + Math.floor(num(p.dependents));
    var cap = LIMITS.insurancePerPerson * people;
    var base = Math.min(amount, cap);
    return { base: base, cap: cap, credit: Math.floor(base * LIMITS.insuranceRate) };
  }

  /* 월세액 세액공제 (조세특례제한법 제95조의2) */
  function rentCredit(p) {
    p = p || {};
    var gross = num(p.gross);
    var rent = num(p.rent);
    var eligible = gross > 0 && gross <= LIMITS.rentIncomeLimit;
    var base = eligible ? Math.min(rent, LIMITS.rentCap) : 0;
    var rate = gross <= LIMITS.pensionIncomeThreshold ? LIMITS.rentRateLow : LIMITS.rentRateHigh;
    return {
      eligible: eligible,
      rent: rent,
      base: base,
      cap: LIMITS.rentCap,
      rate: rate,
      credit: eligible ? Math.floor(base * rate) : 0
    };
  }

  /* ------------------------------------------------------------
     6. 전체 계산
     ------------------------------------------------------------ */
  function normalizeInput(raw) {
    raw = raw || {};
    return {
      gross: num(raw.gross),
      withheld: num(raw.withheld),
      dependents: Math.floor(num(raw.dependents)),          // 본인 제외 기본공제 대상 수
      children: Math.floor(num(raw.children)),              // 그중 자녀 수 (카드 한도 가산)
      childEligible: Math.floor(num(raw.childEligible)),    // 그중 9세 이상 (자녀세액공제)
      creditCard: num(raw.creditCard),
      debitCash: num(raw.debitCash),
      marketTransit: num(raw.marketTransit),
      culture: num(raw.culture),
      rent: num(raw.rent),
      pensionSavings: num(raw.pensionSavings),
      irp: num(raw.irp),
      medicalGeneral: num(raw.medicalGeneral),
      medicalSpecial: num(raw.medicalSpecial),
      k12Count: Math.floor(num(raw.k12Count)),
      k12Amount: num(raw.k12Amount),
      collegeCount: Math.floor(num(raw.collegeCount)),
      collegeAmount: num(raw.collegeAmount),
      eduSelf: num(raw.eduSelf),
      donation: num(raw.donation),
      hometown: num(raw.hometown),
      insurance: num(raw.insurance),
      otherDeduction: num(raw.otherDeduction),
      autoInsurance: raw.autoInsurance !== false,
      socialInsuranceManual: num(raw.socialInsuranceManual)
    };
  }

  function calcYearEndTax(raw) {
    var i = normalizeInput(raw);
    var gross = i.gross;

    /* ① 근로소득공제 */
    var earned = earnedIncomeDeduction(gross);
    var laborIncome = Math.max(0, gross - earned);

    /* ② 소득공제 */
    var basic = (1 + i.dependents) * LIMITS.basicPerPerson;
    var si = i.autoInsurance
      ? estimateSocialInsurance(gross)
      : { pension: 0, health: 0, ltc: 0, employment: 0, total: i.socialInsuranceManual, manual: true };
    var siTotal = Math.floor(num(si.total));
    var card = creditCardDeduction({
      gross: gross, children: i.children,
      creditCard: i.creditCard, debitCash: i.debitCash,
      marketTransit: i.marketTransit, culture: i.culture
    });
    var otherDeduction = i.otherDeduction;
    var incomeDeductions = basic + siTotal + card.total + otherDeduction;
    var taxableBase = Math.max(0, laborIncome - incomeDeductions);

    /* ③ 산출세액 */
    var bracket = taxBracket(taxableBase);
    var calculatedTax = taxFromBase(taxableBase);

    /* ④ 세액공제 */
    var labor = laborTaxCredit(gross, calculatedTax);
    var childCredit = childTaxCredit(i.childEligible);
    var pension = pensionCredit({ gross: gross, pensionSavings: i.pensionSavings, irp: i.irp });
    var medical = medicalCredit({ gross: gross, general: i.medicalGeneral, special: i.medicalSpecial });
    var education = educationCredit({
      k12Count: i.k12Count, k12Amount: i.k12Amount,
      collegeCount: i.collegeCount, collegeAmount: i.collegeAmount,
      selfAmount: i.eduSelf
    });
    var donation = donationCredit({ amount: i.donation, incomeAmount: laborIncome });
    var insurance = insuranceCredit({ amount: i.insurance, dependents: i.dependents });
    var hometown = hometownCredit(i.hometown);
    var rent = rentCredit({ gross: gross, rent: i.rent });

    var specialSum = medical.credit + education.credit + donation.credit + insurance.credit;
    var specialAndRent = specialSum + rent.credit;
    var useStandard = gross > 0 && specialAndRent < LIMITS.standardCredit;
    var appliedSpecial = useStandard ? 0 : specialSum;
    var appliedRent = useStandard ? 0 : rent.credit;
    var standard = useStandard ? LIMITS.standardCredit : 0;

    var creditTotal = labor.credit + childCredit + pension.credit + appliedSpecial + hometown + appliedRent + standard;
    var creditApplied = Math.min(creditTotal, calculatedTax);
    var determinedTax = calculatedTax - creditApplied;

    /* ⑤ 기납부세액과 비교 → 환급/추납 (지방소득세는 소득세의 10%) */
    var diffIncomeTax = Math.round(i.withheld) - determinedTax;
    var localTax = Math.round(diffIncomeTax * LIMITS.localTaxRate);
    var totalSettlement = diffIncomeTax + localTax;

    return {
      input: i,
      earnedDeduction: earned,
      laborIncome: laborIncome,
      basicDeduction: basic,
      socialInsurance: si,
      socialInsuranceTotal: siTotal,
      cardDeduction: card,
      otherDeduction: otherDeduction,
      incomeDeductions: incomeDeductions,
      taxableBase: taxableBase,
      bracket: bracket,
      calculatedTax: calculatedTax,
      credits: {
        labor: labor,
        child: childCredit,
        pension: pension,
        medical: medical,
        education: education,
        donation: donation,
        insurance: insurance,
        hometown: hometown,
        rent: rent,
        specialSum: specialSum,
        appliedSpecial: appliedSpecial,
        appliedRent: appliedRent,
        standard: standard,
        useStandard: useStandard,
        totalComputed: creditTotal,
        applied: creditApplied,
        capped: calculatedTax > 0 && creditTotal > calculatedTax
      },
      determinedTax: determinedTax,
      withheld: Math.round(i.withheld),
      diffIncomeTax: diffIncomeTax,
      localTax: localTax,
      totalSettlement: totalSettlement
    };
  }

  /* ------------------------------------------------------------
     7. 절세 팁 (계산 결과에 따라 달라짐)
     ------------------------------------------------------------ */
  function buildTips(res) {
    var tips = [];
    var i = res.input;
    var gross = i.gross;
    if (gross <= 0) {
      tips.push({
        type: 'info',
        title: '총급여를 입력하면 맞춤 절세 팁이 나옵니다',
        text: '총급여와 카드·월세·연금저축 납입액 등을 넣으면 12월 31일까지 남은 한도와 추가로 줄일 수 있는 세금을 계산해 드립니다. 처음이면 위의 "직장인 샘플 불러오기"를 눌러 보세요.'
      });
      return tips;
    }

    /* 1) 연금저축·IRP */
    var pension = res.credits.pension;
    var pensionRemain = Math.max(0, LIMITS.pensionTotalCap - pension.totalEligible);
    var ratePct = Math.round(pension.rate * 100);
    var taxRoomNote = res.determinedTax <= 0
      ? ' 다만 지금은 세액공제로 결정세액이 0원이라, 추가 납입의 환급 효과가 나타나지 않을 수 있습니다.'
      : '';
    if (pensionRemain > 0) {
      var saveIncome = Math.floor(pensionRemain * pension.rate);
      var saveTotal = Math.floor(saveIncome * (1 + LIMITS.localTaxRate));
      var pensionOnlyRemain = Math.max(0, LIMITS.pensionSavingsCap - pension.pensionEligible);
      tips.push({
        type: 'info',
        title: '연금저축·IRP에 ' + won(pensionRemain) + '원 더 넣으면 세금 약 ' + won(saveTotal) + '원 절감',
        text: '연금저축은 연 600만원, IRP·퇴직연금과 합쳐 연 900만원까지 세액공제 대상입니다. 지금까지 공제 대상 납입액은 ' +
          won(pension.totalEligible) + '원이고, 남은 한도는 ' + won(pensionRemain) + '원입니다. 공제율은 ' + ratePct +
          '%(지방소득세 포함 ' + (ratePct * 1.1).toFixed(1) + '%). 12월 31일까지 납입해야 2026년 귀속에 반영됩니다.' +
          (pensionOnlyRemain > 0 ? ' 연금저축 단독으로는 ' + won(pensionOnlyRemain) + '원이 남아 있고, 600만원을 넘는 금액은 IRP에 넣어야 합니다.' : '') +
          taxRoomNote
      });
    } else {
      tips.push({
        type: 'info',
        title: '연금계좌 900만원 한도를 모두 채웠습니다',
        text: '연금저축·IRP 납입으로 세액공제 한도(연 900만원)를 가득 채웠습니다. ISA 만기자금을 연금계좌로 옮기면 옮긴 금액의 10%(최대 300만원)까지 추가로 공제받을 수 있습니다(해당자에 한함).'
      });
    }

    /* 2) 신용카드 등 사용금액 소득공제 */
    var card = res.cardDeduction;
    if (card.totalUsage <= card.threshold) {
      tips.push({
        type: 'warn',
        title: '카드 사용액이 총급여 25% 문턱보다 ' + won(card.threshold - card.totalUsage) + '원 적습니다',
        text: '신용카드 등 소득공제는 총급여의 25%(' + won(card.threshold) + '원)를 넘게 쓴 금액부터 시작됩니다. 남은 기간 동안 체크카드·현금영수증(공제율 30%)으로 쓰면 신용카드(15%)보다 두 배 빠르게 문턱을 채울 수 있습니다.'
      });
    } else {
      var cardRoom = Math.max(0, card.limit - card.main);
      if (cardRoom > 0) {
        tips.push({
          type: 'info',
          title: '카드 소득공제 기본한도가 ' + won(cardRoom) + '원 남았습니다',
          text: '총급여 ' + (gross <= LIMITS.cardCultureIncomeLimit ? '7,000만원 이하' : '7,000만원 초과') +
            ', 자녀 등 ' + i.children + '명 기준 기본한도는 ' + won(card.limit) + '원입니다. 남은 한도를 체크카드·현금영수증(30%)으로 채우면 신용카드(15%)보다 두 배 빠릅니다. ' +
            '전통시장·대중교통(40%)은 기본한도와 별도로 연 ' + won(card.extraCap) + '원까지 추가로 공제됩니다.'
        });
      } else {
        tips.push({
          type: 'info',
          title: '카드 소득공제 기본한도를 채웠습니다',
          text: '기본한도 ' + won(card.limit) + '원을 모두 채웠습니다. 전통시장·대중교통 사용분(40%)은 별도 한도(연 ' +
            won(card.extraCap) + '원' + (card.cultureEligible ? ', 문화체육 포함' : '') + ')로 최대 ' + won(card.extra) + '원을 더 공제받았습니다.'
        });
      }
    }

    /* 3) 월세 세액공제 */
    if (i.rent > 0) {
      if (!res.credits.rent.eligible) {
        tips.push({
          type: 'warn',
          title: '총급여 8,000만원 초과로 월세 세액공제 대상이 아닙니다',
          text: '월세액 세액공제는 총급여 8,000만원(종합소득금액 7,000만원) 이하 무주택 세대주 등에게 적용됩니다. 그 밖에 주택청약저축(연 300만원의 40%)이나 주택자금 소득공제를 확인해 보세요.'
        });
      } else {
        var rentRoom = Math.max(0, LIMITS.rentCap - i.rent);
        if (rentRoom > 0) {
          tips.push({
            type: 'info',
            title: '월세 세액공제 한도까지 ' + won(rentRoom) + '원 남았습니다',
            text: '연간 월세 ' + won(i.rent) + '원 중 ' + won(res.credits.rent.base) + '원에 ' + Math.round(res.credits.rent.rate * 100) +
              '%를 적용해 세액공제 ' + won(res.credits.rent.credit) + '원을 받습니다. 한도는 연 1,000만원(부부 합산)입니다. 내년 1~2월 연말정산 때 주민등록등본·임대차계약서 사본·월세 이체 내역을 준비하세요.'
          });
        } else {
          tips.push({
            type: 'info',
            title: '월세 1,000만원 한도를 다 채웠습니다',
            text: '월세 세액공제는 연간 월세 1,000만원까지 적용됩니다. 올해 월세 ' + won(i.rent) + '원 중 ' + won(res.credits.rent.base) +
              '원이 공제 대상으로 세액공제 ' + won(res.credits.rent.credit) + '원입니다. 2027년 1월 1일 이후 납부하는 월세부터는 한도가 연 1,400만원으로 늘어납니다.'
          });
        }
      }
    } else {
      tips.push({
        type: 'info',
        title: '월세를 낸다면 세액공제 대상인지 확인하세요',
        text: '무주택 세대주(또는 요건을 갖춘 세대원·맞벌이 주말부부 배우자)로서 총급여 8,000만원 이하면 연간 월세 1,000만원의 15~17%(총급여 5,500만원 이하 17%)를 세액공제받을 수 있습니다. 2026년부터는 서로 다른 시·군·구에 사는 무주택 맞벌이 주말부부도 부부 합산 연 1,000만원까지 각자 공제받을 수 있습니다.'
      });
    }

    /* 4) 의료비 */
    var med = res.credits.medical;
    if (med.general < med.threshold) {
      tips.push({
        type: 'warn',
        title: '의료비가 총급여 3% 문턱보다 ' + won(med.threshold - med.general) + '원 적습니다',
        text: '의료비 세액공제는 총급여의 3%(' + won(med.threshold) + '원)를 넘는 금액의 15%부터 적용됩니다. 연말까지 안경·콘택트렌즈(1인당 50만원), 산후조리원(출산 1회 200만원) 비용도 공제 대상이며, 본인·65세 이상·6세 이하·장애인 의료비는 문턱 없이 공제됩니다. 실손보험금을 받은 금액은 빼고 적으세요.'
      });
    } else if (med.credit > 0) {
      tips.push({
        type: 'info',
        title: '의료비 세액공제 ' + won(med.credit) + '원 적용',
        text: '총급여 3% 문턱(' + won(med.threshold) + '원)을 넘는 의료비 중 공제대상 금액은 ' + won(med.base) + '원입니다. 본인·65세 이상·6세 이하·장애인의 의료비는 한도 없이 전액 공제되니 아직 넣지 않았다면 "본인 등 의료비" 칸에 추가해 보세요.'
      });
    } else if (med.special > 0) {
      tips.push({
        type: 'info',
        title: '본인·65세 이상·6세 이하·장애인 의료비는 문턱 없이 공제됩니다',
        text: '의료비 총액이 총급여의 3%(' + won(med.threshold) + '원) 문턱에 미달해 올해는 의료비 세액공제가 0원입니다. 다만 본인·65세 이상·6세 이하·장애인의 의료비는 문턱 없이 공제되므로 해당 금액을 따로 입력해 보세요.'
      });
    }

    /* 5) 교육비 */
    var edu = res.credits.education;
    if (i.k12Amount > 0 && i.k12Count === 0) {
      tips.push({
        type: 'warn',
        title: '취학 전·초중고 자녀 수가 0이라 교육비 공제가 0원입니다',
        text: '교육비는 자녀 1명당 연 300만원(대학생은 900만원)까지 공제됩니다. 입력칸의 "취학 전·초중고 자녀 수"를 실제 인원으로 고쳐 주세요.'
      });
    } else if (edu.credit > 0) {
      tips.push({
        type: 'info',
        title: '교육비 세액공제 ' + won(edu.credit) + '원 적용',
        text: '공제대상 교육비는 ' + won(edu.base) + '원입니다. 2026년부터 9세 미만 또는 초등 2학년 이하 자녀의 예능학원·체육시설 수강료도 15% 공제되고, 대학생 자녀로부터 소득이 있어도 부모가 낸 등록금은 공제됩니다.'
      });
    }

    /* 6) 기부금·고향사랑기부금 */
    var donation = res.credits.donation;
    tips.push({
      type: 'info',
      title: '고향사랑기부금 20만원이면 14만 4,000원 절세',
      text: '2026년부터 고향사랑기부금은 10만원까지 전액, 10만~20만원 구간은 40%, 20만원 초과분은 15%를 세액공제합니다(지방소득세 포함 시 44%·16.5%). 답례품도 별도로 받을 수 있고 연간 한도는 2,000만원입니다. 12월 31일까지 기부와 결제를 마쳐야 2026년 귀속에 들어갑니다.'
    });
    if (donation.amount > 0) {
      tips.push({
        type: 'info',
        title: '기부금 세액공제 ' + won(donation.credit) + '원 적용',
        text: '기부금은 1,000만원까지 15%, 1,000만원을 넘는 금액은 30%를 세액공제합니다. 올해 기부금 ' + won(donation.amount) + '원 중 공제 대상은 ' + won(donation.applied) + '원' +
          (donation.carryover > 0 ? '이고, 한도를 넘은 ' + won(donation.carryover) + '원은 10년간 이월해 다음 연도에 공제할 수 있습니다.' : '입니다.') +
          ' 적격 기부금영수증을 챙겨 두세요.'
      });
    }

    /* 7) 자녀 관련 */
    if (i.childEligible < i.children) {
      tips.push({
        type: 'info',
        title: '자녀세액공제는 2026년 귀속 기준 9세 이상 자녀만',
        text: '자녀세액공제 대상은 2026년 12월 31일 기준 9세 이상(2016년생 이전 출생) 자녀로, 1명 25만원·2명 55만원·3명 이상은 55만원에 1명당 40만원을 더합니다. 기본공제(1인당 150만원)와 카드 한도 가산은 나이와 무관하게 기본공제 대상 자녀 수로 계산합니다.'
      });
    }
    tips.push({
      type: 'info',
      title: '2026년에 출산·입양한 자녀가 있다면 세액공제',
      text: '첫째 30만원, 둘째 50만원, 셋째 이상 70만원의 출산·입양 세액공제를 받을 수 있습니다(2026년 귀속까지 적용, 2027년 1월 1일 이후 출산·입양분부터 폐지 예정).'
    });

    /* 8) 2027년 변경 예고 */
    tips.push({
      type: 'info',
      title: '2027년 연말정산부터 달라지는 것 (이번 계산에는 미적용)',
      text: '2026년 12월 2일 국회를 통과한 개정안에 따라 2027년 1월 1일 이후 납부하는 월세부터 세액공제 한도가 연 1,400만원으로 늘고, 부양가족 기본공제 소득요건은 소득금액 300만원(근로소득만 있으면 총급여 750만원)으로 완화됩니다. 2026년 귀속에는 지금 기준(월세 1,000만원·소득금액 100만원)이 적용됩니다.'
    });

    /* 9) 마감 체크리스트 */
    tips.push({
      type: 'info',
      title: '12월 31일 전에 확인하세요',
      text: '① 연금저축·IRP 납입(2026년분) ② 고향사랑기부금·기부금 결제 ③ 병원비·교육비 결제 ④ 카드 사용(승인일 기준). 모두 12월 31일까지의 지출이 2026년 귀속 공제에 들어갑니다. 2027년 1월 15일 연말정산 간소화 서비스가 열리고, 회사 일괄제공 동의는 1월 19일까지입니다.'
    });

    return tips;
  }

  /* ------------------------------------------------------------
     8. 샘플 데이터
     ------------------------------------------------------------ */
  var SAMPLE_PRESET = {
    gross: 62000000,
    withheld: 1000000,
    dependents: 3,
    children: 2,
    childEligible: 1,
    creditCard: 18000000,
    debitCash: 6000000,
    marketTransit: 1800000,
    culture: 600000,
    rent: 8400000,
    pensionSavings: 3000000,
    irp: 1800000,
    medicalGeneral: 2500000,
    medicalSpecial: 0,
    k12Count: 1,
    k12Amount: 3600000,
    collegeCount: 0,
    collegeAmount: 0,
    eduSelf: 0,
    donation: 600000,
    hometown: 0,
    insurance: 0,
    otherDeduction: 0,
    autoInsurance: true,
    socialInsuranceManual: 0
  };

  /* ------------------------------------------------------------
     9. 화면 연결
     ------------------------------------------------------------ */
  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = String(text);
  }

  function toggle(id, show) {
    var el = $(id);
    if (el) el.hidden = !show;
  }

  function val(id) {
    var el = $(id);
    return el ? el.value : '';
  }

  function setVal(id, v) {
    var el = $(id);
    if (el) el.value = v === null || v === undefined ? '' : String(v);
  }

  function checked(id) {
    var el = $(id);
    return el ? !!el.checked : false;
  }

  function setChecked(id, v) {
    var el = $(id);
    if (el) el.checked = !!v;
  }

  function readInput() {
    return {
      gross: num(val('f-gross')),
      withheld: num(val('f-withheld')),
      dependents: num(val('f-dependents')),
      children: num(val('f-children')),
      childEligible: num(val('f-child-eligible')),
      creditCard: num(val('f-card')),
      debitCash: num(val('f-debit')),
      marketTransit: num(val('f-market')),
      culture: num(val('f-culture')),
      rent: num(val('f-rent')),
      pensionSavings: num(val('f-pension')),
      irp: num(val('f-irp')),
      medicalGeneral: num(val('f-medical')),
      medicalSpecial: num(val('f-medical-special')),
      k12Count: num(val('f-edu-k12-count')),
      k12Amount: num(val('f-edu-k12')),
      collegeCount: num(val('f-edu-college-count')),
      collegeAmount: num(val('f-edu-college')),
      eduSelf: num(val('f-edu-self')),
      donation: num(val('f-donation')),
      hometown: num(val('f-hometown')),
      insurance: num(val('f-insurance')),
      otherDeduction: num(val('f-other-deduction')),
      autoInsurance: checked('f-auto-insurance'),
      socialInsuranceManual: num(val('f-social-insurance'))
    };
  }

  function syncInsuranceField() {
    var auto = checked('f-auto-insurance');
    var el = $('f-social-insurance');
    if (el) {
      el.disabled = auto;
      el.placeholder = auto ? '자동 추정 중' : '연간 납입액 입력';
    }
  }

  function renderTips(tips) {
    var list = $('tip-list');
    if (!list) return;
    list.innerHTML = '';
    for (var i = 0; i < tips.length; i++) {
      var tip = tips[i];
      var li = document.createElement('li');
      if (tip.type === 'warn') li.className = 'tip--warn';
      var strong = document.createElement('strong');
      strong.textContent = tip.title;
      var span = document.createElement('span');
      span.textContent = tip.text;
      li.appendChild(strong);
      li.appendChild(span);
      list.appendChild(li);
    }
    setText('tip-count', tips.length + '가지');
  }

  function render(res) {
    var c = res.credits;
    var settle = res.totalSettlement;
    var pay = settle < 0;

    setText('r-total-label', pay ? '예상 추가 납부액' : '예상 환급액');
    setText('r-total', won(Math.abs(settle)));
    if (res.input.gross <= 0) {
      setText('r-summary', '총급여를 입력하면 바로 계산됩니다. 처음이면 위의 "직장인 샘플 불러오기"를 눌러 보세요.');
    } else {
      setText('r-summary',
        '결정세액 ' + won(res.determinedTax) + '원 − 기납부세액 ' + won(res.withheld) + '원 · ' +
        (res.diffIncomeTax >= 0 ? '소득세 환급 ' : '소득세 추가 납부 ') + won(Math.abs(res.diffIncomeTax)) +
        '원 + 지방소득세 ' + (res.localTax >= 0 ? '' : '-') + won(Math.abs(res.localTax)) + '원');
    }

    setText('r-determined', won(res.determinedTax) + '원');
    setText('r-withheld', won(res.withheld) + '원');
    setText('r-taxbase', won(res.taxableBase) + '원');
    setText('r-calctax', won(res.calculatedTax) + '원');

    /* 소득공제 표 */
    setText('r-gross', won(res.input.gross));
    setText('r-earned', won(res.earnedDeduction));
    setText('r-labor-income', won(res.laborIncome));
    setText('r-basic-note', '본인 + 부양가족 ' + res.input.dependents + '명 × 150만원');
    setText('r-basic', won(res.basicDeduction));
    if (res.input.autoInsurance) {
      setText('r-si-note', '국민연금·건강보험·장기요양·고용보험 근로자 부담 추정');
    } else {
      setText('r-si-note', '직접 입력한 금액');
    }
    setText('r-si', won(res.socialInsuranceTotal));
    setText('r-card-note',
      '총급여 25% 문턱 ' + won(res.cardDeduction.threshold) + '원 · 기본한도 ' + won(res.cardDeduction.limit) + '원' +
      (res.input.children > 0 ? ' (자녀 ' + res.input.children + '명 가산 ' + won(res.cardDeduction.childBonus) + '원)' : '') +
      (res.cardDeduction.extra > 0 ? ' · 추가한도 ' + won(res.cardDeduction.extra) + '원' : ''));
    setText('r-card', won(res.cardDeduction.total));
    setText('r-other', won(res.otherDeduction));
    setText('r-ded-total', won(res.incomeDeductions));
    setText('r-taxbase-row', won(res.taxableBase));
    setText('r-rate', res.taxableBase > 0 ? res.bracket.label : '0%');
    setText('r-rate-note', res.taxableBase > 0
      ? '누진공제 ' + won(res.bracket.progressive) + '원'
      : '과세표준 없음');
    setText('r-calctax-row', won(res.calculatedTax));

    /* 세액공제 표 */
    setText('r-labor-cr-note', '산출세액 130만원 초과분 30% · 한도 ' + won(c.labor.cap) + '원');
    setText('r-labor-cr', won(c.labor.credit));
    setText('r-child-cr-note', '2026년 귀속 9세 이상 자녀 ' + res.input.childEligible + '명');
    setText('r-child-cr', won(c.child));
    setText('r-pension-cr-note', res.input.pensionSavings + res.input.irp > 0
      ? '공제대상 ' + won(c.pension.totalEligible) + '원 × ' + Math.round(c.pension.rate * 100) + '%'
      : '연금저축·IRP 납입액 없음');
    setText('r-pension-cr', won(c.pension.credit));
    if (c.useStandard) {
      setText('r-medical-note', '표준세액공제 적용으로 미반영');
      setText('r-edu-note', '표준세액공제 적용으로 미반영');
      setText('r-donation-note', '표준세액공제 적용으로 미반영');
      setText('r-insurance-note', '표준세액공제 적용으로 미반영');
      setText('r-rent-note', '표준세액공제 적용으로 미반영');
    } else {
      setText('r-medical-note', '총급여 3% 문턱 ' + won(c.medical.threshold) + '원 · 공제대상 ' + won(c.medical.base) + '원');
      setText('r-edu-note', '공제대상 ' + won(c.education.base) + '원');
      setText('r-donation-note', '공제대상 ' + won(c.donation.applied) + '원');
      setText('r-insurance-note', '공제대상 ' + won(c.insurance.base) + '원');
      setText('r-rent-note', c.rent.eligible
        ? '공제대상 월세 ' + won(c.rent.base) + '원 × ' + Math.round(c.rent.rate * 100) + '%'
        : '총급여 8,000만원 초과로 대상 아님');
    }
    setText('r-medical-cr', won(c.useStandard ? 0 : c.medical.credit));
    setText('r-edu-cr', won(c.useStandard ? 0 : c.education.credit));
    setText('r-donation-cr', won(c.useStandard ? 0 : c.donation.credit));
    setText('r-insurance-cr', won(c.useStandard ? 0 : c.insurance.credit));
    setText('r-hometown-cr', won(c.hometown));
    setText('r-rent-cr', won(c.appliedRent));
    setText('r-standard-note', c.useStandard
      ? '특별세액공제·월세 합계가 13만원 미만이라 13만원 적용'
      : '특별세액공제·월세를 신청해 미적용');
    setText('r-standard-cr', won(c.standard));
    setText('r-credit-total', won(c.applied));
    setText('r-determined-row', won(res.determinedTax));
    setText('r-withheld-row', won(res.withheld));
    setText('r-diff-row', signedWon(res.diffIncomeTax) + (res.diffIncomeTax >= 0 ? ' (환급)' : ' (추납)'));
    setText('r-local-row', signedWon(res.localTax));
    setText('r-settle-row', signedWon(res.totalSettlement) + (settle >= 0 ? ' (환급)' : ' (추납)'));

    toggle('credit-cap-note', !!c.capped);
    toggle('no-tax-note', res.input.gross > 0 && res.calculatedTax === 0);

    renderTips(buildTips(res));
  }

  function run() {
    var input = readInput();
    var res = calcYearEndTax(input);
    render(res);
    return res;
  }

  function applySample() {
    var s = SAMPLE_PRESET;
    setVal('f-gross', s.gross);
    setVal('f-withheld', s.withheld);
    setVal('f-dependents', s.dependents);
    setVal('f-children', s.children);
    setVal('f-child-eligible', s.childEligible);
    setVal('f-card', s.creditCard);
    setVal('f-debit', s.debitCash);
    setVal('f-market', s.marketTransit);
    setVal('f-culture', s.culture);
    setVal('f-rent', s.rent);
    setVal('f-pension', s.pensionSavings);
    setVal('f-irp', s.irp);
    setVal('f-medical', s.medicalGeneral);
    setVal('f-medical-special', s.medicalSpecial);
    setVal('f-edu-k12-count', s.k12Count);
    setVal('f-edu-k12', s.k12Amount);
    setVal('f-edu-college-count', s.collegeCount);
    setVal('f-edu-college', s.collegeAmount);
    setVal('f-edu-self', s.eduSelf);
    setVal('f-donation', s.donation);
    setVal('f-hometown', s.hometown);
    setVal('f-insurance', s.insurance);
    setVal('f-other-deduction', s.otherDeduction);
    setChecked('f-auto-insurance', s.autoInsurance);
    setVal('f-social-insurance', '');
    syncInsuranceField();
    toggle('f-sample-status', true);
    var status = $('f-sample-status-text');
    if (status) {
      status.textContent = '예시 직장인 값이 입력되었습니다. 총급여 6,200만원 · 부양가족 3명(배우자+자녀 2명) · 월세·연금저축·IRP 납입 예시 (가상의 금액)';
    }
    return run();
  }

  function resetForm() {
    var zeroIds = [
      'f-gross', 'f-withheld', 'f-card', 'f-debit', 'f-market', 'f-culture', 'f-rent',
      'f-pension', 'f-irp', 'f-medical', 'f-medical-special', 'f-edu-k12', 'f-edu-college',
      'f-edu-self', 'f-donation', 'f-hometown', 'f-insurance', 'f-other-deduction', 'f-social-insurance'
    ];
    for (var k = 0; k < zeroIds.length; k++) setVal(zeroIds[k], '');
    var countIds = ['f-dependents', 'f-children', 'f-child-eligible', 'f-edu-k12-count', 'f-edu-college-count'];
    for (var j = 0; j < countIds.length; j++) setVal(countIds[j], '0');
    setChecked('f-auto-insurance', true);
    syncInsuranceField();
    toggle('f-sample-status', false);
    return run();
  }

  function boot() {
    if (typeof document === 'undefined') return;
    var fieldIds = [
      'f-gross', 'f-withheld', 'f-dependents', 'f-children', 'f-child-eligible',
      'f-card', 'f-debit', 'f-market', 'f-culture', 'f-rent',
      'f-pension', 'f-irp', 'f-medical', 'f-medical-special',
      'f-edu-k12-count', 'f-edu-k12', 'f-edu-college-count', 'f-edu-college', 'f-edu-self',
      'f-donation', 'f-hometown', 'f-insurance', 'f-other-deduction',
      'f-auto-insurance', 'f-social-insurance'
    ];
    for (var a = 0; a < fieldIds.length; a++) {
      var el = $(fieldIds[a]);
      if (!el) continue;
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    }
    var auto = $('f-auto-insurance');
    if (auto) {
      auto.addEventListener('change', syncInsuranceField);
      auto.addEventListener('change', run);
    }
    var btnSample = $('f-sample');
    if (btnSample) btnSample.addEventListener('click', applySample);
    var btnReset = $('f-reset');
    if (btnReset) btnReset.addEventListener('click', resetForm);
    syncInsuranceField();
    run();
  }

  /* ------------------------------------------------------------
     10. 내보내기
     ------------------------------------------------------------ */
  return {
    LIMITS: LIMITS,
    TAX_BRACKETS: TAX_BRACKETS,
    SOCIAL_INSURANCE: SOCIAL_INSURANCE,
    SAMPLE_PRESET: SAMPLE_PRESET,
    won: won,
    signedWon: signedWon,
    earnedIncomeDeduction: earnedIncomeDeduction,
    taxBracket: taxBracket,
    taxFromBase: taxFromBase,
    laborTaxCredit: laborTaxCredit,
    estimateSocialInsurance: estimateSocialInsurance,
    creditCardDeduction: creditCardDeduction,
    childTaxCredit: childTaxCredit,
    pensionCredit: pensionCredit,
    medicalCredit: medicalCredit,
    educationCredit: educationCredit,
    donationCredit: donationCredit,
    hometownCredit: hometownCredit,
    insuranceCredit: insuranceCredit,
    rentCredit: rentCredit,
    calcYearEndTax: calcYearEndTax,
    buildTips: buildTips,
    applySample: applySample,
    resetForm: resetForm,
    run: run,
    _boot: boot
  };
});
