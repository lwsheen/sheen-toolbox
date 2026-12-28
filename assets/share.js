// SHEEN Toolbox 全站分享脚本（assets/share.js）
// 供各工具页「分享」按钮调用（shareTool 全局函数）。
// 移动端优先原生分享，桌面端复制链接；toast 提示由本脚本自建，无需页面注入元素。
(function () {
    'use strict';

    var toastEl = null;

    function showToast(msg) {
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.style.cssText = 'position:fixed;bottom:148px;right:24px;z-index:99;' +
                'background:rgba(30,33,38,0.92);color:#fff;font-size:13px;padding:10px 16px;' +
                'border-radius:10px;opacity:0;pointer-events:none;transform:translateY(8px);' +
                'transition:all .25s ease;max-width:260px;font-family:var(--font,sans-serif);';
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = msg;
        toastEl.style.opacity = '1';
        toastEl.style.transform = 'translateY(0)';
        clearTimeout(toastEl._t);
        toastEl._t = setTimeout(function () {
            toastEl.style.opacity = '0';
            toastEl.style.transform = 'translateY(8px)';
        }, 2200);
    }

    window.shareTool = function () {
        var url = location.href;
        var title = document.title || 'SHEEN Toolbox';

        // 移动端：原生分享（微信内置浏览器无原生分享时走复制分支）
        if (navigator.share) {
            navigator.share({ title: title, url: url }).catch(function () {});
            return;
        }

        var ok = function (success) {
            showToast(success ? '链接已复制，粘贴到微信即可分享' : '请手动复制地址栏链接分享');
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(
                function () { ok(true); },
                function () { ok(false); }
            );
            return;
        }
        // 降级：隐藏 textarea + execCommand
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { ok(document.execCommand('copy')); } catch (e) { ok(false); }
        document.body.removeChild(ta);
    };

    // —— 全局默认免责声明注入 ——
    // 仅当页面正文未自带免责内容时注入，避免与已有免责声明重复。
    // 判据：正文文本含「免责 / Disclaimer / 仅供参考 / 不构成」即视为已有，跳过。
    function ensureDisclaimer() {
        try {
            if (document.querySelector('[data-sheen-disc]')) return;            // 已注入，跳过
            var bodyText = (document.body && document.body.innerText) || '';
            if (/免责声明|免责|Disclaimer|仅供参考|不构成/.test(bodyText)) return; // 已有免责，跳过

            var disc = document.createElement('section');
            disc.className = 'sheen-disc';
            disc.setAttribute('data-sheen-disc', '1');
            disc.innerHTML = '<i class="fa-solid fa-circle-info"></i> <strong>免责声明：</strong>' +
                '本工具依据公开国家标准、行业规范及官方文件整理，仅供参考与内部初步筛查之用，' +
                '不构成任何专业法律、安全或工程意见。实际合规判定请以最新官方发布文本及具备资质的专业机构评估为准。' +
                '使用者应自行核实相关标准的现行有效性。';

            // 挂载点优先级：静态 footer 之前（footer 不会被页面 JS 重建，最稳）>
            // main 末尾 > body 末尾。
            var footer = document.querySelector('.sheen-footer');
            if (footer && footer.parentNode) {
                footer.parentNode.insertBefore(disc, footer);
            } else {
                var mount = document.querySelector('main') || document.querySelector('.content-area');
                if (mount) {
                    mount.appendChild(disc);
                } else {
                    document.body.appendChild(disc);
                }
            }
        } catch (e) { /* 静默失败，不阻塞页面 */ }
    }

    // —— 全局静态分享按钮（非悬浮，置于「标准块 .tool-meta」上方、页面居中）——
    // 仅当页面未自带分享按钮时注入，避免与页内已有「分享」按钮重复。
    function ensureShareBtn() {
        try {
            if (document.querySelector('.share-action')) return;                                 // 已注入，跳过
            if (document.querySelector('.fa-share, .fa-share-nodes, [onclick*="shareTool"]')) return; // 页内已有分享按钮，跳过

            var wrap = document.createElement('div');
            wrap.className = 'share-action';
            var btn = document.createElement('button');
            btn.className = 'btn btn-outline';
            btn.innerHTML = '<i class="fa-solid fa-share-nodes"></i> 分享';
            btn.addEventListener('click', function () {
                if (typeof window.shareTool === 'function') window.shareTool();
            });
            wrap.appendChild(btn);

            // 结果链接按钮（P1-2）由 ensureResultLink() 在深链脚本就绪后补挂，
            // 因为 deeplink.js 带 defer，DOMContentLoaded 时可能还没执行完。

            // 挂载点优先级：页面声明的外壳挂载点 [data-sheen-append]（多 Tab 合并页用，
            // 保证切换 Tab 后分享按钮仍可见）> 标准块 .tool-meta 之前（置于标准号信息上方）>
            // 静态 footer 之前 > main 末尾 > body 末尾（兜底无 .tool-meta 的页）。
            var appendMount = document.querySelector('[data-sheen-append]');
            var tm = document.querySelector('.tool-meta');
            if (appendMount && appendMount.parentNode) {
                appendMount.parentNode.insertBefore(wrap, appendMount);
            } else if (tm && tm.parentNode) {
                tm.parentNode.insertBefore(wrap, tm);
            } else {
                var footer = document.querySelector('.sheen-footer');
                if (footer && footer.parentNode) {
                    footer.parentNode.insertBefore(wrap, footer);
                } else {
                    var mount = document.querySelector('main') || document.querySelector('.content-area');
                    if (mount) mount.appendChild(wrap);
                    else document.body.appendChild(wrap);
                }
            }
        } catch (e) { /* 静默失败，不阻塞页面 */ }
    }

    // —— 基础事件埋点（P1-3）——
    // 只 push 到百度统计队列 _hmt（脚本未加载时数组也在，安全）；每类每页最多 5 次，避免刷屏。
    // 检索词做 800ms 防抖并截断到 20 字符，不记录完整输入。
    function initAnalytics() {
        var MAX = 5, counts = {};
        function track(cat, action, label) {
            if (!window._hmt) return;
            counts[cat] = (counts[cat] || 0) + 1;
            if (counts[cat] > MAX) return;
            try { window._hmt.push(['_trackEvent', cat, action, String(label || '').slice(0, 40)]); } catch (e) { }
        }
        var slug = (location.pathname.split('/').filter(Boolean).pop() || 'home');
        document.addEventListener('click', function (e) {
            var t = e.target;
            if (!t || !t.closest) return;
            var card = t.closest('.tool-card[data-slug]');
            if (card) { track('Tool', 'click', card.getAttribute('data-slug')); return; }
            var el = t.closest('button, a.btn, [role="button"]');
            if (!el) return;
            var text = (el.textContent || '').trim().replace(/\s+/g, ' ');
            var cls = el.className || '';
            if (/导出|下载|打印|复制结果|excel|copy/i.test(text + ' ' + cls)) {
                track('Export', 'click', slug + '|' + text);
            } else if (/计算|生成|分析|评估|查询|诊断|判定|开始|检测/i.test(text)) {
                track('Calc', 'click', slug + '|' + text);
            }
        }, true);

        var timer = null, last = '';
        document.addEventListener('input', function (e) {
            var el = e.target;
            if (!el || el.tagName !== 'INPUT') return;
            var key = (el.id || '') + ' ' + (el.className || '') + ' ' + (el.getAttribute('placeholder') || '');
            if (!/search|keyword|query|搜索|检索|关键字|关键词|查/i.test(key)) return;
            var v = (el.value || '').trim();
            if (v.length < 2) return;
            clearTimeout(timer);
            timer = setTimeout(function () {
                if (v === last) return;
                last = v;
                track('Search', 'term', slug + '|' + v.slice(0, 20));
            }, 800);
        }, true);
    }

    // —— 结果链接按钮（P1-2）——
    // 只在通用深链脚本就绪后补挂；点击复制带 f_ 参数的 URL，对方打开即复现填写状态。
    function ensureResultLink() {
        try {
            if (typeof window.sheenResultLink !== 'function') return;
            var wrap = document.querySelector('.share-action');
            if (!wrap || wrap.querySelector('.js-result-link')) return;
            var btn = document.createElement('button');
            btn.className = 'btn btn-outline js-result-link';
            btn.innerHTML = '<i class="fa-solid fa-link"></i> 复制结果链接';
            btn.addEventListener('click', function () {
                var url = window.sheenResultLink();
                var done = function () { showToast('结果链接已复制'); };
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).then(done, function () { prompt('复制此链接：', url); });
                } else {
                    prompt('复制此链接：', url);
                }
            });
            wrap.appendChild(btn);
        } catch (e) { /* 静默 */ }
    }

    // —— 相关工具（P1-1）——
    // 数据来自 assets/related-tools.js（window.SHEEN_RELATED），按当前页面 slug 取 top3。
    // 插在 .tool-meta 之前，紧邻分享按钮下方；纯静态链接，无脚本依赖。
    function ensureRelatedTools() {
        try {
            if (document.querySelector('.related-tools')) return;
            var data = window.SHEEN_RELATED;
            if (!data) return;
            var seg = location.pathname.split('/').filter(Boolean);
            var slug = seg[seg.length - 1] || '';
            var items = data[slug];
            if (!items || !items.length) return;

            var box = document.createElement('div');
            box.className = 'related-tools';
            var h = document.createElement('div');
            h.className = 'rt-title';
            h.innerHTML = '<i class="fa-solid fa-link"></i> 相关工具';
            box.appendChild(h);

            var list = document.createElement('div');
            list.className = 'rt-list';
            items.forEach(function (it) {
                var a = document.createElement('a');
                a.href = '/sheen-toolbox/' + it.slug + '/';
                a.className = 'rt-item';
                var nm = document.createElement('b');
                nm.textContent = it.name;
                var cat = document.createElement('span');
                cat.textContent = it.cat;
                a.appendChild(nm);
                a.appendChild(cat);
                list.appendChild(a);
            });
            box.appendChild(list);

            var appendMount = document.querySelector('[data-sheen-append]');
            if (appendMount && appendMount.parentNode) {
                appendMount.parentNode.insertBefore(box, appendMount);
            } else {
              var tm = document.querySelector('.tool-meta');
              if (tm && tm.parentNode) {
                tm.parentNode.insertBefore(box, tm);
              } else {
                var footer = document.querySelector('.sheen-footer');
                if (footer && footer.parentNode) footer.parentNode.insertBefore(box, footer);
                else {
                    var mount = document.querySelector('main') || document.querySelector('.content-area');
                    if (mount) mount.appendChild(box);
                    else document.body.appendChild(box);
                }
              }
            }
            // 相关工具已注入，移除首屏占位，避免多出空白
            var ph = document.querySelector('.related-tools-placeholder');
            if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
        } catch (e) { /* 静默失败，不阻塞页面 */ }
    }

    function initEnhancements() {
        function run() {
            ensureDisclaimer();
            ensureShareBtn();
            initAnalytics();
            // related-tools.js 加了 defer，DOMContentLoaded 时不一定已执行；
            // 用短暂延迟轮询等待数据就绪，最多 2 秒。
            var tries = 0;
            (function waitDeps() {
                ensureResultLink();
                // 相关工具与结果链接各自独立等待：有的页面已有自有深链、不加载 deeplink.js，
                // 若把两者绑在同一个条件上，相关工具会被白等 2 秒（巡检 1.5s 内看不到）。
                if (window.SHEEN_RELATED) ensureRelatedTools();
                if ((window.SHEEN_RELATED && window.sheenResultLink) || tries++ > 20) {
                    ensureRelatedTools();
                    ensureResultLink();
                } else setTimeout(waitDeps, 100);
            })();
        }
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', run);
        } else {
            run();
        }
    }
    initEnhancements();
})();

/* 回到顶部：长页面滚动超过一屏后出现 */
(function () {
    'use strict';
    function initBackTop() {
        if (document.getElementById('sheenBackTop')) return;
        var btn = document.createElement('button');
        btn.id = 'sheenBackTop';
        btn.type = 'button';
        btn.className = 'sheen-backtop';
        btn.setAttribute('aria-label', '回到顶部');
        btn.title = '回到顶部';
        btn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
        btn.addEventListener('click', function () {
            var reduce = false;
            try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
            window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        });
        document.body.appendChild(btn);
        function onScroll() {
            btn.classList.toggle('show', window.scrollY > 600);
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBackTop);
    else initBackTop();
})();

/* 副标题层级：把「用途」和「依据」拆成主/次两行，降低法规堆叠感 */
(function () {
    'use strict';
    function splitSubtitles() {
        document.querySelectorAll('.page-subtitle').forEach(function (el) {
            if (el.querySelector('.sub-basis')) return;
            var raw = (el.textContent || '').trim();
            var m = raw.match(/^(.{6,}?)[，。；]\s*(依据[^。]+。?)$/);
            if (!m) return;
            var main = document.createElement('span');
            main.className = 'sub-main';
            main.textContent = m[1];
            var basis = document.createElement('span');
            basis.className = 'sub-basis';
            basis.textContent = m[2];
            el.textContent = '';
            el.appendChild(main);
            el.appendChild(basis);
        });
    }
    function run() { splitSubtitles(); setTimeout(splitSubtitles, 300); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
    window.addEventListener('sheen:langchange', function () { setTimeout(splitSubtitles, 40); });
})();

/* 工具栏「更多」菜单：点击菜单项或外部自动收起 */
(function () {
    document.addEventListener('click', function (e) {
        var item = e.target.closest ? e.target.closest('.more-menu-panel .btn') : null;
        if (item) {
            var opened = item.closest('details.more-menu');
            if (opened) opened.removeAttribute('open');
        }
        document.querySelectorAll('details.more-menu[open]').forEach(function (d) {
            if (!d.contains(e.target)) d.removeAttribute('open');
        });
    });
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        document.querySelectorAll('details.more-menu[open]').forEach(function (d) {
            d.removeAttribute('open');
        });
    });
})();

/* 无障碍：为未显式关联 label 的表单控件补 aria-label（字段标题 / 占位符 / 表头兜底）
   检查表引擎和动态结果表会持续生成输入项，因此同时监听 DOM 变化。 */
(function () {
    function isLabeled(el) {
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return true;
        if (el.closest('label')) return true;
        if (el.id) {
            try { if (document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) return true; }
            catch (e) { if (document.querySelector('label[for="' + el.id + '"]')) return true; }
        }
        return false;
    }
    function deriveLabel(el) {
        var t = '';
        var field = el.closest('.field,.field-group,.form-group,.form-row,.filter-field,.meta-field');
        if (field) {
            var lab = field.querySelector('label');
            if (lab) t = (lab.textContent || '').trim();
        }
        if (!t) {
            var p = el.parentElement;
            for (var i = 0; i < 3 && p && !t; i++) {
                if (/^(LABEL|BUTTON|A|SPAN|P)$/.test(p.tagName)) t = (p.textContent || '').trim();
                p = p.parentElement;
            }
        }
        if (!t) t = (el.getAttribute('placeholder') || el.getAttribute('title') || '').trim();
        if (!t) {
            var td = el.closest('td,th');
            if (td && td.parentElement) {
                var idx = Array.prototype.indexOf.call(td.parentElement.children, td) + 1;
                var table = td.closest('table');
                var th = table && table.querySelector('thead th:nth-child(' + idx + ')');
                if (th) t = (th.textContent || '').trim();
            }
        }
        if (!t && el.parentElement) {
            var pt = (el.parentElement.textContent || '').replace(/\s+/g, ' ').trim();
            if (pt && pt.length <= 40) t = pt;
        }
        return (t || '输入项').replace(/\s+/g, ' ').slice(0, 80);
    }
    function labelInputs() {
        var list = document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]),select,textarea');
        for (var i = 0; i < list.length; i++) {
            var el = list[i];
            if (isLabeled(el)) continue;
            el.setAttribute('aria-label', deriveLabel(el));
        }
    }
    var timer = null;
    function schedule() { clearTimeout(timer); timer = setTimeout(labelInputs, 120); }
    function run() {
        labelInputs();
        setTimeout(labelInputs, 500);
        setTimeout(labelInputs, 1500);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
    try {
        new MutationObserver(function (muts) {
            for (var i = 0; i < muts.length; i++) {
                var added = muts[i].addedNodes;
                for (var j = 0; j < added.length; j++) {
                    var n = added[j];
                    if (n.nodeType === 1 && (n.matches('input,select,textarea') || n.querySelector('input,select,textarea'))) { schedule(); return; }
                }
            }
        }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) { /* 忽略 */ }
})();
