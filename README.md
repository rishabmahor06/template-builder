# Email Template Builder (Next.js)

A drag-and-drop email template builder built with Next.js. It has no backend: everything runs in the browser.

## Run

```
npm install
npm run dev
```

Open http://localhost:3000.

For production:

```
npm run build
npm start
```

## Folder layout

```
app/
  layout.jsx            page shell and global CSS
  page.jsx              loads the builder in the browser only
  globals.css           Tailwind import
components/builder/     all builder code (editor, blocks, rendering, HTML import)
public/
  social-icons/         icons for the Social block (white, black, brand)
  logo.webp             logo shown in the header
  favicon.png
```

## How data is stored

- Templates, version history, saved modules and the image library are kept in the browser's localStorage. They stay on that browser and device only.
- Clearing browser data deletes them. Use **Export** to keep a copy of the HTML.

Uploaded images and fonts are stored inside the template as data URLs. Limits are 2 MB per image and 1 MB per font. Two consequences:

- **Gmail and Outlook:** most email clients, including these, do not show data-URL images. For images that will be emailed, use a public image URL (Image settings, "Paste URL").
- **Storage:** localStorage holds about 5 MB per site, so many uploaded images can fill it.

## Social icons

The Social block uses the PNGs in `public/social-icons/`. Exported emails link to them as `https://<your-domain>/social-icons/...`. The site must therefore be reachable on the internet for the icons to show in sent emails; on `localhost` they only show in the builder.

## Removed in this version

These features needed a server and are not included:

- Saving templates to a server.
- Send Test email.
- Send to Mailchimp.
- Mailchimp image library.
