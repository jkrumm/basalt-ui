[graph]
targets = ["aarch64-apple-darwin", "x86_64-unknown-linux-gnu"]

[bans]
multiple-versions = "warn"
wildcards = "deny"
allow-wildcard-paths = true

[sources]
unknown-registry = "deny"
unknown-git = "deny"
# tauri-plugin-window-state comes from a git rev (Cargo.toml).
allow-git = ["https://github.com/tauri-apps/plugins-workspace"]

[licenses]
allow = [
  "MIT",
  "Apache-2.0",
  "Apache-2.0 WITH LLVM-exception",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Unicode-3.0",
  "Zlib",
  "MPL-2.0",
  "CC0-1.0",
]
