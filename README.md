# AKIT Sports International website

The public website of AKIT Sports International (Sialkot, Pakistan): field hockey sticks, padel rackets,
teamwear and accessories. Live at https://akitsports.com.

## What is in this repository

- `site/` – every page of the website as plain HTML, with its CSS and small scripts.
- `server.mjs` – a tiny Node server (no dependencies) that serves the pages, the sitemap and robots.txt,
  and connects the site to the hosted services below.

Images, videos and fonts are **not** in Git. They are served from a media CDN and referenced by URL.

## Hosted services (plugins)

These are hosted services provided and managed under the plugin agreement. Their code, 3D models and design
files are not part of this repository; the website only shows them.

| On the website | What it does | Where it runs |
| --- | --- | --- |
| `/3d-customizer/<model>` | 3D customizer for rackets, sticks and teamwear | `PLUGIN_HOST`, shown inside this site's header and footer |
| `/catalog` | Design library and Kit designer | `PLUGIN_HOST` |
| Quote and contact forms (`/api/inquiries`) | Sends the enquiry to AKIT's inbox and email | forwarded to `PLUGIN_HOST` |

## Run it

```bash
PLUGIN_HOST=... MEDIA_BASE=... node server.mjs   # http://localhost:8080
```

Environment variables:

| Name | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port to listen on (Railway sets it) |
| `SITE_ORIGIN` | `https://akitsports.com` | Used in the sitemap and canonical links |
| `PLUGIN_HOST` | required | Host of the hosted configurators and inquiry inbox (given by your plugin provider) |
| `MEDIA_BASE` | required | Where fonts and theme images live (given by your plugin provider) |

## Deploy on Railway

Create a service from this repository. `railway.json` sets the start command and the `/healthz` health check.
Add the custom domains `akitsports.com` and `www.akitsports.com` in the service's Networking settings and put the
DNS records Railway shows in Hostinger.
