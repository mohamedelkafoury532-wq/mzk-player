/* gives the website two harmless facts: that it's inside Mzk Player (+ version) and which computer it is */
const { contextBridge, ipcRenderer } = require("electron");
let device = null;
try { device = ipcRenderer.sendSync("mzk:device"); } catch (e) { }
contextBridge.exposeInMainWorld("mzkApp", {
  version: (() => { try { return ipcRenderer.sendSync("mzk:version"); } catch (e) { return ""; } })(),
  get device() { try { return ipcRenderer.sendSync("mzk:device") || device; } catch (e) { return device; } }
});
