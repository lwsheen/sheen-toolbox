/* SHEEN Toolbox 通用深链（P1-2）
 * 只处理 f_ 前缀参数，避免与页面自有 URL 参数/hash 深链冲突。
 *  - 载入时：?f_控件id=值 自动填入并触发 input/change，让页面计算结果刷新
 *  - 交互时：控件变化写回 URL（replaceState，不污染历史），超过 1800 字符停止写入
 *  - 提供 window.sheenResultLink() 生成当前状态的完整链接
 * 目标：微信里把「填好参数的页面」发给同事，对方打开即复现同样结果。
 */
(function () {
    'use strict';
    var PREFIX = 'f_';
    var MAX_LEN = 1800;

    function controls() {
        return Array.prototype.slice.call(document.querySelectorAll('input[id], select[id], textarea[id]'))
            .filter(function (el) {
                if (el.type === 'button' || el.type === 'submit' || el.type === 'hidden') return false;
                if (el.id.indexOf(PREFIX) === 0) return false;
                return true;
            });
    }

    function setEl(el, v) {
        if (!v) return;
        if (el.type === 'checkbox' || el.type === 'radio') {
            if (v === '1' || v === 'true' || v === el.value) el.checked = true;
        } else if (el.tagName === 'SELECT') {
            for (var i = 0; i < el.options.length; i++) {
                if (el.options[i].value === v || el.options[i].text === v) { el.selectedIndex = i; break; }
            }
        } else {
            el.value = v;
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function restore() {
        var sp = new URLSearchParams(location.search);
        var any = false;
        controls().forEach(function (el) {
            var v = sp.get(PREFIX + el.id);
            if (v !== null) { setEl(el, v); any = true; }
        });
        return any;
    }

    function buildUrl() {
        var base = location.pathname;
        var parts = [];
        controls().forEach(function (el) {
            var v;
            if (el.type === 'checkbox' || el.type === 'radio') v = el.checked ? '1' : '';
            else v = el.value;
            if (v && v.length < 300) parts.push(PREFIX + encodeURIComponent(el.id) + '=' + encodeURIComponent(v));
        });
        var q = parts.join('&');
        var url = base + (q ? '?' + q : '');
        return url.length <= MAX_LEN ? url : base;
    }

    window.sheenResultLink = function () {
        return location.origin + buildUrl();
    };

    function sync() {
        try {
            var url = buildUrl();
            if (url.length <= MAX_LEN && url !== location.pathname + location.search) {
                history.replaceState(null, '', url);
            }
        } catch (e) { /* 静默 */ }
    }

    function init() {
        var restored = restore();
        var timer = null;
        document.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(sync, 450); }, true);
        document.addEventListener('change', function () { clearTimeout(timer); timer = setTimeout(sync, 450); }, true);
        if (restored) setTimeout(sync, 300);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
