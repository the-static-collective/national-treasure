# WORMHOLE PRESS — AUTOMAGIC 001

Local publisher for the pinned WORMHOLE PRESS 001 engine. Node.js 22+; no npm dependencies.

## Once

1. Save [press.cjs](https://raw.githubusercontent.com/the-static-collective/national-treasure/a0709489ebb8d74cb93dfe05c474f2549e1f59f5/tools/staircase/press.cjs) in a private folder outside a Git repository. Optionally save the [pinned engine](https://raw.githubusercontent.com/the-static-collective/national-treasure/a8d15bf0b3ecd053eb2a7d536e0d3f20c6ab7885/tools/staircase/wormhole.html) beside it as wormhole.html for offline startup. The runner checks its Git blob SHA before use.
2. In GitHub, create a fine-grained personal access token for only the-static-collective/lemonPRESS, Contents: read and write. Use an expiry. The token must never appear in a printed edition, browser source, repo, chat, or URL.
3. Create a local private .env file alongside press.cjs with one line: WORMHOLE_GITHUB_TOKEN=YOUR_TOKEN. Keep it outside source control. Restrict file access where possible. Alternatively use an existing environment variable.
4. Run `node --env-file=.env press.cjs` from that folder. Open http://127.0.0.1:8765/ in a browser on the same machine. Without credentials, `node press.cjs` runs the freeze-only mode.

## Each edition

Make a new book, compose or reopen an edition, then choose Freeze edition HTML, Print, or Publish public archive. Publish is an explicit public write; the runner never uploads on startup or print. The target is fixed to lemonPRESS, press/digital, wormhole/editions/<seed>.html. It never overwrites a different existing edition. It reads exact bytes back at a commit before returning a receipt, including SHA-256, pinned GitHub archive and raw URLs. Save the receipt separately; an archive road can be printed on the current door card. For a composed child, recompose from both parent addresses if lineage was lost. The seed alone does not establish parentage.

## Boundaries

No browser credential, automatic action, new hosted service, DNS, scheduled job, or Vercel deployment. Local runner binds to loopback, checks Host and Origin plus a session nonce on POST, and bounds request size. No user-entered story text, secrets, private songs, or personal data is published. Only the built-in generated public puzzle is eligible. A public GitHub archive is a retrieval road, not a live HTML website; no QR or live webZ route is asserted. Formal house admission, signed GrO crossings and Reality 2.0 remain separate. The token has repository-level content permissions; the runner voluntarily restricts the path. Protect the local token and revoke when no longer needed.

## Test

`node press.cjs --self-test` runs the mock API checks: deterministic freeze, child hash and parent order, invalid inputs, write/readback, idempotent retry, collision refusal. No actual credentials or network writes are used. The local browser and actual GitHub credential path require operator testing. No claim of a live deployment.
