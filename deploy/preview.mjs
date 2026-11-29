// Local verification of an extracted bundle. HTTPS hosting is needed for other PCs.
import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=await realpath(fileURLToPath(new URL('./www/',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.pdf':'application/pdf','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const port=Number(process.env.PORT??8766);if(!Number.isInteger(port)||port<0||port>65535)throw Error('PORT must be 0–65535');
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return;}
  let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name.includes('\\')||name.includes('\0'))throw Error();
  let file=path.resolve(root,'.'+name),relative=path.relative(root,file);
  if(relative.startsWith('..')||path.isAbsolute(relative))throw Error();
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  file=await realpath(file);relative=path.relative(root,file);if(relative.startsWith('..')||path.isAbsolute(relative))throw Error();
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Permissions-Policy':'bluetooth=(self), serial=(self)'});res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`SBL preview: http://127.0.0.1:${server.address().port}/`));
