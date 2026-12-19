#!/usr/bin/env node
"use strict";
const http=require("node:http");
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash,randomBytes}=require("node:crypto");
const assert=require("node:assert/strict");
const ENGINE="a8d15bf0b3ecd053eb2a7d536e0d3f20c6ab7885";
const BLOB="b35acad342c581bb57a865c172920f24534ae522";
const RAW="https://raw.githubusercontent.com/the-static-collective/national-treasure/"+ENGINE+"/tools/staircase/wormhole.html";
const REPO="the-static-collective/lemonPRESS", BRANCH="press/digital";
const SHA=s=>createHash("sha256").update(s).digest("hex");
const gitBlob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
function address(x){if(typeof x!=="string"||!/^staircase:v1:(?:[0-9a-f]{16}|[0-9a-f]{64})$/.test(x))throw Error("Invalid edition address.");return x}
function validate(x){
 if(!x||typeof x!=="object"||!Array.isArray(x.parents))throw Error("Invalid edition.");
 const a=address(x.address),seed=a.split(":").pop(),p=x.parents.map(address).sort();
 if(seed.length===16&&p.length!==0)throw Error("Fresh edition cannot claim parents.");
 if(seed.length===64&&(p.length!==2||p[0]===p[1]||SHA("wormhole-press/v1\n"+p.join("\n"))!==seed))throw Error("Child edition needs its two matching parent addresses. Recompose from the parents if the receipt is missing.");
 return {address:a,seed,parents:p};
}
function freeze(template,request){
 const e=validate(request),marker="render(fresh());\n</script></html>";
 if(!template.endsWith(marker))throw Error("Pinned engine marker missing.");
 const html=template.slice(0,-marker.length)+"render("+JSON.stringify(e.address)+","+JSON.stringify(e.parents)+");\n</script></html>";
 const bytes=Buffer.from(html),file="wormhole/editions/"+e.seed+".html";
 return {...e,file,bytes,sha256:SHA(bytes),blob:gitBlob(bytes)};
}
async function readEngine(){
 let bytes;
 try{bytes=await fs.readFile(path.join(__dirname,"wormhole.html"))}catch(e){if(e.code!=="ENOENT")throw e;const r=await fetch(RAW,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("Pinned engine download failed.");bytes=Buffer.from(await r.arrayBuffer())}
 if(gitBlob(bytes)!==BLOB)throw Error("Engine checksum mismatch. Use the pinned original wormhole.html.");
 return bytes.toString("utf8");
}
function github(token){
 return async(method,url,body)=>{
  const r=await fetch("https://api.github.com/repos/"+REPO+url,{method,redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"WormholePress/1","Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  if(r.status===404&&method==="GET")return null;
  if(!r.ok)throw Error("GitHub returned HTTP "+r.status+". Check token permissions or retry; never overwrite an existing edition.");
  return r.json();
 };
}
async function archive(api,e){
 const ref=await api("GET","/git/ref/heads/"+BRANCH);
 const head=ref?.object?.sha;
 if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("Publishing branch is unavailable.");
 const endpoint="/contents/"+e.file;
 const match=o=>o&&o.encoding==="base64"&&Buffer.from(o.content,"base64").equals(e.bytes)&&o.sha===e.blob;
 let obj=await api("GET",endpoint+"?ref="+head),commit=head,existing=!!obj;
 if(obj&&!match(obj))throw Error("Edition already exists with different bytes; refusing overwrite.");
 if(!obj){
  let r=await api("PUT",endpoint,{message:"Archive WORMHOLE PRESS "+e.seed,content:e.bytes.toString("base64"),branch:BRANCH});
  commit=r?.commit?.sha;
  if(!/^[a-f0-9]{40}$/.test(commit||""))throw Error("Commit not confirmed; recheck before retry.");
  obj=await api("GET",endpoint+"?ref="+commit);
  if(!match(obj))throw Error("Read-back verification failed; do not claim publication.");
 }
 return {schema:"wormhole-press/archive-receipt/v1",address:e.address,parents:e.parents,engine:ENGINE,sha256:e.sha256,git_blob:e.blob,commit,repository:REPO,branch:BRANCH,path:e.file,existing,archive_url:"https://github.com/"+REPO+"/blob/"+commit+"/"+e.file,raw_url:"https://raw.githubusercontent.com/"+REPO+"/"+commit+"/"+e.file,admission:"none",solution:"not-exported",live_url:null};
}
const client="function wirePublisher(nonce,connected){\n let receipt=null,busy=false;\n const get=id=>document.getElementById(id);\n get(\"pub-mode\").textContent=connected?\"Credentials configured locally; verified on publish.\":\"Offline mode. Freeze HTML and print without credentials.\";\n get(\"publish\").disabled=!connected;\n function save(name,data,type){let u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement(\"a\");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}\n async function action(publish){\n  if(busy)return;busy=true;get(\"freeze\").disabled=true;get(\"publish\").disabled=true;\n  const request={address:active,parents:[...parents]};\n  get(\"pub-status\").textContent=publish?\"Archiving and checking exact bytes…\":\"Freezing edition…\";\n  try{\n   const r=await fetch(publish?\"/publish\":\"/freeze\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\",\"X-Wormhole-Session\":nonce},body:JSON.stringify(request)});\n   if(!r.ok){let x=await r.json();throw Error(x.error||\"Request failed\")}\n   if(!publish){save(\"wormhole-\"+request.address.split(\":\").pop()+\".html\",await r.text(),\"text/html\");get(\"pub-status\").textContent=\"Frozen edition downloaded.\";return}\n   receipt=await r.json();get(\"pub-save\").disabled=false;get(\"pub-link\").href=receipt.archive_url;get(\"pub-link\").hidden=false;\n   get(\"pub-status\").textContent=\"Archive verified: \"+receipt.address+\".\";\n   if(active===receipt.address){\n    for(const target of [get(\"door\"),[...get(\"book\").children].find(s=>s.querySelector(\"h2\")?.textContent===\"The Living Door\")]){\n     if(!target)continue;let p=target.querySelector(\".verified-road\")||document.createElement(\"p\");p.className=\"verified-road\";p.textContent=\"Verified archive road: \"+receipt.archive_url;target.append(p);\n    }\n   }\n  }catch(e){get(\"pub-status\").textContent=e.message}finally{busy=false;get(\"freeze\").disabled=false;get(\"publish\").disabled=!connected}\n }\n get(\"freeze\").onclick=()=>action(false);get(\"publish\").onclick=()=>action(true);\n get(\"pub-save\").onclick=()=>{if(receipt)save(\"wormhole-archive-\"+receipt.address.split(\":\").pop()+\".json\",JSON.stringify(receipt,null,2),\"application/json\")};\n}";
function localPage(template,nonce,connected){
 const panel='<hr><h2>Automagic publishing</h2><p id="pub-mode"></p><button id="freeze">Freeze edition HTML</button><button id="publish">Publish public archive</button><button id="pub-save" disabled>Save archive receipt</button><p id="pub-status" role="status"></p><a id="pub-link" target="_blank" rel="noopener noreferrer" hidden>Open verified archive</a><p>Public archive is not a live website or formal house admission. No solutions are displayed.</p>';
 let s=template.replace('<div id="controls">','<div id="controls">'+panel);
 if(s===template)throw Error("Control panel anchor missing.");
 return s.replace("</script></html>","\n"+client+"\nwirePublisher("+JSON.stringify(nonce)+","+connected+");\n</script></html>");
}
async function selfTest(){
 const a="staircase:v1:0011223344556677",b="staircase:v1:8899aabbccddeeff";
 const child="staircase:v1:"+SHA("wormhole-press/v1\n"+[a,b].join("\n"));
 assert.deepEqual(validate({address:child,parents:[b,a]}).parents,[a,b]);
 assert.throws(()=>validate({address:child,parents:[]}));
 assert.throws(()=>validate({address:a,parents:[b]}));
 assert.throws(()=>validate({address:"../../bad",parents:[]}));
 const tpl="test\nrender(fresh());\n</script></html>",e=freeze(tpl,{address:child,parents:[a,b]});
 assert.equal(freeze(tpl,{address:child,parents:[b,a]}).sha256,e.sha256);
 let saved=null,writes=0;
 const commit="a".repeat(40);
 const api=async(method,url,body)=>{
  if(url.startsWith("/git/ref/"))return {object:{sha:commit}};
  if(method==="PUT"){writes++;assert.equal(body.branch,BRANCH);assert.equal(body.sha,undefined);saved={encoding:"base64",content:body.content,sha:e.blob};return {commit:{sha:commit}}}
  return saved;
 };
 assert.equal((await archive(api,e)).existing,false);
 assert.equal((await archive(api,e)).existing,true);
 assert.equal(writes,1);
 saved={encoding:"base64",content:Buffer.from("other").toString("base64"),sha:"x"};
 await assert.rejects(()=>archive(api,e),/refusing overwrite/);
 assert.equal(writes,1);
 console.log("PASS: validation, parent ordering, deterministic freeze, create/read-back, idempotency, collision refusal (mock API).");
}
async function main(){
 if(process.argv.includes("--self-test"))return selfTest();
 const template=await readEngine(),token=process.env.WORMHOLE_GITHUB_TOKEN||"",nonce=randomBytes(24).toString("hex"),port=Number(process.env.WORMHOLE_PORT||8765);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error("Invalid local port.");
 const host="127.0.0.1:"+port,origin="http://"+host;
 let busy=false;
 const respond=(res,status,data,type="application/json; charset=utf-8")=>{res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"});res.end(typeof data==="string"||Buffer.isBuffer(data)?data:JSON.stringify(data))};
 http.createServer(async(req,res)=>{
  try{
   if(req.headers.host!==host)return respond(res,403,{error:"Loopback only."});
   if(req.method==="GET"&&req.url==="/")return respond(res,200,localPage(template,nonce,!!token),"text/html; charset=utf-8");
   if(req.method!=="POST"||!["/freeze","/publish"].includes(req.url))return respond(res,404,{error:"Not found."});
   if(req.headers.origin!==origin||req.headers["x-wormhole-session"]!==nonce||!/^application\/json(?:;|$)/.test(req.headers["content-type"]||""))return respond(res,403,{error:"Local session required."});
   let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>4096)return respond(res,413,{error:"Request too large."});chunks.push(c)}
   const e=freeze(template,JSON.parse(Buffer.concat(chunks).toString("utf8")));
   if(req.url==="/freeze")return respond(res,200,e.bytes,"text/html; charset=utf-8");
   if(!token)return respond(res,400,{error:"Configure WORMHOLE_GITHUB_TOKEN and restart the local press."});
   if(busy)return respond(res,409,{error:"Another publication is in progress."});
   busy=true;try{return respond(res,200,await archive(github(token),e))}finally{busy=false}
  }catch(e){return respond(res,400,{error:e instanceof SyntaxError?"Invalid JSON.":(e.message||"Operation failed.")})}
 }).listen(port,"127.0.0.1",()=>console.log("WORMHOLE PRESS: "+origin+" (local only; "+(token?"token configured, not yet verified":"offline freeze mode")+")"));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={validate,freeze,archive,localPage,selfTest};