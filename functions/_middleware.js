// Cloudflare Pages. request.cf.country is set by the edge, not by the visitor.
// CZ Czechia, HU Hungary, US United States, CA Canada.
const ALLOWED = new Set(["CZ", "HU", "US", "CA"]);

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow, noarchive" />
<title>Not available in your country</title>
<style>
  html, body { margin: 0; height: 100%; }
  body { display: grid; place-items: center; background: #0b0e14; color: #e8e6e3; font: 16px/1.5 "Segoe UI", sans-serif; }
  main { max-width: 28rem; padding: 2rem; text-align: center; }
  h1 { font-size: 1.35rem; font-weight: 600; margin: 0 0 0.75rem; }
  p { margin: 0; color: #a8a49c; }
</style>
</head>
<body>
<main>
  <h1>This service is not available in your country</h1>
  <p>Access is limited to the Czech Republic, Hungary, the United States, and Canada.</p>
</main>
</body>
</html>`;

export async function onRequest(context) {
	const country = context.request.cf && context.request.cf.country;
	if (!country || ALLOWED.has(country)) {
		return context.next();
	}
	return new Response(PAGE, {
		status: 403,
		headers: {
			"content-type": "text/html; charset=utf-8",
			"cache-control": "no-store",
			"x-robots-tag": "noindex, nofollow, noarchive",
		},
	});
}
