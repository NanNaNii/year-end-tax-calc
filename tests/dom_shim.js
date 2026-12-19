/* ============================================================
   최소 DOM 흉내 (검증 전용)
   index.html 을 파싱해 만든 __FIXTURE 로 가짜 document 를 구성합니다.
   실제 브라우저가 아니며, assets/app.js 의 화면 연결 로직을
   실행해 보기 위한 목적만 갖습니다.
   ============================================================ */
(function () {
  'use strict';

  var F = globalThis.__FIXTURE || [];

  function El(data, parent) {
    var attrs = data.attrs || {};
    this.tagName = String(data.tag || 'div').toUpperCase();
    this.attrs = attrs;
    this.children = [];
    this.parentNode = parent || null;
    this.textContent = '';
    this.value = Object.prototype.hasOwnProperty.call(attrs, 'value') ? attrs.value : '';
    this.checked = Object.prototype.hasOwnProperty.call(attrs, 'checked');
    this.disabled = Object.prototype.hasOwnProperty.call(attrs, 'disabled');
    this.hidden = Object.prototype.hasOwnProperty.call(attrs, 'hidden');
    this.className = attrs['class'] || '';
    this.id = attrs.id || '';
    this.listeners = {};
  }

  El.prototype.addEventListener = function (type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  };
  El.prototype.setAttribute = function (k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  };
  El.prototype.getAttribute = function (k) {
    return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
  };
  El.prototype.appendChild = function (child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  };
  El.prototype.focus = function () { document.activeElement = this; };
  El.prototype.getBoundingClientRect = function () {
    return { top: 0, left: 0, right: 300, bottom: 100, width: 300, height: 100 };
  };
  El.prototype.querySelectorAll = function (sel) {
    return queryAll(descendants(this), sel);
  };
  El.prototype.querySelector = function (sel) {
    var r = queryAll(descendants(this), sel);
    return r.length ? r[0] : null;
  };
  Object.defineProperty(El.prototype, 'innerHTML', {
    get: function () { return ''; },
    set: function () { this.children = []; this.textContent = ''; }
  });

  var nodes = F.map(function (d) { return new El(d, null); });
  F.forEach(function (d, i) {
    if (d.parent !== null && d.parent !== undefined) {
      nodes[d.parent].appendChild(nodes[i]);
    }
  });

  /* select 는 selected 옵션 값으로 초기화 (실제 브라우저 동작 모사) */
  nodes.forEach(function (n) {
    if (n.tagName !== 'SELECT') return;
    var opts = descendants(n).filter(function (c) { return c.tagName === 'OPTION'; });
    var picked = null;
    for (var i = 0; i < opts.length; i++) {
      if (Object.prototype.hasOwnProperty.call(opts[i].attrs, 'selected')) { picked = opts[i]; break; }
    }
    if (!picked && opts.length) picked = opts[0];
    n.value = picked && picked.attrs.value !== undefined ? picked.attrs.value : '';
  });

  function descendants(el) {
    var acc = [];
    (function walk(node) {
      node.children.forEach(function (c) {
        acc.push(c);
        walk(c);
      });
    })(el);
    return acc;
  }

  function matchOne(el, part) {
    part = String(part).trim();
    var wantChecked = false;
    if (part.slice(-8) === ':checked') {
      wantChecked = true;
      part = part.slice(0, -8);
    }
    var m = part.match(/^([a-zA-Z]*)?(?:\[([A-Za-z0-9_-]+)(?:="([^"]*)")?\])?$/);
    if (!m) return false;
    var tag = m[1] ? m[1].toUpperCase() : null;
    var attrName = m[2] || null;
    var attrVal = m[3];
    if (tag && el.tagName !== tag) return false;
    if (attrName) {
      if (!Object.prototype.hasOwnProperty.call(el.attrs, attrName)) return false;
      if (attrVal !== undefined && String(el.attrs[attrName]) !== attrVal) return false;
    }
    if (wantChecked && !el.checked) return false;
    return true;
  }

  function queryAll(scope, sel) {
    var parts = String(sel).split(',');
    var out = [];
    scope.forEach(function (el) {
      for (var i = 0; i < parts.length; i++) {
        if (matchOne(el, parts[i])) { out.push(el); return; }
      }
    });
    return out;
  }

  var byId = {};
  nodes.forEach(function (n) { if (n.id) byId[n.id] = n; });

  var document = {
    readyState: 'complete',
    activeElement: null,
    getElementById: function (id) { return byId[id] || null; },
    createElement: function (tag) { return new El({ tag: tag, attrs: {} }, null); },
    querySelectorAll: function (sel) { return queryAll(nodes, sel); },
    querySelector: function (sel) {
      var r = queryAll(nodes, sel);
      return r.length ? r[0] : null;
    },
    addEventListener: function () {}
  };

  globalThis.document = document;
  globalThis.window = {
    addEventListener: function () {},
    pageYOffset: 0,
    scrollTo: function () {}
  };
  /* Chrome 은 file:// 문서에서 replaceState 를 SecurityError 로 막는다.
     실제로 그 상황을 흔상해 부팅이 깨지지 않는지 검증한다. */
  globalThis.history = {
    replaceState: function () {
      throw new Error('SecurityError: file:// 에서는 주소를 바꿀 수 없음(시뮬레이션)');
    }
  };
  globalThis.location = { hash: '' };
  globalThis.console = globalThis.console || { log: function () {} };

  globalThis.__nodes = nodes;
  globalThis.__fire = function (el, type) {
    if (!el) return;
    var list = el.listeners[type] || [];
    for (var i = 0; i < list.length; i++) {
      list[i].call(el, { target: el, key: '', preventDefault: function () {} });
    }
  };
  globalThis.__setRadio = function (name, value) {
    var radios = queryAll(nodes, 'input[name="' + name + '"]');
    var target = null;
    radios.forEach(function (r) {
      if (r.value === value) { r.checked = true; target = r; }
      else r.checked = false;
    });
    if (target) globalThis.__fire(target, 'change');
    return target;
  };
})();
