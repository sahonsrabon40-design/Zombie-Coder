# ফেজ AZ — এক-কমান্ড ইনস্টল/আপডেট + README

তারিখ: ২০২৬-১২-১২। ভাইয়ার নির্দেশ: README আপডেট, স্টার্ট স্ক্রিপ্টের
অপশন যোগ, সরাসরি গিট থেকে নির্দিষ্ট কমান্ড চালালে clone হয়ে install,
যেখানে আটকাতে পারে সেখানে fallback, install থাকলে update। স্ক্রিপ্ট
এডিট ও রান করার স্পষ্ট অনুমতি ভাইয়া দিয়েছেন ("অনুমতি দিলাম — স্ক্রিপ্ট
এডিট ও রান করে বানাও"); সব যাচাই স্যান্ডবক্সে লোকাল fixture দিয়ে,
ভাইয়ার মেশিনে কিছু ইনস্টল হয়নি। পুশ হয়নি — ম্যানিফেস্ট তৈরি।

## রিচেক (আগে যা ছিল)

- `scripts/install.sh` ছিল in-tree full installer: Node 24 tarball,
  KDE Plasma, `.env`, Caddy/TLS, build, start, live verify;
  `--check/--yes/--skip-kde/--skip-caddy/--no-start`। Clone/update
  ছিল না — checkout ছাড়া চলত না, আর `setup.sh`-এর সাথে Node/Caddy/
  `.env` লজিক ডুপ্লিকেট ছিল।
- `scripts/setup.sh` (ফেজ AY): Node tarball (checksum), Caddy
  apt/dnf/pacman, Caddyfile render, `.env` create-if-missing, বুটে
  seed, start, URL। ঘাটতি: sudo না থাকলে Caddy-তে সরাসরি fail;
  curl/tar না থাকলে Node ইনস্টল fail; ডাউনলোডে retry নেই; পোর্ট
  ব্যস্ত কিনা আগাম চেক নেই; `--no-start` seed-এ `logs/` তৈরি হয় না
  আর health যাচাই ছাড়াই "seeded" বলত; non-interactive stdin-এ
  prompt আটকে/ফেল করত।
- `tools/run-all-tests.sh` যেকোনো `test-*.js` খুঁজে চালায় — নতুন
  `tests/test-install-script.js` counted suite-এ ঢুকেছে।

## যা বানানো হলো

### `scripts/install.sh` — এক-কমান্ড এন্ট্রি

```sh
curl -fsSL https://raw.githubusercontent.com/sahonsrabon40-design/zombie/main/scripts/install.sh | bash
```

একই কমান্ড আবার চালালে আপডেট। ইনস্টল ডিরেক্টরি: `--dir`/
`ZC_INSTALL_DIR`, নাহলে বর্তমান checkout, নাহলে স্ক্রিপ্টের checkout,
নাহলে `~/zombiecoder` (HOME না থাকলে/লেখা না গেলে বর্তমান
ডিরেক্টরির নিচে fallback)।

- **নতুন ইনস্টল:** temp-এ `git clone --depth 1 --branch`, যাচাই
  (`api.js` + `scripts/setup.sh`), তারপর জায়গায় move — ফেল করলে
  অর্ধেক clone থাকে না। Fallback ক্রম: git নেই/clone ফেল/`ZC_NO_GIT=1`
  → টারবল (`ZC_TARBALL_URL`, ডিফল্ট GitHub codeload) curl → wget →
  python3, extraction tar → python3 tarfile, ডাউনলোড ৩ বার retry
  timeoutসহ; সব ফেল করলে manual clone কমান্ডসহ পরিষ্কার এরর।
- **git আপডেট:** branch মিলিয়ে `git pull --ff-only`। ফেল করলে
  (local change/diverged) `reset --hard` নয় — পুরনো কোড থাকে,
  সতর্কবার্তা দিয়ে setup চলবে। `--force` হলে পুরো ডিরেক্টরি backup
  (`.bak.<timestamp>.<pid>`), `.env` + `data/ logs/ cache/ locks/`
  সংরক্ষণ করে reinstall, তারপর runtime state ফেরত।
- **টারবল আপডেট:** নতুন tree temp-এ নামিয়ে top-level entry একে
  একে বদলি (staged swap, ফেল করলে আগেরটা ফেরত)। `.env`, `data/`,
  `logs/`, `cache/`, `locks/`, `.git` ছোঁয়া হয় না। নতুন tree-তে
  নেই এমন stale top-level entry নিরাপদ বিকল্প হিসেবে জায়গাতেই
  থাকে (README-তে লেখা)।
- **বাধা ডিরেক্টরি:** ইনস্টল নয় এমন non-empty ডিরেক্টরি overwrite
  অস্বীকার করে; `--force` backup রেখে এগোয়। `/`, `$HOME` নিজে
  install dir হিসেবে অস্বীকার।
- তারপর `scripts/setup.sh` চালায় (`--skip-caddy/--no-start/--yes`
  পাস হয়; stdin terminal না হলে — curl pipe — নিজে থেকে `--yes`,
  কারণ prompt-এর উত্তর দেওয়ার উপায় নেই)। শেষে URL + প্রথম
  লগইনে ডিফল্ট পাসওয়ার্ড বদলানোর নির্দেশ ছাপে (মান কখনো নয়)।
- অপশন: `--dir`, `--branch`, `--skip-caddy`, `--no-start`,
  `--yes/-y`, `--dry-run`, `--check`, `--force`, `--help`;
  legacy `--skip-kde` গৃহীত (KDE আর ইনস্টল হয় না — সতর্কবার্তাসহ;
  পুরনো in-tree installer-এর KDE/build/verify ধাপ setup-এর
  canonical flow দিয়ে বদলি, ডুপ্লিকেট লজিক সরানো)। অজানা অপশন
  usageসহ exit 2। Env: `ZC_INSTALL_DIR`, `ZC_REPO_URL`,
  `ZC_TARBALL_URL`, `ZC_BRANCH`, `ZC_NO_GIT=1`।

### `scripts/setup.sh` — fallback শক্ত করা

আগের সব flag/আচরণ অক্ষত (`--dry-run/--check/--yes/--skip-caddy/
--no-start`), `--help` পূর্ণাঙ্গ।

- ডাউনলোড helper: curl → wget → python3, ৩ retry, timeout।
  Extraction: tar → python3 tarfile (path-traversal গার্ডসহ)।
  Checksum: sha256sum → shasum → python3 hashlib।
- Node: official tarball (x64/arm64/armv7l, checksum যাচাই) →
  ফেল করলে package-manager `nodejs` + ≥24 যাচাই; HOME লেখা না
  গেলে `<repo>/runtime`-এ user-local ইনস্টল।
- Caddy: sudo থাকলে package manager (apt-তে official repo, key/
  source ডাউনলোড করে বসানো; dnf copr; pacman; সব non-interactive
  + timeout) → ফেল করলে বা sudo না থাকলে user-local binary
  `~/.local/bin/caddy` (GitHub latest release asset,
  `CADDY_DOWNLOAD_URL` override; PATH নোটসহ) → তাও ফেল করলে
  gateway-only মোড: সরাসরি গেটওয়ে URL + পরে যোগ করার কমান্ড
  ছাপে, setup থামে না।
- পোর্ট: seed/start-এর আগে health চেক (চলমান গেটওয়ে থাকলে
  রেখে দেওয়া), ব্যস্ত non-gateway পোর্ট হলে কোন পোর্ট আর `.env`-এ
  `PORT` বদলানোর কথা বলে থামে — অন্য প্রসেস kill করে না।
  Health চেক Node fetch দিয়ে (curl না থাকলেও চলে)।
- `--no-start` seed: `logs/` তৈরি, health না এলে log tailসহ fail
  (আগে যাচাই ছাড়াই সফল বলত)।
- Prompt: non-interactive stdin-এ হ্যাঁ ধরে নেয় না — `--yes`
  চালাতে বলে (install.sh pipe-এর ক্ষেত্রে নিজে `--yes` দেয়)।
- Caddy start ফেল করলে gateway-only সতর্কবার্তা, setup সফল থাকে।

### README (দুই tree)

- Fresh (ইংরেজি) ও runbook (বাংলা) — দুটোরই উপরে এক-কমান্ড
  ইনস্টল/আপডেট, manual clone বিকল্প, ধাপে ধাপে কী হয়, fallback
  টেবিল, স্টার্ট-স্ক্রিপ্ট অপশন টেবিল (`install.sh`, `setup.sh`,
  `start.js`, `start.sh`), env override, প্রথম লগইন + ডিফল্ট
  পাসওয়ার্ড বদলানো, পোর্ট (Caddy 80/443 → গেটওয়ে env `PORT`
  ডিফল্ট 5050, অ্যাডমিন loopback-only), UNVERIFIED নোট।
- পুরনো setup section-এর duplication সরিয়ে উপরের section-এ
  pointer; login/admin বিস্তারিত অক্ষত।

## প্রমাণ

- `tests/test-install-script.js` **১৮/১৮** (দুই tree-তেই):
  `bash -n` দুটো স্ক্রিপ্ট; `--help` দুটোতেই অপশনসহ; অজানা flag
  exit 2; `--dry-run` নতুন ও বিদ্যমান — দুটোতেই কিছু বদলায় না;
  লোকাল bare git fixture থেকে clone install + setup stub marker;
  নতুন commit-এর পর git update সেটা পায়, `.env`/`data/`/`logs/`
  সংরক্ষিত; `--check` বিদ্যমান ইনস্টলে read-only; `ZC_NO_GIT=1` +
  `file://` টারবল fallback install + update, আপডেট টারবলে
  ইচ্ছাকৃতভাবে ভিন্ন `.env`/`data`/`cache`/`locks` মান থাকলেও
  operator state জেতে, stale top-level entry থাকে; non-install
  ডিরেক্টরি অস্বীকার; `setup.sh --dry-run` কিছু বদলায় না।
- নেগেটিভ কন্ট্রোল: টারবল আপডেটের preserve তালিকা থেকে `.env`
  সরালে ১৭/১৮ (preserve চেক ফেল), restore-এর পর byte-identical
  (sha256 মিলিয়ে) আবার ১৮/১৮।
- ফেজ AY টেস্ট দুই tree-তেই ৯৬/৯৬ (setup marker অক্ষত)।
- ফুল স্যুট: counters ৩,৬২৩ + static ১৫২ + AR ১০৫ + AV ৪৭ +
  AW ৪৯ = **৩,৯৭৬ assert, ০ fail**, ৭১ ফাইল OK + ৮ no-counter।
- কোড দুই tree-তে byte-identical (`install.sh`, `setup.sh`,
  টেস্ট ফাইল `cmp` দিয়ে যাচাই)।

## UNVERIFIED

- আসল প্যাকেজ ইনস্টল (Node/Caddy apt/dnf/pacman, user-local Caddy
  binary ডাউনলোড) আর Caddy TLS হ্যান্ডশেক — ব্যবহারকারীর মেশিনে
  চালানো হয়নি; fixture + dry-run প্রমাণ শুধু।
- GitHub থেকে আসল `curl | bash` নেটওয়ার্ক পথ (raw URL/tarball
  codeload) — লোকাল `file://` fixture দিয়ে একই কোড পথ প্রমাণিত,
  লাইভ GitHub টানা হয়নি।
- systemd দিয়ে Caddy/gateway start, arm64 মেশিনে ইনস্টল।
- লাইভ মডেল/Meta/Laravel — আগের মতোই।

## পুশ পথ

- Runbook: `~/workspace/phase-az-push-paths.txt`।
- Fresh: `~/workspace/zombie-fresh-push-paths.txt` (পুরো tree,
  `skills/skills.db` ছাড়া)।
