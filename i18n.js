/* ============================================================
 * Peace For All — 中英双语引擎
 * 语言选择优先级：本地手动选择 > IP 地区 > 浏览器语言 > 默认中文
 * 纯静态、无第三方统计；IP 地区仅用于首次判断，不记录个人信息。
 * ============================================================ */
(function () {
    'use strict';

    var STORE_KEY = 'xff-lang';

    // 华语区：这些地区按 IP 默认显示中文，其余默认英文
    var ZH_COUNTRIES = { CN: 1, TW: 1, HK: 1, MO: 1 };

    function savedLang() {
        try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
    }
    function persist(lang) {
        try { localStorage.setItem(STORE_KEY, lang); } catch (e) {}
    }

    // 应用语言到整页
    function applyLang(lang) {
        var en = lang === 'en';
        document.documentElement.setAttribute('lang', en ? 'en' : 'zh-CN');

        // 1) 叶子文本元素：data-zh 为中文原文，data-en 为英文
        var nodes = document.querySelectorAll('[data-en]');
        Array.prototype.forEach.call(nodes, function (el) {
            var zh = el.getAttribute('data-zh');
            if (zh === null) { el.setAttribute('data-zh', el.textContent.trim()); zh = el.getAttribute('data-zh'); }
            el.textContent = en ? el.getAttribute('data-en') : zh;
        });

        // 2) <title> 与 meta 双语
        var titleZh = document.title;
        var titleEl = document.querySelector('title');
        if (titleEl) {
            if (!titleEl.getAttribute('data-zh')) titleEl.setAttribute('data-zh', titleZh);
            var titleEn = titleEl.getAttribute('data-en');
            if (titleEn) document.title = en ? titleEn : titleEl.getAttribute('data-zh');
        }
        document.querySelectorAll('meta[data-en]').forEach(function (m) {
            if (!m.getAttribute('data-zh')) m.setAttribute('data-zh', m.getAttribute('content'));
            m.setAttribute('content', en ? m.getAttribute('data-en') : m.getAttribute('data-zh'));
        });
        var ogLocale = document.querySelector('meta[property="og:locale"]');
        if (ogLocale) ogLocale.setAttribute('content', en ? 'en_US' : 'zh_CN');

        // 3) 计数器标签与单位双语
        var pvLabel = document.getElementById('label_pv');
        var todayLabel = document.getElementById('label_today');
        var pvUnit = document.getElementById('unit_pv');
        var todayUnit = document.getElementById('unit_today');
        if (pvLabel) pvLabel.textContent = en ? 'Total visits' : '总访问量';
        if (todayLabel) todayLabel.textContent = en ? 'Visitors today' : '今日访客';
        if (pvUnit) pvUnit.textContent = en ? 'visits' : '次';
        if (todayUnit) todayUnit.textContent = en ? 'people' : '人';

        // 4) 语言按钮文案
        var btn = document.getElementById('langToggle');
        if (btn) {
            btn.textContent = en ? '中文' : 'EN';
            btn.setAttribute('aria-label', en ? 'Switch to Chinese' : 'Switch to English');
        }
    }

    // 注入语言切换按钮（导航右侧）
    function injectToggle() {
        var inner = document.querySelector('.topnav-inner');
        if (!inner || document.getElementById('langToggle')) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'langToggle';
        btn.className = 'lang-toggle';
        btn.textContent = 'EN';
        btn.setAttribute('aria-label', 'Switch to English');
        btn.addEventListener('click', function () {
            var cur = (savedLang() === 'en') ? 'en' : (document.documentElement.getAttribute('lang') || 'zh');
            var next = cur === 'en' ? 'zh' : 'en';
            persist(next);
            applyLang(next);
        });
        inner.appendChild(btn);
    }

    // 带超时的 JSON 请求；任一接口失败即降级到下一个，不记录个人信息
    function fetchJson(url, ms) {
        return new Promise(function (resolve, reject) {
            var ctrl = new AbortController();
            var timer = setTimeout(function () { ctrl.abort(); }, ms);
            fetch(url, { signal: ctrl.signal })
                .then(function (r) { return r.json(); })
                .then(function (d) { clearTimeout(timer); resolve(d); })
                .catch(function (e) { clearTimeout(timer); reject(e); });
        });
    }

    function countryOf(d) {
        var cc = String((d && (d.country || d.countryCode || d.country_code)) || '').toUpperCase();
        return cc.length === 2 ? cc : '';
    }

    // 地区判断：华语区 -> 中文，其余 -> 英文；多接口依次兜底，全部失败回退浏览器语言
    function detectByGeo() {
        function navFallback() {
            applyLang(/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
        }
        var sources = [
            'https://api.country.is/',
            'https://get.geojs.io/v1/ip/country.json',
            'https://ipwho.is/'
        ];
        var chain = Promise.reject();
        sources.forEach(function (url) {
            chain = chain.catch(function () {
                return fetchJson(url, 3500).then(function (d) {
                    var cc = countryOf(d);
                    if (!cc) throw new Error('no-country');
                    applyLang(ZH_COUNTRIES[cc] ? 'zh' : 'en');
                });
            });
        });
        chain.catch(navFallback);
    }

    function init() {
        injectToggle();
        var saved = savedLang();
        if (saved === 'zh' || saved === 'en') {
            applyLang(saved);
            return;
        }
        // 无手动选择：先按浏览器语言首屏渲染，再用 IP 地区校正
        var navZh = /^zh/i.test(navigator.language || '');
        applyLang(navZh ? 'zh' : 'en');
        detectByGeo();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
