{
  "$schema": "https://schema.tauri.app/config/3",
  "productName": "__NAME__",
  "version": "0.1.0",
  "identifier": "com.example.__NAME__",
  "build": {
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist",
    "beforeDevCommand": "__DEV__",
    "beforeBuildCommand": "__BUILD__"
  },
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "__NAME__",
        "width": 1280,
        "height": 800,
        "minWidth": 720,
        "minHeight": 560
      }
    ],
    "security": {
      "csp": {
        "default-src": "'self'",
        "script-src": "'self'",
        "style-src": "'self' 'unsafe-inline'",
        "img-src": "'self' data: blob:",
        "font-src": "'self' data:",
        "connect-src": "'self' ipc: http://ipc.localhost",
        "object-src": "'none'",
        "base-uri": "'self'",
        "form-action": "'self'",
        "frame-ancestors": "'none'"
      },
      "dangerousDisableAssetCspModification": ["style-src"]
    }
  },
  "bundle": {
    "active": true,
    "icon": ["icons/icon.png"]
  }
}
