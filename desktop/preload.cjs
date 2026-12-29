"use strict";
const { contextBridge, ipcRenderer } = require("electron");

const INVOKE = new Set([
  "system:info",
  "maintenance:check",
  "maintenance:backup",
  "maintenance:open",
  "clipboard:copy",
  "game:install-info",
  "game:install",
  "game:import",
  "game:cancel",
  "game:uninstall",
  "game:launch",
  "content:list",
  "content:add",
  "content:toggle",
  "content:remove",
  "folder:open",
  "worlds:scan",
  "net:ping",
  "multi:addresses",
  "multi:discover",
  "multi:status",
  "multi:join",
  "multi:ready",
  "multi:leave",
  "multi:host",
  "multi:stop",
  "shell:open-url",
  "app:running",
  "app:info",
  "app:open-data",
  "profiles:export",
  "profiles:import",
]);
const EVENTS = new Set(["game:progress", "game:exit"]);

contextBridge.exposeInMainWorld("studio", {
  invoke(channel, ...args) {
    if (!INVOKE.has(channel)) return Promise.reject(new Error("Canal refusé : " + channel));
    return ipcRenderer.invoke(channel, ...args);
  },
  on(channel, cb) {
    if (!EVENTS.has(channel)) return () => {};
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
});
