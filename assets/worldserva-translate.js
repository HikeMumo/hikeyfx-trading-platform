/* WORLDSERVA independent machine translation.
   Uses open-source LibreTranslate/Argos-compatible servers, not Google or the AI chat quota.
   Public community mirrors are best-effort; configure a private self-hosted endpoint in
   window.WORLDSERVA_TRANSLATION_ENDPOINTS for dependable production use. */
(function () {
  'use strict';
  var lang = 'en';
  try { lang = localStorage.getItem('worldserva_language') || 'en'; } catch (_) {}
  document.documentElement.lang = lang;
  if (!lang || lang === 'en') return;

  var endpoints = Array.isArray(window.WORLDSERVA_TRANSLATION_ENDPOINTS) && window.WORLDSERVA_TRANSLATION_ENDPOINTS.length
    ? window.WORLDSERVA_TRANSLATION_ENDPOINTS
    : [
        'https://worldwideserva.onrender.com/api/v1/worldserva/translate',
        'https://translate.argosopentech.com/translate',
        'https://libretranslate.de/translate',
        'https://translate.terraprint.co/translate'
      ];
  var status = document.createElement('p');
  status.id = 'worldserva-translation-status';
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:fixed;z-index:99999;bottom:8px;left:8px;right:8px;margin:0;padding:7px 10px;background:#fff;color:#16834a;font:14px Times New Roman,serif;text-align:center';
  status.textContent = 'Preparing translation…';
  (document.body || document.documentElement).appendChild(status);

  var cacheKey = 'worldserva_mt_cache_v2_' + lang, cache = {};
  try { cache = JSON.parse(localStorage.getItem(cacheKey) || '{}') || {}; } catch (_) { cache = {}; }
  var target = ({'zh-CN':'zh','zh-TW':'zt','tl':'tl'}[lang] || lang);
  var queue = [], seen = new Set(), pendingByKey = new Map(), active = 0, completed = 0, failed = 0, total = 0;
  var originals = new WeakMap();
  function save() { try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch (_) {} }
  function apply(node, original) {
    if (!node || !original || !cache[original]) return;
    if (node.nodeType === 3) {
      if (!originals.has(node)) originals.set(node, original);
      node.nodeValue = cache[original];
    }
  }
  function addTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    var el = node.parentElement, original = node.nodeValue;
    if (!el || !original || original.trim().length < 2 ||
        el.closest('script,style,noscript,textarea,code,pre,[contenteditable="true"],#worldserva-translation-status,[data-worldserva-ai-response="true"]')) return;
    if (originals.has(node)) original = originals.get(node);
    if (cache[original]) { apply(node, original); return; }
    if (pendingByKey.has(original)) { pendingByKey.get(original).nodes.push(node); return; }
    var item = {nodes:[node], original:original, key:original};
    seen.add(original); pendingByKey.set(original, item); queue.push(item);
  }
  function addAttribute(el, attr) {
    if (!el || el.closest('#worldserva-translation-status,.ws-ai-message')) return;
    var original = attr === 'textContent' ? el.textContent : el.getAttribute(attr);
    if (!original || original.trim().length < 2) return;
    var key = attr + ':' + original;
    if (cache[key]) { el.setAttribute(attr, cache[key]); return; }
    if (seen.has(key)) return;
    seen.add(key); queue.push({el:el, attr:attr, original:original, key:key});
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { addTextNode(root); return; }
    if (root.nodeType !== 1 && root !== document) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) addTextNode(walker.currentNode);
    if (root.querySelectorAll) root.querySelectorAll('input[placeholder],textarea[placeholder],input[aria-label],button[aria-label],a[aria-label],img[alt],[title],title').forEach(function(el) {
      ['placeholder','aria-label','alt','title'].forEach(function(a) { if (el.hasAttribute(a)) addAttribute(el,a); });
      if (el.tagName === 'TITLE' && el.textContent.trim().length > 1) addAttribute(el,'textContent');
    });
  }
  function store(item, translated) {
    if (!translated || typeof translated !== 'string' || translated.trim() === item.original.trim()) return false;
    cache[item.key || item.original] = translated.trim();
    if (item.nodes) item.nodes.forEach(function(node) { originals.set(node, item.original); node.nodeValue = translated; });
    else if (item.node) { originals.set(item.node, item.original); item.node.nodeValue = translated; }
    else if (item.attr === 'textContent') item.el.textContent = translated;
    else item.el.setAttribute(item.attr, translated);
    return true;
  }
  async function translateOne(item) {
    var q = item.original;
    var errors = [];
    for (var i = 0; i < endpoints.length; i++) {
      try {
        var response = await fetch(endpoints[i], {
          method: 'POST',
          headers: {'Content-Type':'application/json'},
          body: JSON.stringify({q:q, source:'en', target:target, format:'text'})
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var data = await response.json();
        if (!data || typeof data.translatedText !== 'string' || !data.translatedText.trim()) throw new Error('Empty translation');
        if (store(item, data.translatedText)) { completed++; save(); return; }
        throw new Error('No translated text returned');
      } catch (e) { errors.push(String(e.message || e)); }
    }
    failed++;
    console.warn('WORLDSERVA translation item failed:', q, errors);
  }
  function updateStatus() {
    status.textContent = 'Translating ' + completed + ' of ' + total + ' items…';
  }
  function pump() {
    while (active < 4 && queue.length) {
      var item = queue.shift(); active++;
      translateOne(item).finally(function() {
        active--; updateStatus(); pump();
        if (!active && !queue.length) {
          save();
          if (failed) {
            status.style.color = '#b42323';
            status.textContent = 'Some text could not be translated. This language may not be available on the translation servers.';
          } else {
            status.textContent = 'Language ready';
            window.setTimeout(function(){ status.remove(); }, 1800);
          }
        }
      });
    }
  }
  scan(document.head);
  scan(document.body);
  total = queue.length;
  if (!total) { status.textContent = 'Language ready'; window.setTimeout(function(){status.remove();},1000); return; }
  // Apply saved entries immediately, then translate only uncached text.
  updateStatus(); pump();
  // Translate text added later by page navigation, dialogs, and dynamically loaded panels.
  var observer = new MutationObserver(function(records) {
    var before = queue.length;
    records.forEach(function(record) {
      record.addedNodes.forEach(function(node) { scan(node); });
      if (record.type === 'characterData' && record.target.nodeType === 3) {
        var node = record.target, original = originals.get(node);
        if (!original) addTextNode(node);
      }
    });
    if (queue.length > before) { total += queue.length - before; updateStatus(); pump(); }
  });
  observer.observe(document.head, {subtree:true, childList:true, characterData:true});
  observer.observe(document.body, {subtree:true, childList:true, characterData:true});
  // Stop observing once the page is closed; no polling or background work.
  window.addEventListener('pagehide', function(){ observer.disconnect(); }, {once:true});
})();