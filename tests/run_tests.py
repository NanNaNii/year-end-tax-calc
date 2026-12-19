#!/usr/bin/env python3
"""
2026 연말정산 계산기 — 검증 실행기 (Node가 없는 환경용)

assets/app.js 를 실제 자바스크립트 엔진(QuickJS)에서 실행해
문법 오류와 계산 결과를 함께 검증합니다.

준비:  python3 -m pip install quickjs
실행:  python3 tests/run_tests.py
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

try:
    import quickjs
except ImportError:
    sys.stderr.write(
        "quickjs 모듈이 필요합니다.\n"
        "  python3 -m pip install quickjs\n"
        "또는 Node가 있다면: node tests/calc.test.js\n"
    )
    raise SystemExit(2)


def main() -> int:
    app_js = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")
    test_js = (ROOT / "tests" / "calc.test.js").read_text(encoding="utf-8")

    ctx = quickjs.Context()

    print("=" * 66)
    print(" assets/app.js 문법 검사 및 계산 검증")
    print("=" * 66)

    try:
        ctx.eval(app_js)
    except quickjs.JSException as exc:  # 문법 오류 또는 실행 오류
        print("\n❌ assets/app.js 실행 실패:")
        print(exc)
        return 1
    print("\n[0] assets/app.js 문법·실행 오류 없음")

    try:
        ctx.eval(test_js)
    except quickjs.JSException as exc:
        print("\n❌ 검증 실패:")
        print(exc)
        return 1

    report = ctx.get("__YT_TEST")
    output = ctx.eval("String(__YT_TEST.output)") if report is not None else ""
    print(output)

    passed = int(ctx.eval("__YT_TEST.passed")) if report is not None else 0
    print(f"(검증 항목 {passed}개 통과)")
    return 0 if passed >= 100 else 1


if __name__ == "__main__":
    raise SystemExit(main())
