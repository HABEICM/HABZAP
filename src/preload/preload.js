'use strict';
// HABZAP preload: secure bridge between renderer and main. Only this API is exposed
// to the page (contextIsolation on, nodeIntegration off). Created by HABEICM.
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch, ...args) => ipcRenderer.invoke(ch, ...args);
const EVENT_CHANNELS = ['components:status', 'tester:progress', 'updates:progress', 'updates:available', 'ads:current', 'nav'];

contextBridge.exposeInMainWorld('habzap', {
  appInfo: () => invoke('app:info'),
  fullStatus: () => invoke('status:full'),
  startAll: () => invoke('startAll'),
  stopAll: (opts) => invoke('stopAll', opts),

  zapretList: () => invoke('zapret:list'),
  zapretStart: (strategy) => invoke('zapret:start', strategy),
  zapretDiagnose: () => invoke('zapret:diagnose'),
  zapretNetworkCheck: () => invoke('zapret:networkCheck'),
  zapretStop: (opts) => invoke('zapret:stop', opts),
  zapretRestart: (strategy) => invoke('zapret:restart', strategy),
  gameFilterGet: () => invoke('zapret:gameFilter:get'),
  gameFilterSet: (mode) => invoke('zapret:gameFilter:set', mode),
  ipsetGet: () => invoke('zapret:ipset:get'),
  ipsetSet: (mode) => invoke('zapret:ipset:set', mode),
  zapretRestore: () => invoke('zapret:restore'),
  supportRpc: (fn, body) => invoke('support:rpc', fn, body),

  testerPast: () => invoke('tester:past'),
  testerRun: () => invoke('tester:run'),
  testerRead: (file) => invoke('tester:read', file),

  tgwsStart: () => invoke('tgws:start'),
  tgwsStop: () => invoke('tgws:stop'),
  tgwsRestart: () => invoke('tgws:restart'),
  tgwsConfig: () => invoke('tgws:config'),
  tgwsSetPort: (port) => invoke('tgws:setPort', port),
  tgwsFindFreePort: (start) => invoke('tgws:findFreePort', start),
  tgwsLink: () => invoke('tgws:link'),
  tgwsLogs: () => invoke('tgws:logs'),
  tgwsOpenInTelegram: (url) => invoke('tgws:openInTelegram', url),
  tgwsCopyLink: () => invoke('tgws:copyLink'),

  profilesList: () => invoke('profiles:list'),
  profilesConflicts: () => invoke('profiles:conflicts'),
  profileUpsert: (p) => invoke('profiles:upsert', p),
  profileActivate: (id) => invoke('profiles:activate', id),
  profileRemove: (id) => invoke('profiles:remove', id),
  profilesDetect: () => invoke('profiles:detect'),
  profilesExport: () => invoke('profiles:export'),
  profilesImport: () => invoke('profiles:import'),
  pickExe: () => invoke('profiles:pickExe'),

  updatesCheck: () => invoke('updates:check'),
  updatesApply: (key, info) => invoke('updates:apply', key, info),

  settingsGet: () => invoke('settings:get'),
  settingsSet: (patch) => invoke('settings:set', patch),
  settingsReset: () => invoke('settings:reset'),
  autostartGet: () => invoke('settings:autostart:get'),
  autostartSet: (en) => invoke('settings:autostart:set', en),
  clearCache: () => invoke('settings:clearCache'),

  logsTail: () => invoke('logs:tail'),
  logsOpen: () => invoke('logs:open'),
  tgwsLogTail: () => invoke('logs:tgws'),

  adsCurrent: () => invoke('ads:current'),
  adsStatus: () => invoke('ads:status'),
  adsSetEnabled: (en) => invoke('ads:setEnabled', en),
  adsRefresh: () => invoke('ads:refresh'),
  adsNext: () => invoke('ads:next'),
  adPing: (srvId, kind) => invoke('ad:ping', String(srvId), String(kind)),

  winMinimize: () => invoke('window:minimize'),
  winMaximize: () => invoke('window:maximize'),
  winClose: () => invoke('window:close'),
  shellOpen: (url) => invoke('shell:open', url),
  uninstall: (opts) => invoke('app:uninstall', opts),

  on: (channel, fn) => {
    if (!EVENT_CHANNELS.includes(channel)) throw new Error('Channel not allowed: ' + channel);
    const handler = (e, data) => fn(data);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
});
