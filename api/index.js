// Vercel Proxy Code
export default async function handler(req, res) {
  const { query } = req;
  const paramKey = "download";
  const dlFlag = "dl";
  const adminPass = process.env.ADMIN_PASSWORD || "mysecretpassword123";
  const defaultR2 = "https://pub-xxx.r2.dev"; // R2 Link ထည့်ပါ (နောက်ဆုံး / မပါရ)

  // 1. URL Logic
  let target = query[paramKey];
  const isDl = query[dlFlag] === "true";

  if (!target) {
    // UI Show
    const auth = req.headers.authorization;
    if (!auth || auth.split(' ')[1] !== btoa("admin:" + adminPass)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Admin"');
      res.status(401).send('Unauthorized');
      return;
    }
    
    const html = `
      <html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{padding:20px;font-family:sans-serif}input,button{width:100%;padding:10px;margin:5px 0}</style></head>
      <body><h3>Vercel Proxy</h3><input id="r2" placeholder="File"><button onclick="g()">Generate</button><input id="out">
      <script>function g(){const v=document.getElementById('r2').value;document.getElementById('out').value=location.origin+'/api?${paramKey}='+encodeURIComponent(v)}</script>
      </body></html>
    `;
    res.setHeader('Content-Type', 'text/html');
    res.status(200).send(html);
    return;
  }

  // 2. Proxy Logic
  if (!target.startsWith("http")) {
     if (!target.startsWith("/")) target = "/" + target;
     target = defaultR2 + target;
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
        "Range": req.headers.range || ""
      }
    });

    // Forward Headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Accept-Ranges", "bytes");
    
    if (upstream.headers.has("content-length")) res.setHeader("Content-Length", upstream.headers.get("content-length"));
    if (upstream.headers.has("content-type")) res.setHeader("Content-Type", upstream.headers.get("content-type"));
    if (upstream.headers.has("content-range")) res.setHeader("Content-Range", upstream.headers.get("content-range"));

    if (isDl) {
        const fname = target.split('/').pop();
        res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
    } else {
        res.setHeader("Content-Disposition", "inline");
    }

    // Stream the response
    res.status(upstream.status);
    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
    res.end();

  } catch (e) {
    res.status(500).send("Proxy Error");
  }
}
