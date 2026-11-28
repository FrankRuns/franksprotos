# AI copilot proxy

The student lab (`activities.html`) talks to this tiny Cloudflare Worker. The Worker holds your Anthropic API key as a secret, so the key never appears in the website's code. It only answers requests from franksprotos.com, caps answer length, and rate-limits each student.

## Deploy (about 5 minutes, free Cloudflare account)

```bash
cd making-million-dollar-decisions/copilot-worker
npx wrangler login                              # opens a browser to sign in to Cloudflare
npx wrangler secret put ANTHROPIC_API_KEY       # paste your key when prompted
npx wrangler deploy                             # prints a URL like https://mmd-copilot.<you>.workers.dev
```

Then put that URL into `COPILOT_URL` near the bottom of `activities.html` and push.

## Settings

Edit the constants at the top of `worker.js`: the model, `MAX_TOKENS`, and `PER_MINUTE`. Set a monthly spend limit on your Anthropic account as a backstop. After the workshop, `npx wrangler delete` turns it off.
