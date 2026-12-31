{
  "$schema": "https://schema.tauri.app/config/3",
  "plugins": {
    "updater": {
      "pubkey": "<your-updater-public-key>",
      "requireSignedVersion": true,
      "endpoints": ["https://<your-domain>/updates/{{target}}/{{arch}}/{{current_version}}"]
    }
  }
}
