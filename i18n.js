/* ============================================================
 * Peace For All — 中英双语引擎
 * 语言选择优先级：本地手动选择 > 本会话 IP 地区判定 > 浏览器语言 > 默认中文
 * 纯静态；IP 地区仅用于首次判断，不记录个人信息，判定结果只存在本会话（sessionStorage）。
 * ============================================================ */
(function () {
    'use strict';

    var STORE_KEY = 'xff-lang';        // 用户手动选择，长期保存
    var GEO_KEY = 'xff-lang-auto';     // 本会话自动判定结果，关闭标签即清除

    // 华语区：这些地区按 IP 默认显示中文，其余默认英文
    var ZH_COUNTRIES = { CN: 1, TW: 1, HK: 1, MO: 1 };

    function readStore(store, key) {
        try { return store.getItem(key); } catch (e) { return null; }
    }
    function writeStore(store, key, val) {
        try { store.setItem(key, val); } catch (e) {}
    }
    function savedLang() { return readStore(localStorage, STORE_KEY); }
    function sessionLang() { return readStore(sessionStorage, GEO_KEY); }

    // 取元素"最后一个文本节点"，避免整体覆盖 textContent 而抹掉图标/色块等子元素
    function lastTextNode(el) {
        var kids = el.childNodes;
        for (var i = kids.length - 1; i >= 0; i--) {
            if (kids[i].nodeType === 3 && kids[i].nodeValue && kids[i].nodeValue.trim()) return kids[i];
        }
        return null;
    }
    function currentText(el) {
        var n = lastTextNode(el);
        return n ? n.nodeValue.trim() : (el.textContent || '').trim();
    }
    function setText(el, text) {
        var n = lastTextNode(el);
        if (n) { n.nodeValue = text; }
        else { el.appendChild(document.createTextNode(text)); }
    }

    // 应用语言到整页
    function applyLang(lang) {
        var en = lang === 'en';
        document.documentElement.setAttribute('lang', en ? 'en' : 'zh-CN');

        // 1) 叶子文本元素：data-zh 为中文原文，data-en 为英文；只改文本节点，保留内部图标
        var nodes = document.querySelectorAll('[data-en]');
        Array.prototype.forEach.call(nodes, function (el) {
            var zh = el.getAttribute('data-zh');
            if (zh === null) { zh = currentText(el); el.setAttribute('data-zh', zh); }
            setText(el, en ? el.getAttribute('data-en') : zh);
        });

        // 2) <title> 与 meta 双语
        var titleEl = document.querySelector('title');
        if (titleEl) {
            if (!titleEl.getAttribute('data-zh')) titleEl.setAttribute('data-zh', document.title);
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
        var pairs = [
            ['label_pv', 'Total visits', '总访问量'],
            ['label_today', 'Visitors today', '今日访客'],
            ['unit_pv', 'visits', '次'],
            ['unit_today', 'people', '人']
        ];
        pairs.forEach(function (p) {
            var el = document.getElementById(p[0]);
            if (el) el.textContent = en ? p[1] : p[2];
        });

        // 4) 语言按钮文案与状态
        var btn = document.getElementById('langToggle');
        if (btn) {
            btn.textContent = en ? '中文' : 'EN';
            btn.setAttribute('aria-label', en ? '切换到中文 / Switch to Chinese' : 'Switch to English / 切换到英文');
            btn.setAttribute('aria-pressed', en ? 'true' : 'false');
        }
    }

    // 注入「和平档案」导航项（页面静态导航里还没有这条链接时补上，已有则跳过）
    function injectArchiveNav() {
        var links = document.querySelector('.nav-links');
        if (!links || links.querySelector('a[href="archive.html"]')) return;
        var items = links.querySelectorAll('a');
        var anchor = null;
        for (var i = 0; i < items.length; i++) {
            if (/initiatives\.html$/.test(items[i].getAttribute('href') || '')) { anchor = items[i]; break; }
        }
        var a = document.createElement('a');
        a.href = 'archive.html';
        a.textContent = '和平档案';
        a.setAttribute('data-en', 'Peace Archive');
        if (/\/archive\.html$/.test(location.pathname)) a.className = 'active';
        if (anchor && anchor.parentNode === links && anchor.nextSibling) {
            links.insertBefore(a, anchor.nextSibling);
        } else {
            links.appendChild(a);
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
        btn.setAttribute('aria-label', 'Switch to English / 切换到英文');
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', function () {
            var cur = (document.documentElement.getAttribute('lang') || 'zh').indexOf('en') === 0 ? 'en' : 'zh';
            var next = cur === 'en' ? 'zh' : 'en';
            writeStore(localStorage, STORE_KEY, next);
            writeStore(sessionStorage, GEO_KEY, next);
            applyLang(next);
        });
        inner.appendChild(btn);
    }

    // 带超时的 JSON 请求；任一接口失败即降级到下一个，不记录个人信息
    function fetchJson(url, ms) {
        return new Promise(function (resolve, reject) {
            var ctrl = new AbortController();
            var timer = setTimeout(function () { ctrl.abort(); }, ms);
            fetch(url, { signal: ctrl.signal, referrerPolicy: 'no-referrer', credentials: 'omit' })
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
                return fetchJson(url, 3000).then(function (d) {
                    var cc = countryOf(d);
                    if (!cc) throw new Error('no-country');
                    var lang = ZH_COUNTRIES[cc] ? 'zh' : 'en';
                    writeStore(sessionStorage, GEO_KEY, lang);
                    applyLang(lang);
                });
            });
        });
        chain.catch(navFallback);
    }

    function init() {
        injectArchiveNav();
        injectToggle();

        // 1) 用户手动选择过：立即按选择渲染，不再请求外部接口
        var saved = savedLang();
        if (saved === 'zh' || saved === 'en') { applyLang(saved); return; }

        // 2) 本会话已判定过：直接复用，翻页不再有请求与文案闪跳
        var auto = sessionLang();
        if (auto === 'zh' || auto === 'en') { applyLang(auto); return; }

        // 3) 首次进入：先按浏览器语言渲染首屏，再由 IP 地区校正
        applyLang(/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
        detectByGeo();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
