export class RoomHub {
 constructor(ctx,env){this.ctx=ctx;this.env=env}
 peers(except){return this.ctx.getWebSockets().filter(s=>s!==except).map(s=>{const a=s.deserializeAttachment()||{};return{id:a.id,presence:a.presence||{}}}).filter(p=>p.id)}
 broadcast(m,except){const d=JSON.stringify(m);for(const s of this.ctx.getWebSockets()){if(s===except)continue;try{s.send(d)}catch(_){}}}
 async fetch(req){
  const u=new URL(req.url);
  if(u.pathname==="/list"){
   const rooms=this.peers().map(p=>({id:p.id,...p.presence})).filter(p=>p.srv&&p.srv.pub).map(p=>({code:p.srv.c,name:p.srv.n,players:p.srv.pl||1,host:p.nm||"Host"}));
   return Response.json({ok:true,rooms});
  }
  if(req.headers.get("Upgrade")?.toLowerCase()!=="websocket")return new Response("WebSocket upgrade required",{status:426});
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];this.ctx.acceptWebSocket(server);
  const id=crypto.randomUUID();server.serializeAttachment({id,presence:{}});
  server.send(JSON.stringify({t:"welcome",id,peers:this.peers(server)}));
  return new Response(null,{status:101,webSocket:client});
 }
 webSocketMessage(ws,raw){
  let m;try{m=JSON.parse(raw)}catch(_){return}
  const a=ws.deserializeAttachment()||{id:crypto.randomUUID(),presence:{}};
  if(m.t==="hello"){this.broadcast({t:"join",id:a.id,presence:a.presence||{}},ws);return}
  if(m.t==="presence"&&m.presence&&typeof m.presence==="object"){
   a.presence={...(a.presence||{}),...m.presence};for(const [k,v] of Object.entries(a.presence))if(v===null)delete a.presence[k];
   ws.serializeAttachment(a);this.broadcast({t:"presence",id:a.id,presence:m.presence},ws);return;
  }
  if(m.t==="ping")try{ws.send(JSON.stringify({t:"pong"}))}catch(_){}
 }
 webSocketClose(ws){const a=ws.deserializeAttachment()||{};if(a.id)this.broadcast({t:"leave",id:a.id})}
 webSocketError(ws){this.webSocketClose(ws)}
}
export default {async fetch(request,env){
 const u=new URL(request.url);
 if(u.pathname==="/health")return Response.json({ok:true,service:"Faris Cinema multiplayer"});
 if(u.pathname==="/ice-config"){
  const iceServers=[
   {urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]},
   {urls:["stun:stun.cloudflare.com:3478","stun:stun.cloudflare.com:53"]}
  ];
  const turnUrls=(env.TURN_URLS||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(turnUrls.length&&env.TURN_USERNAME&&env.TURN_CREDENTIAL){
   iceServers.push({urls:turnUrls,username:env.TURN_USERNAME,credential:env.TURN_CREDENTIAL});
  }
  return Response.json({iceServers,turnEnabled:iceServers.length>2},{headers:{"Cache-Control":"no-store"}});
 }
 if(u.pathname==="/rooms"){
  const id=env.ROOMS.idFromName("public-directory");
  return env.ROOMS.get(id).fetch(new Request("https://internal/list"));
 }
 if(u.pathname==="/ws/hub"||u.pathname.startsWith("/ws/room/")){
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return new Response("Upgrade required",{status:426});
  const key=u.pathname==="/ws/hub"?"public-directory":"room:"+decodeURIComponent(u.pathname.slice(9)).toLowerCase();
  return env.ROOMS.get(env.ROOMS.idFromName(key)).fetch(request);
 }
 if(env.ASSETS)return env.ASSETS.fetch(request);
 return new Response("Faris Cinema online server is running. Check /health.",{headers:{"content-type":"text/plain; charset=utf-8"}});
}};
