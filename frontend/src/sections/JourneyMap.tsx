import {useEffect,useMemo,useRef,useState} from 'react';
import {divIcon,latLng,latLngBounds} from 'leaflet';
import {Circle,CircleMarker,MapContainer,Marker,Polyline,Popup,TileLayer,Tooltip,useMap} from 'react-leaflet';
import {ArrowRight,Crosshair,Pause,Play,RotateCcw,Scan,Navigation} from 'lucide-react';
import type {GeoFacility,TransferRouteItem as Route} from '../types/domain';
import './journey.css';

type Point=[number,number];
type Fix={point:Point; accuracy:number;time:number};
function road(points:Point[]){
 const cumulative=[0];
 for(let i=1;i<points.length;i++) cumulative.push(cumulative[i-1]+latLng(points[i-1]).distanceTo(points[i]));
 return (fraction:number)=>{
   const distance=fraction*cumulative[cumulative.length-1];
   let i=1;
   while(i<points.length-1&&cumulative[i]<distance)i++;
   const [y,x]=points[i-1], [endY,endX]=points[i];
   const f=(distance-cumulative[i-1])/(cumulative[i]-cumulative[i-1]||1);
   const point:Point=[y+(endY-y)*f,x+(endX-x)*f];
   return {point, trail:[...points.slice(0,i),point],bearing:Math.atan2((endX-x)*Math.cos(y*Math.PI/180),endY-y)*180/Math.PI};
 }
}
const ambulance=divIcon({className:'rescue',iconSize:[44,44],iconAnchor:[22,22],html:
 '<svg viewBox="0 0 48 48"><rect x="12" y="3" width="24" height="42" rx="6" fill="white" stroke="#073e33" stroke-width="2.5"/><path d="M15 15L17 8H31L33 15Z" fill="#16493b"/><path stroke="#ffbc24" stroke-width="3" d="M14 19h20M15 40h18"/><path stroke="#00875e" stroke-width="4" d="M24 23v13M17.5 29.5h13"/><path stroke="#389af2" stroke-width="3" d="M19 5h10"/></svg>'});
function Frame({points,reset}:{points:Point[];reset:number}){
 const map=useMap();
 useEffect(()=>{
   const fit=()=>{map.invalidateSize();if(points.length)map.fitBounds(latLngBounds(points),{padding:[56,63],maxZoom:14,animate:false})};
   const resize=new ResizeObserver(fit);resize.observe(map.getContainer());fit();return ()=>resize.disconnect()
 },[map,points,reset]);
 return null;
}
function Device({onFix}:{onFix:(f:Fix|null)=>void}){
 const [enabled,toggle]=useState(false);
 const [notice,report]=useState('');
 useEffect(()=>{
   if(!enabled)return;
   if(!navigator.geolocation){report('Device location is unavailable.');toggle(false);return}
   let active=true;
   const watch=navigator.geolocation.watchPosition(p=>{
     if(!active)return;
     const {latitude,longitude,accuracy}=p.coords;
     onFix({point:[latitude,longitude],accuracy,time:p.timestamp});
     report('Device fix ±'+Math.round(accuracy)+' m at '+new Date(p.timestamp).toLocaleTimeString());
   },e=>{if(active){report(e.code===1?'Permission denied. Enable location in browser settings to retry.':'No device fix. Retry outdoors.');onFix(null);toggle(false)}},
   {enableHighAccuracy:true,maximumAge:5000,timeout:18000});
   return ()=>{active=false;navigator.geolocation.clearWatch(watch)}
 },[enabled,onFix]);
 return <div className="gps"><button onClick={()=>{if(enabled)onFix(null);report(enabled?'Location cleared.':'Waiting for location…');toggle(!enabled)}}><Crosshair size={16}/>{enabled?'Stop device GPS':'Use device GPS'}</button><span aria-live="polite">{notice||'Optional. Shows your device locally, never the driver.'}</span></div>
}
export function JourneyMap({facilities,transfers,choice,select}:{facilities:GeoFacility[];transfers:Route[];choice:string;select:(s:string)=>void}){
 const [fix,setFix]=useState<Fix|null>(null);
 const [reset,refit]=useState(0);
 const [all,overview]=useState(false);
 const routes=transfers.filter(r=>r.status!=='REJECTED'&&r.status!=='CANCELLED');
 const r=routes.find(x=>x.transfer_code===choice)??routes.find(x=>x.donor_code.startsWith('CHC')&&x.status==='PENDING')??routes.find(x=>x.status!=='HELD')??routes[0];
 const key=r?.transfer_code??'';
 const isHeld=r?.status==='HELD';
 const hasRoad=!!r&&r.route_coordinates.length>2;
 const points=useMemo<Point[]>(()=>r?(hasRoad?r.route_coordinates:[[r.donor_lat,r.donor_lng],[r.recipient_lat,r.recipient_lng]]):[],[key,hasRoad]);
 const districtPoints=useMemo<Point[]>(()=>facilities.map(f=>[f.lat,f.lng]),[facilities.map(f=>f.id).join()]);
 const outside=fix&&districtPoints.length>0&&!latLngBounds(districtPoints).pad(.5).contains(fix.point);
 return <section className="atlas">
 <div className="atlas-head"><div><div className="eyeline">Transport desk</div><h2>District routes</h2></div>
 <div className="route-filter">{r&&<select aria-label="Choose transfer route" value={key} onChange={e=>{select(e.target.value);overview(false)}}>{routes.map(x=><option key={x.id} value={x.transfer_code}>{x.donor_code} → {x.recipient_code} · {x.medicine_name} · {x.status}</option>)}</select>}
 <button aria-pressed={all} onClick={()=>overview(!all)}><Scan size={16}/>{all?'Selected route':'All facilities'}</button></div></div>
 <div className="atlas-layout">
 <div className="terrain">
 <MapContainer center={[16.2076,77.3463]} zoom={9} scrollWheelZoom={false} className="z-0 h-full w-full">
 <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/>
 <Frame points={all||!r?districtPoints:points} reset={reset}/>
 {all&&routes.filter(x=>x.status!=='HELD'&&x!==r).map(x=><Polyline key={x.id} positions={x.route_coordinates} pathOptions={{color:'#608b7c',weight:3,opacity:.65,dashArray:'5 6'}} eventHandlers={{click:()=>{select(x.transfer_code);overview(false)}}}><Tooltip>{x.donor_code} → {x.recipient_code} · {x.medicine_name}</Tooltip></Polyline>)}
 {r&&<Polyline positions={points} pathOptions={{weight:10,color:'#fff',opacity:.94}}/>}
 {r&&<Polyline positions={points} pathOptions={{weight:5,color:isHeld?'#bc4537':'#007c58',dashArray:!hasRoad||isHeld?'6 9':undefined}}/>}
 {facilities.map(f=>{
 const end=f.code===r?.recipient_code,start=f.code===r?.donor_code;
 return <CircleMarker key={f.id} center={[f.lat,f.lng]} radius={end||start?10:all?7:5} pathOptions={{fillOpacity:end||start||all?1:.65,color:'white',weight:2.5,fillColor:start?'#063e33':end?'#c1402f':f.coverage_status==='NORMAL'?'#15834d':f.coverage_status==='LOW'?'#cb8315':'#d84c43'}}>
 <Tooltip permanent={end||start} key={key} direction="top" offset={[0,-10]}>{f.code} · {f.coverage_days}d</Tooltip>
 <Popup><b>{f.name}</b><br/>{f.total_usable_units} usable units · {f.cold_chain_capable?'Cold storage':'Ambient only'}</Popup>
 </CircleMarker>})}
 {fix&&!outside&&<><Circle center={fix.point} radius={fix.accuracy} pathOptions={{color:'#227add',weight:1}}/><CircleMarker center={fix.point} radius={7} pathOptions={{color:'white',fillColor:'#1471d0',fillOpacity:1}}><Tooltip permanent>Your device</Tooltip></CircleMarker></>}
 {r&&hasRoad&&!isHeld&&<MovingVehicle key={key} points={points}/>}
 </MapContainer>
 <button className="recenter" aria-label="Fit map" onClick={()=>refit(n=>n+1)}><Navigation size={17}/></button>
 </div>
 {r?<aside><div className="eyeline">{r.status.replace(/_/g,' ')} · {r.edl_code}</div><h3>{r.medicine_name}</h3>
 <div className="stops"><div><b>{r.donor_code}</b>{r.donor_name}</div><ArrowRight size={17}/><div><b>{r.recipient_code}</b>{r.recipient_name}</div></div>
 {isHeld?<p className="blocked">{r.hold_reason}</p>:<><div className="stats"><span><b>{r.approved_units||r.offered_units}</b>Units</span><span><b>{r.distance_km.toFixed(1)}</b>km</span><span><b>{r.eta_minutes}</b>min est.</span></div>
 <p>{r.transport_mode==='COLD_CHAIN_VAN'?'Refrigerated van · 2–8°C':'Ambient van'} · {hasRoad?(r.route_source==='demo_snapshot'?'Saved demo road estimate':'OSRM road estimate'):'Straight-line estimate only. No road geometry available.'}</p>
 {hasRoad&&<div id="playback-panel" />}</>}
 </aside>:<aside>Select a district with a transfer plan to preview a journey.</aside>}
 </div>
 <Device onFix={setFix}/>
 {fix&&r&&<p className="distance">{outside?'Outside this district. ':''}Your device is {(latLng(fix.point).distanceTo([r.donor_lat,r.donor_lng])/1000).toFixed(1)} km from the donor in a straight line. Coordinates stay in this browser.</p>}
 </section>
}

import {createPortal} from 'react-dom';
function MovingVehicle({points}:{points:Point[]}){
 const [panel,setPanel]=useState<HTMLElement|null>(null);
 const [progress,seek]=useState(0);
 const [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [speed,rate]=useState(1);
 const time=useRef(0);
 const track=useMemo(()=>road(points),[points]);
 const now=track(progress);
 useEffect(()=>setPanel(document.getElementById('playback-panel')),[]);
 useEffect(()=>{
   if(!playing)return;
   let last=performance.now();
   const interval=setInterval(()=>{
     const t=performance.now();
     time.current=Math.min(1,time.current+Math.min(t-last,180)*speed/30000);last=t;
     seek(time.current);if(time.current>=1)play(false);
   },60);
   return ()=>clearInterval(interval);
 },[playing,speed]);
 const marker=useRef<import('leaflet').Marker>(null);
 useEffect(()=>{const svg=marker.current?.getElement()?.querySelector('svg');if(svg)svg.style.transform='rotate('+now.bearing+'deg)'},[now.bearing]);
 return <><Polyline positions={now.trail} pathOptions={{weight:4,color:'#ffce29',opacity:1}}/>
 <Marker ref={marker} position={now.point} icon={ambulance} title="Simulated medical transport"><Tooltip>Simulated ambulance · {Math.round(progress*100)}%</Tooltip></Marker>
 {panel&&createPortal(<div className="player"><strong>Ambulance simulation</strong><span>{Math.round(progress*100)}%</span>
 <input type="range" aria-label="Journey progress" min="0" max="1000" value={Math.round(progress*1000)} onChange={e=>{play(false);time.current=Number(e.target.value)/1000;seek(time.current)}}/>
 <button onClick={()=>{if(progress===1){time.current=0;seek(0)}play(!playing)}}>{playing?<Pause size={15}/>:<Play size={15}/>}{playing?'Pause':progress===1?'Replay':'Play'}</button>
 <button aria-label="Restart simulation" onClick={()=>{time.current=0;seek(0);play(true)}}><RotateCcw size={15}/></button>
 <button aria-label="Simulation speed" onClick={()=>rate(speed===4?1:speed*2)}>{speed}×</button>
 <small>Illustrative drive only. No vehicle telemetry.</small></div>,panel)}
 </>
}
