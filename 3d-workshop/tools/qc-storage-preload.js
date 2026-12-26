/* 小红书小工具：Storage 适配层（仅在容器内使用 xhs.miniTool Storage；非容器开发环境退回 localStorage） */
(function () {
  'use strict';
  var KEYS = [
    'qingci3d_workshop_v2',
    'qingci3d_atlas_v1',
    'qingci3d_records_cap_v1',
    'qingci3d_storage_notice_v1',
    'qingci3d_skip_unlocked_v1'
  ];
  var STORAGE_MIN_CLIENT_VERSION = 9460;
  var memory = {};
  var persistent = false;
  var writeChain = Promise.resolve();

  function readBuildVersion(launchOptions) {
    var env = launchOptions && launchOptions.miniToolEnv;
    return Number(env && env.buildVersion) || 0;
  }
  function getBuildVersion() {
    var xhs = window.xhs;
    var syncVersion = readBuildVersion(xhs && xhs.launchOptions);
    if (syncVersion) return Promise.resolve(syncVersion);
    var mini = xhs && xhs.miniTool;
    if (!mini || typeof mini.getLaunchOptions !== 'function') return Promise.resolve(0);
    try {
      return Promise.resolve(mini.getLaunchOptions()).then(function (lo) {
        return readBuildVersion(lo);
      }, function () { return 0; });
    } catch (err) { return Promise.resolve(0); }
  }
  function clientVersion(buildVersion) {
    return Math.floor((Number(buildVersion) || 0) / 1000);
  }

  var adapter = {
    getItem: function (key) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
    },
    setItem: function (key, value) {
      memory[key] = String(value);
      if (!persistent) return;
      var text = String(value);
      writeChain = writeChain.then(function () {
        return Promise.resolve(window.__qcXhsSet(key, text)).catch(function () {});
      });
    },
    removeItem: function (key) {
      delete memory[key];
      if (!persistent) return;
      writeChain = writeChain.then(function () {
        return Promise.resolve(window.__qcXhsRemove(key)).catch(function () {});
      });
    }
  };
  window.__qcStorage = adapter;

  function useLocalStorage() {
    try {
      var ls = window.localStorage;
      if (!ls) return false;
      for (var i = 0; i < KEYS.length; i += 1) {
        var v = ls.getItem(KEYS[i]);
        if (v !== null) memory[KEYS[i]] = v;
      }
      adapter.setItem = function (key, value) {
        memory[key] = String(value);
        try { window.localStorage.setItem(key, String(value)); } catch (err) {}
      };
      adapter.removeItem = function (key) {
        delete memory[key];
        try { window.localStorage.removeItem(key); } catch (err) {}
      };
      window.__qcStorageMeta = { persistent: true, source: 'local' };
      return true;
    } catch (err) { return false; }
  }

  function preloadXhs() {
    var mini = window.xhs && window.xhs.miniTool;
    return getBuildVersion().then(function (buildVersion) {
      if (clientVersion(buildVersion) < STORAGE_MIN_CLIENT_VERSION || !mini ||
          typeof mini.getStorage !== 'function' ||
          typeof mini.setStorage !== 'function' ||
          typeof mini.removeStorage !== 'function') {
        window.__qcStorageMeta = { persistent: false, source: 'memory', buildVersion: buildVersion };
        return false;
      }
      window.__qcXhsSet = function (key, data) {
        return mini.setStorage({ key: key, data: data }).then(function (res) {
          return !!(res && res.errMsg === 'setStorage:ok');
        });
      };
      window.__qcXhsRemove = function (key) {
        return mini.removeStorage({ key: key });
      };
      persistent = true;
      var chain = Promise.resolve();
      KEYS.forEach(function (key) {
        chain = chain.then(function () {
          return Promise.resolve(mini.getStorage({ key: key })).then(function (res) {
            if (res && typeof res.data === 'string' && res.data.length) memory[key] = res.data;
          }).catch(function () {});
        });
      });
      return chain.then(function () {
        window.__qcStorageMeta = { persistent: true, source: 'xhs', buildVersion: buildVersion };
        return true;
      });
    }).catch(function () {
      window.__qcStorageMeta = { persistent: false, source: 'memory' };
      return false;
    });
  }

  function bootWhenReady() {
    if (typeof window.__qcBoot === 'function') {
      window.__qcBoot();
      return;
    }
    setTimeout(bootWhenReady, 10);
  }

  var ready;
  if (window.xhs) {
    ready = new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(false); } }, 2500);
      preloadXhs().then(function (ok) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(ok);
      });
    });
  } else {
    useLocalStorage();
    ready = Promise.resolve(true);
  }
  ready.then(bootWhenReady, bootWhenReady);
})();