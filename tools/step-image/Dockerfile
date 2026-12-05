# The image of this repo's steps on the factory's step host (project.yaml `steps.*.dockerfile`): the factory's own image
# (Ubuntu 24.04, git, make, bun) plus what the suites also run: Node (the oxlint RuleTester suites and the
# plugin's JS runtime run under `node`), jq (the release tests run scripts/release.sh, which reads `gh`'s JSON with
# it), Google Chrome (the shot harness's real-Chrome tests launch the `chrome` channel, which playwright-core
# resolves to /opt/google/chrome/chrome), Playwright's chromium-headless-shell (the layout, quality-matrix and
# Astro-matrix suites launch it by default, tests/support/test-browser.ts) and its WebKit (the layout suite's
# `*-webkit.layout.test.ts` files). The step host builds this once per content,
# from stdin: there is no build context, so nothing here is COPYed.
# It builds for linux/amd64 and linux/arm64: each download names its build by `dpkg --print-architecture`, which the base
# image of the build's platform answers with BuildKit or without (`TARGETARCH` is BuildKit's alone). An arm64 host runs
# it natively, where the amd64 image under Rosetta took about 1.7 times the VPS's time for unit-fast.
FROM ubuntu:24.04
# The factory passes BUN: the version of package.json's `packageManager`.
ARG BUN
# Keep equal to .nvmrc; tests/step-image.test.ts fails when they differ.
ARG NODE=24.11.1
# Keep equal to package.json's playwright-core, which pins the headless shell's revision; the same test fails when they differ.
ARG PLAYWRIGHT=1.65.1

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git jq make unzip xz-utils \
 && rm -rf /var/lib/apt/lists/*

RUN case "$(dpkg --print-architecture)" in amd64) a=x64 ;; arm64) a=aarch64 ;; *) exit 1 ;; esac \
 && curl -fsSL -o /tmp/bun.zip "https://github.com/oven-sh/bun/releases/download/bun-v$BUN/bun-linux-$a.zip" \
 && unzip -q /tmp/bun.zip -d /tmp && mv "/tmp/bun-linux-$a/bun" /usr/local/bin/bun && ln -s bun /usr/local/bin/bunx \
 && rm -rf /tmp/bun.zip "/tmp/bun-linux-$a"

RUN case "$(dpkg --print-architecture)" in amd64) a=x64 ;; arm64) a=arm64 ;; *) exit 1 ;; esac \
 && curl -fsSL "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-$a.tar.xz" | tar -xJ -C /usr/local --strip-components=1 \
 && rm -f /usr/local/CHANGELOG.md /usr/local/LICENSE /usr/local/README.md

# The .deb pulls Chrome's own library dependencies; the image is frozen at the Chrome of its build day.
RUN curl -fsSL -o /tmp/chrome.deb "https://dl.google.com/linux/direct/google-chrome-stable_current_$(dpkg --print-architecture).deb" \
 && apt-get update && apt-get install -y --no-install-recommends /tmp/chrome.deb \
 && rm -rf /tmp/chrome.deb /var/lib/apt/lists/*

# `--with-deps` adds the libraries and fallback fonts the shell needs. The path is outside HOME: a step runs as the
# host's user with HOME=/tmp. DejaVu is ubuntu-latest's fallback face, which CI's geometry is held against: without it
# `monospace` resolved to a CJK face and a layout test measured 18 px off.
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN npx -y "playwright-core@$PLAYWRIGHT" install --with-deps --only-shell chromium \
 && npx -y "playwright-core@$PLAYWRIGHT" install --with-deps webkit \
 && chmod -R a+rwX /opt/ms-playwright \
 && apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/* /root/.npm
