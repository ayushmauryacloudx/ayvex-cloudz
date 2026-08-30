const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');
content = content.replace(/  if \(!process\.env\.VERCEL\) {[\s\S]*$/, 
`  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(\`Server running on http://localhost:\${PORT}\`);
    });
  }
}
startServer();

export default app;`);
fs.writeFileSync('server.ts', content);
