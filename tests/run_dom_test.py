#!/usr/bin/env python3
"""
2026 연말정산 계산기 — 화면 연결 스모크 테스트 실행기

index.html 을 파싱해 가짜 DOM(tests/dom_shim.js)을 만들고,
assets/app.js 를 실제 자바스크립트 엔진(QuickJS)에서 실행해
화면 값이 제대로 채워지는지 검증합니다.

준비:  python3 -m pip install quickjs
실행:  python3 tests/run_dom_test.py
"""
import html.parser
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

VOID = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}


class Fixture(html.parser.HTMLParser):
    """index.html 을 (tag, attrs, parent index) 평면 목록으로 바꿉니다."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []
        self.stack = []
        self.skip_depth = 0

    def _parent(self):
        return self.stack[-1] if self.stack else None

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "svg"):
            # 스크립트/스타일 내용은 DOM 흉내에서 필요 없음
            if tag != "svg":
                self.skip_depth += 1
        rec = {"tag": tag, "attrs": {k: (v if v is not None else "") for k, v in attrs},
               "parent": self._parent()}
        idx = len(self.items)
        self.items.append(rec)
        if tag not in VOID:
            self.stack.append(idx)

    def handle_startendtag(self, tag, attrs):
        rec = {"tag": tag, "attrs": {k: (v if v is not None else "") for k, v in attrs},
               "parent": self._parent()}
        self.items.append(rec)

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.items[self.stack[i]]["tag"] == tag:
                del self.stack[i:]
                return


def main() -> int:
    try:
        import quickjs
    except ImportError:
        sys.stderr.write("quickjs 모듈이 필요합니다.\n  python3 -m pip install quickjs\n")
        return 2

    index = (ROOT / "index.html").read_text(encoding="utf-8")
    fixture = Fixture()
    fixture.feed(index)
    # script/style 내부는 이미 태그로만 남으므로 그대로 사용
    payload = json.dumps(fixture.items, ensure_ascii=False)

    ctx = quickjs.Context()

    print("=" * 66)
    print(" 화면 연결 스모크 테스트 (가짜 DOM + 실제 app.js)")
    print("=" * 66)

    try:
        ctx.eval("var __FIXTURE = " + payload + ";")
        ctx.eval((ROOT / "tests" / "dom_shim.js").read_text(encoding="utf-8"))
    except quickjs.JSException as exc:
        print("\n❌ DOM 흉내 준비 실패:")
        print(exc)
        return 1
    print("\n[0] 가짜 DOM 준비 완료 (요소 %d개)" % len(fixture.items))

    try:
        ctx.eval((ROOT / "assets" / "app.js").read_text(encoding="utf-8"))
    except quickjs.JSException as exc:
        print("\n❌ assets/app.js 실행 실패 (부팅 단계):")
        print(exc)
        return 1
    print("[0] assets/app.js 부팅 성공")

    try:
        ctx.eval((ROOT / "tests" / "dom_smoke.js").read_text(encoding="utf-8"))
    except quickjs.JSException as exc:
        print("\n❌ 스모크 테스트 중 오류:")
        print(exc)
        return 1

    ctx.eval("var __r = __DOM_TEST;")
    output = ctx.eval("String(__DOM_TEST.output)")
    passed = int(ctx.eval("__DOM_TEST.passed"))
    failed = int(ctx.eval("__DOM_TEST.failed"))
    print(output)
    print("(통과 %d개 / 실패 %d개)" % (passed, failed))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
